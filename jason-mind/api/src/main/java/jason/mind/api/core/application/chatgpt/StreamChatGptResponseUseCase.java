package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.application.chat.FindChatContextUseCase;
import jason.mind.api.core.application.history.InvalidQueryException;
import jason.mind.api.core.domain.model.chat.AgentDocument;
import jason.mind.api.core.domain.model.chat.ChatMessage;
import jason.mind.api.core.domain.model.chat.ChatPrompt;
import jason.mind.api.core.domain.model.chat.ChatRole;
import jason.mind.api.core.domain.model.chat.PromptPart;
import jason.mind.api.core.domain.service.chat.ChatPromptDomainService;
import jason.mind.api.core.ports.in.chat.ChatContextOut;
import jason.mind.api.core.ports.in.chat.FindChatContextIn;
import jason.mind.api.core.ports.in.chat.FindChatContextPort;
import jason.mind.api.core.ports.in.chatgpt.ChatGptStream;
import jason.mind.api.core.ports.in.chatgpt.StreamChatGptResponseIn;
import jason.mind.api.core.ports.in.chatgpt.StreamChatGptResponsePort;
import jason.mind.api.core.ports.out.chat.ChatConversationPort;
import jason.mind.api.core.ports.out.chat.ChatHarnessPort;
import jason.mind.api.core.ports.out.chat.ChatToolsPort;
import jason.mind.api.core.ports.in.mas.FindMasPort;
import jason.mind.api.core.ports.in.mas.MasOut;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiException;
import jason.mind.api.core.ports.in.chatgpt.ChatGptEventSink;
import jason.mind.api.core.domain.model.chat.ToolCatalog;
import jason.mind.api.core.domain.model.chat.ToolDefinition;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;
import lombok.RequiredArgsConstructor;

