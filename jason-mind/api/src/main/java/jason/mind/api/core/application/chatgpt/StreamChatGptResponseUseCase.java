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
import jason.mind.api.core.ports.out.chat.ChatHarnessPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;
import lombok.RequiredArgsConstructor;

import javax.json.Json;
import javax.json.JsonArrayBuilder;
import javax.json.JsonObject;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Use case that answers a question about the mental state of agents with a ChatGPT model and streams the answer. The
 * Mind API writes the whole prompt: it reads the harness and the state of each agent, so the client sends only the
 * question. The request is never stored and always streamed, as the ChatGPT plan route requires. Before the events of
 * the model, the stream carries a {@code mind.context} event with the instructions and the size of each part.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class StreamChatGptResponseUseCase implements StreamChatGptResponsePort {

    /** Name of the event that describes the prompt. */
    public static final String CONTEXT_EVENT = "mind.context";

    /** Most agents of one question. */
    private static final int MAX_TARGETS = 16;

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
        ChatPrompt prompt = this.prompts.build(this.harness.parts(), this.documents(in.targets()),
                this.history(in.history()), in.question().strip());
        String body = this.body(in.model(), prompt);
        String context = this.context(prompt);
        ChatGptStream stream = this.session.withAccessToken(token -> this.api.openResponse(token, body));
        return sink -> {
            sink.emit(CONTEXT_EVENT, context);
            stream.run(sink);
        };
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
     * Keeps the newest valid messages of the conversation.
     *
     * @param turns messages given by the client
     * @return at most {@link #MAX_HISTORY} messages, oldest first
     */
    private List<ChatMessage> history(List<StreamChatGptResponseIn.TurnIn> turns) {
        if (turns == null) {
            return List.of();
        }
        List<ChatMessage> messages = new ArrayList<>();
        for (StreamChatGptResponseIn.TurnIn turn : turns) {
            if (turn == null || turn.content() == null || turn.content().isBlank()) {
                continue;
            }
            messages.add(new ChatMessage(this.role(turn.role()), turn.content()));
        }
        return messages.subList(Math.max(0, messages.size() - MAX_HISTORY), messages.size());
    }

    /**
     * Reads the author of a previous message.
     *
     * @param role {@code user} or {@code assistant}
     * @return the author
     */
    private ChatRole role(String role) {
        if ("user".equals(role)) {
            return ChatRole.USER;
        }
        if ("assistant".equals(role)) {
            return ChatRole.ASSISTANT;
        }
        throw new InvalidQueryException("role must be user or assistant");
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
     * @param prompt instructions, parts and agents
     * @return JSON of the event
     */
    private String context(ChatPrompt prompt) {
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
                .add("agents", agents)
                .add("instructions", prompt.instructions())
                .add("parts", parts)
                .add("historyMessages", prompt.input().size() - 1)
                .build();
        return context.toString();
    }
}
