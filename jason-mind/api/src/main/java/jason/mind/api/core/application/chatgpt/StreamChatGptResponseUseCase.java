package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.application.chat.FindChatContextUseCase;
import jason.mind.api.core.application.history.InvalidQueryException;
import jason.mind.api.core.domain.model.chat.AgentDocument;
import jason.mind.api.core.domain.model.chat.ChatLanguage;
import jason.mind.api.core.domain.model.chat.ChatMessage;
import jason.mind.api.core.domain.model.chat.ChatPrompt;
import jason.mind.api.core.domain.model.chat.HarnessPart;
import jason.mind.api.core.domain.model.chat.ChatRole;
import jason.mind.api.core.domain.model.chat.ChatToolRun;
import jason.mind.api.core.domain.model.chat.ChatTurn;
import jason.mind.api.core.domain.model.chat.ChatTurnStats;
import jason.mind.api.core.domain.model.chat.ChatTurnTarget;
import jason.mind.api.core.domain.model.chat.PromptPart;
import jason.mind.api.core.domain.service.chat.ChatPromptDomainService;
import jason.mind.api.core.ports.in.chat.ChatContextOut;
import jason.mind.api.core.ports.in.chat.FindChatContextIn;
import jason.mind.api.core.ports.in.chat.FindChatContextPort;
import jason.mind.api.core.ports.in.chatgpt.ChatGptStream;
import jason.mind.api.core.ports.in.chatgpt.GenerateChatTitlePort;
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
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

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

    /** Name of the event that announces the end of a tool call, with {@code ok}, the {@code output} and, on failure, the {@code error}. */
    public static final String TOOL_DONE_EVENT = "mind.tool.done";

    /** Name of the event that gives the conversation its title, with {@code conversationId} and {@code title}. */
    public static final String TITLE_EVENT = "mind.title";

    /** Longest wait for the title after the answer ended, in seconds. */
    private static final int TITLE_WAIT_SECONDS = 10;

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

    /** Asks the model for the title of a new conversation. */
    private final GenerateChatTitlePort titles;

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
        boolean fresh = !this.conversations.exists(in.conversationId());
        String conversation = fresh ? this.conversations.create() : in.conversationId();
        ChatPrompt prompt = in.targets() == null || in.targets().isEmpty()
                ? this.summaryPrompt(this.harnessParts(in), this.history(conversation), in.question().strip())
                : this.prompts.build(this.harnessParts(in), this.documents(in.targets(), null), this.history(conversation),
                in.question().strip());
        ToolCatalog catalog = this.harness.tools();
        JsonArray tools = this.tools(catalog);
        String body = this.body(in.model(), prompt, tools, List.of(), false);
        String context = this.context(conversation, prompt, tools);
        ChatGptStream first = this.session.withAccessToken(token -> this.api.openResponse(token, body));
        this.conversations.addTurn(conversation, new ChatTurn(ChatRole.USER, in.question().strip(), this.targets(in), List.of(),
                null, false));
        CompletableFuture<String> title = fresh ? this.title(conversation, in.model(), in.question().strip()) : null;
        return sink -> {
            TurnRecorder recorder = new TurnRecorder(title);
            try {
                sink.emit(CONTEXT_EVENT, context);
                this.run(sink, first, in.model(), prompt, tools, catalog.namespace(), conversation, recorder);
                this.emitTitle(sink, conversation, recorder, TITLE_WAIT_SECONDS);
            } finally {
                this.conversations.addTurn(conversation, recorder.turn(prompt.agents()));
            }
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
     * @param recorder     collects what the person sees, to keep it in the conversation
     * @throws IOException when the client or the connection to OpenAI is gone
     */
    private void run(ChatGptEventSink sink, ChatGptStream first, String model, ChatPrompt prompt, JsonArray tools,
                     String namespace, String conversation, TurnRecorder recorder) throws IOException {
        StringBuilder answer = recorder.answer;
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
                    recorder.usage(data);
                }
                sink.emit(event, data);
                this.emitTitle(sink, conversation, recorder, 0);
            });
            if (!completed[0]) {
                return;
            }
            if (calls.isEmpty()) {
                recorder.completed = true;
                this.conversations.append(conversation, List.of(prompt.input().get(prompt.input().size() - 1),
                        new ChatMessage(ChatRole.ASSISTANT, answer.toString())));
                return;
            }
            for (JsonObject call : calls) {
                String name = this.toolName(call.getString("name", ""), namespace);
                String arguments = call.getString("arguments", "{}");
                String callId = call.getString("call_id", "");
                sink.emit(TOOL_EVENT, Json.createObjectBuilder().add("id", callId).add("name", name)
                        .add("arguments", arguments).build().toString());
                String output = this.toolsPort.call(name, arguments);
                boolean failed = output.startsWith("Falha:");
                JsonObjectBuilder done = Json.createObjectBuilder().add("id", callId).add("name", name).add("ok", !failed)
                        .add("output", output);
                if (failed) {
                    done.add("error", output.length() > 200 ? output.substring(0, 200) : output);
                }
                sink.emit(TOOL_DONE_EVENT, done.build().toString());
                recorder.tools.add(new ChatToolRun(name, arguments, output, failed,
                        failed ? output.substring(0, Math.min(output.length(), 200)) : null));
                extra.add(this.withoutId(call));
                extra.add(Json.createObjectBuilder()
                        .add("type", "function_call_output")
                        .add("call_id", callId)
                        .add("output", output)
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
     * Asks the model for the title of a conversation without delaying the answer, and keeps it with the conversation as
     * soon as it arrives.
     *
     * @param conversation id of the conversation
     * @param model        slug of the model
     * @param question     first question of the conversation
     * @return the pending title
     */
    private CompletableFuture<String> title(String conversation, String model, String question) {
        return CompletableFuture.supplyAsync(() -> {
            String title = this.titles.execute(model, question);
            if (!title.isEmpty()) {
                this.conversations.rename(conversation, title);
            }
            return title;
        }, Thread::startVirtualThread);
    }

    /**
     * Tells the client the title of the conversation, once, when it is ready.
     *
     * @param sink         receiver of the events
     * @param conversation id of the conversation
     * @param recorder     holds the pending title
     * @param waitSeconds  how long to wait for it when it is not ready; zero checks only
     * @throws IOException when the client is gone
     */
    private void emitTitle(ChatGptEventSink sink, String conversation, TurnRecorder recorder, int waitSeconds)
            throws IOException {
        CompletableFuture<String> pending = recorder.title;
        if (pending == null || recorder.titleSent || (waitSeconds == 0 && !pending.isDone())) {
            return;
        }
        String title;
        try {
            title = pending.get(waitSeconds, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return;
        } catch (ExecutionException | TimeoutException e) {
            return;
        }
        recorder.titleSent = true;
        if (!title.isEmpty()) {
            sink.emit(TITLE_EVENT, Json.createObjectBuilder().add("conversationId", conversation).add("title", title)
                    .build().toString());
        }
    }

    /**
     * Lists the agents of a question as they are kept in the conversation.
     *
     * @param in question being asked
     * @return the agents with their cycles, empty for a question with no agent
     */
    private List<ChatTurnTarget> targets(StreamChatGptResponseIn in) {
        return in.targets() == null ? List.of()
                : in.targets().stream().map(target -> new ChatTurnTarget(target.agent(), target.cycle())).toList();
    }

    /** Collects the answer, the queries and the usage of a response while it streams. */
    private static final class TurnRecorder {

        /** Title being generated, or {@code null} when the conversation already had one. */
        private final CompletableFuture<String> title;

        /** Whether the title went to the client. */
        private boolean titleSent;

        private TurnRecorder(CompletableFuture<String> title) {
            this.title = title;
        }

        /** Text of the answer. */
        private final StringBuilder answer = new StringBuilder();

        /** Queries the model made. */
        private final List<ChatToolRun> tools = new ArrayList<>();

        /** Moment the response began. */
        private final long started = System.nanoTime();

        /** Whether the final answer finished. */
        private boolean completed;

        private long promptTokens;

        private long answerTokens;

        private long lastPrompt;

        private long lastAnswer;

        /**
         * Adds the usage reported by a completed round.
         *
         * @param data JSON of the {@code response.completed} event
         */
        private void usage(String data) {
            try (JsonReader reader = Json.createReader(new StringReader(data))) {
                JsonObject response = reader.readObject().getJsonObject("response");
                JsonObject usage = response == null ? null : response.getJsonObject("usage");
                if (usage != null) {
                    this.lastPrompt = usage.getJsonNumber("input_tokens") == null ? 0 : usage.getJsonNumber("input_tokens").longValue();
                    this.lastAnswer = usage.getJsonNumber("output_tokens") == null ? 0 : usage.getJsonNumber("output_tokens").longValue();
                    this.promptTokens += this.lastPrompt;
                    this.answerTokens += this.lastAnswer;
                }
            } catch (JsonException | IllegalStateException | ClassCastException ignored) {
            }
        }

        /**
         * Builds the turn of the answer.
         *
         * @param agents agents the answer is about
         * @return the turn, marked as failed when the answer did not finish
         */
        private ChatTurn turn(List<String> agents) {
            ChatTurnStats stats = this.completed
                    ? new ChatTurnStats((System.nanoTime() - this.started) / 1_000_000, this.promptTokens, this.answerTokens,
                    this.lastPrompt, this.lastAnswer)
                    : null;
            return new ChatTurn(ChatRole.ASSISTANT, this.answer.toString(),
                    agents.stream().map(agent -> new ChatTurnTarget(agent, null)).toList(), List.copyOf(this.tools), stats,
                    !this.completed);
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
        } catch (JsonException | IllegalStateException | ClassCastException ignored) {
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
        } catch (JsonException | IllegalStateException | ClassCastException ignored) {
            return "";
        }
    }

    /**
     * Files of the harness, followed by the instruction that fixes the language of the answer when the interface sent one.
     *
     * @param in the question
     * @return the files, in the order they enter the prompt
     */
    private List<HarnessPart> harnessParts(StreamChatGptResponseIn in) {
        ChatLanguage language = ChatLanguage.of(in.language());
        if (language == null) {
            return this.harness.parts();
        }
        List<HarnessPart> parts = new ArrayList<>(this.harness.parts());
        parts.add(new HarnessPart("Language", language.answerInstruction()));
        return parts;
    }

    /**
     * Writes the prompt of a question with no agent: the summary of the newest state of every agent of the system.
     *
     * @param harnessParts files of the harness, with the language instruction
     * @param history  previous messages
     * @param question question being asked
     * @return the prompt
     */
    private ChatPrompt summaryPrompt(List<HarnessPart> harnessParts, List<ChatMessage> history, String question) {
        MasOut system = this.findMas.execute();
        List<StreamChatGptResponseIn.TargetIn> targets = system.agents().stream()
                .filter(agent -> agent.newestCycle() != null)
                .limit(MAX_TARGETS)
                .map(agent -> new StreamChatGptResponseIn.TargetIn(agent.name(), null))
                .toList();
        return this.prompts.buildSummary(harnessParts, system.mas(), this.documents(targets, SUMMARY_LAYERS), history,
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