import javax.json.Json;
import javax.json.JsonArray;
import javax.json.JsonArrayBuilder;
import javax.json.JsonObjectBuilder;
import javax.json.JsonValue;
import javax.json.JsonException;
import javax.json.JsonObject;
import javax.json.JsonReader;
import java.io.IOException;
import java.io.StringReader;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Use case that answers a question about the mental state of agents with a ChatGPT model and streams the answer. The
 * Mind API writes the whole prompt: it reads the harness and the state of each agent, so the client sends only the
 * question. The conversation is kept by the Mind API as well: the newest messages go with each question, and the
 * question and the answer are added to it when the model completes. The request is never stored by OpenAI and always
 * streamed, as the ChatGPT plan route requires. Before the events of the model, the stream carries a
 * {@code mind.context} event with the id of the conversation, the instructions and the size of each part. The model
 * may call the read-only tools of the harness; each call is announced in a {@code mind.tool} event and answered by the
 * Mind API, which opens a new response with the results.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class StreamChatGptResponseUseCase implements StreamChatGptResponsePort {

    /** Name of the event that describes the prompt. */
    public static final String CONTEXT_EVENT = "mind.context";

    /** Most agents of one question. */
    private static final int MAX_TARGETS = 16;

    /** Event of OpenAI that carries a piece of the answer. */
    private static final String DELTA_EVENT = "response.output_text.delta";

    /** Event of OpenAI that ends a successful answer. */
    private static final String COMPLETED_EVENT = "response.completed";

    /** Event of the Mind API that tells which tool the model called. */
    public static final String TOOL_EVENT = "mind.tool";

    /** Layers of the state read for the summary of the system. */
    private static final Set<String> SUMMARY_LAYERS = Set.of(FindChatContextUseCase.NOW);

    /** Most rounds of tool calls of one question. */
    private static final int MAX_TOOL_ROUNDS = 5;

    /** Most previous messages sent with a question. */
    private static final int MAX_HISTORY = 12;

    /** Session of the account. */
    private final ChatGptSessionService session;

    /** OpenAI API. */
    private final ChatGptApiPort api;

    /** Port that builds the text of the state of an agent. */
    private final FindChatContextPort findContext;

    /** Files of the harness. */
    private final ChatHarnessPort harness;

    /** Writer of the prompt. */
    private final ChatPromptDomainService prompts;

    /** Conversations of the chat. */
    private final ChatConversationPort conversations;

    /** Runner of the tools called by the model. */
    private final ChatToolsPort toolsPort;

    /** Port that finds the system and its agents. */
    private final FindMasPort findMas;

    @Override
    public ChatGptStream execute(StreamChatGptResponseIn in) {
        if (in.model() == null || in.model().isBlank()) {
            throw new InvalidQueryException("model is required");
        }
        if (in.question() == null || in.question().isBlank()) {
            throw new InvalidQueryException("question is required");
        }
        if (in.targets() != null && in.targets().size() > MAX_TARGETS) {
            throw new InvalidQueryException("at most " + MAX_TARGETS + " agents are accepted");
        }
        String conversation = this.conversations.exists(in.conversationId())
                ? in.conversationId()
                : this.conversations.create();
        ChatPrompt prompt = in.targets() == null || in.targets().isEmpty()
                ? this.summaryPrompt(this.history(conversation), in.question().strip())
                : this.prompts.build(this.harness.parts(), this.documents(in.targets(), null), this.history(conversation),
                in.question().strip());
        ToolCatalog catalog = this.harness.tools();
        JsonArray tools = this.tools(catalog);
        String body = this.body(in.model(), prompt, tools, List.of(), false);
        String context = this.context(conversation, prompt, tools);
        ChatGptStream first = this.session.withAccessToken(token -> this.api.openResponse(token, body));
        return sink -> {
            sink.emit(CONTEXT_EVENT, context);
            this.run(sink, first, in.model(), prompt, tools, catalog.namespace(), conversation);
        };
    }

    /**
     * Forwards the answer of the model and runs the tools it calls, opening a new response with their results, until
     * the model answers without calling a tool. The last allowed round forbids tools. The question and the answer are
     * kept in the conversation when the model completes.
     *
     * @param sink         receiver of the events
     * @param first        response already opened for the question
     * @param model        slug of the model
     * @param prompt       instructions and messages
     * @param tools        tools offered to the model
     * @param namespace    namespace of the tools
     * @param conversation id of the conversation
     * @throws IOException when the client or the connection to OpenAI is gone
     */
    private void run(ChatGptEventSink sink, ChatGptStream first, String model, ChatPrompt prompt, JsonArray tools,
                     String namespace, String conversation) throws IOException {
        StringBuilder answer = new StringBuilder();
        List<JsonValue> extra = new ArrayList<>();
        ChatGptStream stream = first;
        for (int round = 1; ; round++) {
            List<JsonObject> calls = new ArrayList<>();
            boolean[] completed = {false};
            stream.run((event, data) -> {
                if (DELTA_EVENT.equals(event)) {
                    answer.append(this.delta(data));
                } else if (COMPLETED_EVENT.equals(event)) {
                    completed[0] = true;
                    calls.addAll(this.calls(data));
                }
                sink.emit(event, data);
            });
            if (!completed[0]) {
                return;
            }
            if (calls.isEmpty()) {
                this.conversations.append(conversation, List.of(prompt.input().get(prompt.input().size() - 1),
                        new ChatMessage(ChatRole.ASSISTANT, answer.toString())));
                return;
            }
            for (JsonObject call : calls) {
                String name = this.toolName(call.getString("name", ""), namespace);
                String arguments = call.getString("arguments", "{}");
                sink.emit(TOOL_EVENT, Json.createObjectBuilder().add("name", name).add("arguments", arguments)
                        .build().toString());
                extra.add(this.withoutId(call));
                extra.add(Json.createObjectBuilder()
                        .add("type", "function_call_output")
                        .add("call_id", call.getString("call_id", ""))
                        .add("output", this.toolsPort.call(name, arguments))
                        .build());
            }
            String next = this.body(model, prompt, tools, extra, round >= MAX_TOOL_ROUNDS);
            try {
                stream = this.session.withAccessToken(token -> this.api.openResponse(token, next));
            } catch (RuntimeException e) {
                String code = e instanceof ChatGptApiException api && api.code() != null ? api.code() : "mind_error";
                sink.emit("error", Json.createObjectBuilder().add("code", code)
                        .add("message", e.getMessage() == null ? code : e.getMessage()).build().toString());
                return;
            }
        }
    }

    /**
     * Reads the tool calls of a completed response.
     *
     * @param data JSON of the {@code response.completed} event
     * @return the items of type {@code function_call}
     */
    private List<JsonObject> calls(String data) {
        List<JsonObject> calls = new ArrayList<>();
        try (JsonReader reader = Json.createReader(new StringReader(data))) {
            JsonObject response = reader.readObject().getJsonObject("response");
            JsonArray output = response == null ? null : response.getJsonArray("output");
            if (output == null) {
                return calls;
            }
            for (JsonValue item : output) {
                if (item instanceof JsonObject object && "function_call".equals(object.getString("type", ""))) {
                    calls.add(object);
                }
            }
        } catch (JsonException | IllegalStateException | ClassCastException e) {
            return calls;
        }
        return calls;
    }

    /**
     * Removes the namespace from the name of a called tool, when the model returns it joined to the name.
     *
     * @param name      name as returned by the model
     * @param namespace namespace of the tools
     * @return name of the tool
     */
    private String toolName(String name, String namespace) {
        for (String separator : List.of(".", "__", "/")) {
            if (name.startsWith(namespace + separator)) {
                return name.substring(namespace.length() + separator.length());
            }
        }
        return name;
    }

    /**
     * Copies a tool call without the fields that refer to a stored response, which this route does not keep.
     *
     * @param call item of the response
     * @return the item to send back
     */
    private JsonObject withoutId(JsonObject call) {
        JsonObjectBuilder out = Json.createObjectBuilder();
        call.forEach((key, value) -> {
            if (!key.equals("id") && !key.equals("status")) {
                out.add(key, value);
            }
        });
        return out.build();
    }

    /**
     * Builds the tools field: one namespace with the functions of the harness.
     *
     * @param catalog tools of the harness
     * @return JSON of the tools field
     */
    private JsonArray tools(ToolCatalog catalog) {
        JsonArrayBuilder functions = Json.createArrayBuilder();
        for (ToolDefinition tool : catalog.tools()) {
            JsonObject parameters;
            try (JsonReader reader = Json.createReader(new StringReader(tool.parameters()))) {
                parameters = reader.readObject();
            }
            functions.add(Json.createObjectBuilder()
                    .add("type", "function")
                    .add("name", tool.name())
                    .add("description", tool.description())
                    .add("parameters", parameters));
        }
        return Json.createArrayBuilder().add(Json.createObjectBuilder()
                .add("type", "namespace")
                .add("name", catalog.namespace())
                .add("description", catalog.description())
                .add("tools", functions)).build();
    }

    /**
     * Reads the piece of text of a delta event.
     *
     * @param data JSON of the event
     * @return the piece of text, or an empty text when the event has none
     */
    private String delta(String data) {
        try (JsonReader reader = Json.createReader(new StringReader(data))) {
            return reader.readObject().getString("delta", "");
        } catch (JsonException | IllegalStateException | ClassCastException e) {
            return "";
        }
    }

    /**
     * Writes the prompt of a question with no agent: the summary of the newest state of every agent of the system.
     *
     * @param history  previous messages
     * @param question question being asked
     * @return the prompt
     */
    private ChatPrompt summaryPrompt(List<ChatMessage> history, String question) {
        MasOut system = this.findMas.execute();
        List<StreamChatGptResponseIn.TargetIn> targets = system.agents().stream()
                .filter(agent -> agent.newestCycle() != null)
                .limit(MAX_TARGETS)
                .map(agent -> new StreamChatGptResponseIn.TargetIn(agent.name(), null))
                .toList();
        return this.prompts.buildSummary(this.harness.parts(), system.mas(), this.documents(targets, SUMMARY_LAYERS), history,
                question);
    }

    /**
     * Reads the state of each agent of the question.
     *
     * @param targets agents and cycles
     * @param layers  layers of the state, or null for the default ones
     * @return the state of each agent, in the given order
     */
    private List<AgentDocument> documents(List<StreamChatGptResponseIn.TargetIn> targets, Set<String> layers) {
        List<AgentDocument> documents = new ArrayList<>();
        for (StreamChatGptResponseIn.TargetIn target : targets) {
            if (target == null || target.agent() == null || target.agent().isBlank()) {
                throw new InvalidQueryException("every target needs an agent");
            }
            ChatContextOut out = this.findContext.execute(new FindChatContextIn(target.agent(), target.cycle(), layers, null));
            if (out.cycle() == null) {
                throw new InvalidQueryException("no cycle was captured for agent " + target.agent());
            }
            documents.add(new AgentDocument(out.agent(), out.cycle(), out.text()));
        }
        return documents;
    }

    /**
     * Reads the newest messages of a conversation.
     *
     * @param conversation id of the conversation
     * @return at most {@link #MAX_HISTORY} messages, oldest first
     */
    private List<ChatMessage> history(String conversation) {
        List<ChatMessage> messages = this.conversations.messages(conversation);
        return messages.subList(Math.max(0, messages.size() - MAX_HISTORY), messages.size());
    }

    /**
     * Builds the body sent to OpenAI.
     *
     * @param model   slug of the model
     * @param prompt  instructions and messages
     * @param tools   tools offered to the model
     * @param extra   tool calls and results of the earlier rounds
     * @param noTools whether the model must answer without calling a tool
     * @return JSON for OpenAI
     */
    private String body(String model, ChatPrompt prompt, JsonArray tools, List<JsonValue> extra, boolean noTools) {
        JsonArrayBuilder input = Json.createArrayBuilder();
        for (ChatMessage message : prompt.input()) {
            input.add(Json.createObjectBuilder()
                    .add("role", message.role().name().toLowerCase(Locale.ROOT))
                    .add("content", message.content()));
        }
        extra.forEach(input::add);
        return Json.createObjectBuilder()
                .add("model", model)
                .add("instructions", prompt.instructions())
                .add("tools", tools)
                .add("tool_choice", noTools ? "none" : "auto")
                .add("input", input)
                .add("store", false)
                .add("stream", true)
                .build().toString();
    }

    /**
     * Builds the data of the event that describes the prompt.
     *
     * @param conversation id of the conversation
     * @param prompt       instructions, parts and agents
     * @param tools        tools offered to the model
     * @return JSON of the event
     */
    private String context(String conversation, ChatPrompt prompt, JsonArray tools) {
        JsonArrayBuilder parts = Json.createArrayBuilder();
        parts.add(Json.createObjectBuilder()
                .add("label", "tools.json")
                .add("kind", "harness")
                .add("chars", tools.toString().length()));
        for (PromptPart part : prompt.parts()) {
            parts.add(Json.createObjectBuilder()
                    .add("label", part.label())
                    .add("kind", part.kind().name().toLowerCase(Locale.ROOT))
                    .add("chars", part.chars()));
        }
        JsonArrayBuilder agents = Json.createArrayBuilder();
        prompt.agents().forEach(agents::add);
        JsonObject context = Json.createObjectBuilder()
                .add("conversationId", conversation)
                .add("agents", agents)
                .add("instructions", prompt.instructions())
                .add("parts", parts)
                .add("historyMessages", prompt.input().size() - 1)
                .build();
        return context.toString();
    }
}
