package jason.mind.api.core.application.chatgpt;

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
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;
import lombok.RequiredArgsConstructor;

import javax.json.Json;
import javax.json.JsonArrayBuilder;
import javax.json.JsonException;
import javax.json.JsonObject;
import javax.json.JsonReader;
import java.io.StringReader;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Use case that answers a question about the mental state of agents with a ChatGPT model and streams the answer. The
 * Mind API writes the whole prompt: it reads the harness and the state of each agent, so the client sends only the
 * question. The conversation is kept by the Mind API as well: the newest messages go with each question, and the
 * question and the answer are added to it when the model completes. The request is never stored by OpenAI and always
 * streamed, as the ChatGPT plan route requires. Before the events of the model, the stream carries a
 * {@code mind.context} event with the id of the conversation, the instructions and the size of each part.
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

    @Override
    public ChatGptStream execute(StreamChatGptResponseIn in) {
        if (in.model() == null || in.model().isBlank()) {
            throw new InvalidQueryException("model is required");
        }
        if (in.question() == null || in.question().isBlank()) {
            throw new InvalidQueryException("question is required");
        }
        if (in.targets() == null || in.targets().isEmpty()) {
            throw new InvalidQueryException("at least one agent is required");
        }
        if (in.targets().size() > MAX_TARGETS) {
            throw new InvalidQueryException("at most " + MAX_TARGETS + " agents are accepted");
        }
        String conversation = this.conversations.exists(in.conversationId())
                ? in.conversationId()
                : this.conversations.create();
        ChatPrompt prompt = this.prompts.build(this.harness.parts(), this.documents(in.targets()),
                this.history(conversation), in.question().strip());
        String body = this.body(in.model(), prompt);
        String context = this.context(conversation, prompt);
        ChatMessage question = prompt.input().get(prompt.input().size() - 1);
        ChatGptStream stream = this.session.withAccessToken(token -> this.api.openResponse(token, body));
        return sink -> {
            sink.emit(CONTEXT_EVENT, context);
            StringBuilder answer = new StringBuilder();
            stream.run((event, data) -> {
                if (DELTA_EVENT.equals(event)) {
                    answer.append(this.delta(data));
                } else if (COMPLETED_EVENT.equals(event)) {
                    this.conversations.append(conversation,
                            List.of(question, new ChatMessage(ChatRole.ASSISTANT, answer.toString())));
                }
                sink.emit(event, data);
            });
        };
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
     * Reads the state of each agent of the question.
     *
     * @param targets agents and cycles
     * @return the state of each agent, in the given order
     */
    private List<AgentDocument> documents(List<StreamChatGptResponseIn.TargetIn> targets) {
        List<AgentDocument> documents = new ArrayList<>();
        for (StreamChatGptResponseIn.TargetIn target : targets) {
            if (target == null || target.agent() == null || target.agent().isBlank()) {
                throw new InvalidQueryException("every target needs an agent");
            }
            ChatContextOut out = this.findContext.execute(new FindChatContextIn(target.agent(), target.cycle(), null, null));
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
     * @param model  slug of the model
     * @param prompt instructions and messages
     * @return JSON for OpenAI
     */
    private String body(String model, ChatPrompt prompt) {
        JsonArrayBuilder input = Json.createArrayBuilder();
        for (ChatMessage message : prompt.input()) {
            input.add(Json.createObjectBuilder()
                    .add("role", message.role().name().toLowerCase(Locale.ROOT))
                    .add("content", message.content()));
        }
        return Json.createObjectBuilder()
                .add("model", model)
                .add("instructions", prompt.instructions())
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
     * @return JSON of the event
     */
    private String context(String conversation, ChatPrompt prompt) {
        JsonArrayBuilder parts = Json.createArrayBuilder();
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
