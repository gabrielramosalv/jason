package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.application.history.InvalidQueryException;
import jason.mind.api.core.domain.model.chat.ChatLanguage;
import jason.mind.api.core.ports.in.chatgpt.ChatSuggestionsOut;
import jason.mind.api.core.ports.in.chatgpt.GenerateChatSuggestionsIn;
import jason.mind.api.core.ports.in.chatgpt.GenerateChatSuggestionsPort;
import jason.mind.api.core.ports.in.mas.FindMasPort;
import jason.mind.api.core.ports.out.chat.ChatHarnessPort;
import jason.mind.api.core.ports.out.chat.ChatSuggestionsPort;
import jason.mind.api.core.ports.out.chat.ChatToolsPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;

import javax.json.Json;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Use case that asks the model for a few questions worth asking about the running system, or about one agent, from the
 * code and the current state. The questions are kept per model and scope so the plan of the account is spent once.
 *
 * @author Gabriel Lima
 */
public class GenerateChatSuggestionsUseCase implements GenerateChatSuggestionsPort {

    /** Most questions given back. */
    private static final int MAX_QUESTIONS = 4;

    /** Shortest and longest question accepted, in characters. */
    private static final int MIN_LENGTH = 8;

    private static final int MAX_LENGTH = 140;

    /** Most agents read for a system scope. */
    private static final int MAX_AGENTS = 4;

    /** Most characters of the code of each agent in a system scope, and of the code and of the state in an agent scope. */
    private static final int SYSTEM_SOURCE_CHARS = 2500;

    private static final int AGENT_CHARS = 6000;

    /** Start of what a tool writes when it fails. */
    private static final String FAILURE = "Falha:";

    /** Runs the call to the model. */
    private final ChatGptOneShot oneShot;

    /** Files of the harness. */
    private final ChatHarnessPort harness;

    /** Runner of the queries of the Mind API, used here to read the code and the state. */
    private final ChatToolsPort tools;

    /** Port that finds the system and its agents. */
    private final FindMasPort findMas;

    /** Where the questions are kept. */
    private final ChatSuggestionsPort kept;

    /**
     * Creates the use case.
     *
     * @param session account session that gives the access token
     * @param api     OpenAI API
     * @param harness files of the harness
     * @param tools   queries of the Mind API
     * @param findMas finds the system and its agents
     * @param kept    keeps the questions
     */
    public GenerateChatSuggestionsUseCase(ChatGptSessionService session, ChatGptApiPort api, ChatHarnessPort harness,
                                          ChatToolsPort tools, FindMasPort findMas, ChatSuggestionsPort kept) {
        this.oneShot = new ChatGptOneShot(session, api);
        this.harness = harness;
        this.tools = tools;
        this.findMas = findMas;
        this.kept = kept;
    }

    @Override
    public ChatSuggestionsOut execute(GenerateChatSuggestionsIn in) {
        if (in.model() == null || in.model().isBlank()) {
            throw new InvalidQueryException("model is required");
        }
        ChatLanguage language = ChatLanguage.of(in.language()) == null ? ChatLanguage.EN : ChatLanguage.of(in.language());
        String agent = in.agent() == null || in.agent().isBlank() ? null : in.agent().strip();
        if (!in.refresh()) {
            Optional<List<String>> found = this.kept.find(in.model(), agent, language.code());
            if (found.isPresent()) {
                return new ChatSuggestionsOut(found.get(), true);
            }
        }
        String context = agent == null ? this.systemContext() : this.agentContext(agent);
        if (context.isBlank()) {
            return new ChatSuggestionsOut(List.of(), false);
        }
        List<String> questions = this.parse(this.oneShot.complete(in.model(),
                this.harness.suggestionInstructions() + "\n\nWrite the questions in " + language.englishName() + ".", context));
        if (!questions.isEmpty()) {
            this.kept.save(in.model(), agent, language.code(), questions);
        }
        return new ChatSuggestionsOut(questions, false);
    }

    /**
     * Describes the system: its name and, for a few agents, the code.
     *
     * @return the text sent to the model, empty when there is nothing to describe
     */
    private String systemContext() {
        var system = this.findMas.execute();
        List<String> names = system.agents().stream().filter(a -> a.newestCycle() != null).limit(MAX_AGENTS)
                .map(a -> a.name()).toList();
        if (names.isEmpty()) {
            return "";
        }
        StringBuilder text = new StringBuilder("System: ").append(system.mas()).append("\nAgents: ")
                .append(String.join(", ", system.agents().stream().map(a -> a.name()).toList())).append('\n');
        for (String name : names) {
            String source = this.read("get_source", name);
            if (!source.isEmpty()) {
                text.append("\n--- Code of ").append(name).append(" ---\n").append(cut(source, SYSTEM_SOURCE_CHARS)).append('\n');
            }
        }
        return text.toString();
    }

    /**
     * Describes one agent: its code and its current mental state.
     *
     * @param agent name of the agent
     * @return the text sent to the model, empty when the agent has neither
     */
    private String agentContext(String agent) {
        String source = this.read("get_source", agent);
        String state = this.read("get_agent_state", agent);
        if (source.isEmpty() && state.isEmpty()) {
            return "";
        }
        return "Agent: " + agent + "\n\n--- Code ---\n" + cut(source, AGENT_CHARS) + "\n\n--- Current mental state ---\n"
                + cut(state, AGENT_CHARS);
    }

    /**
     * Runs a query of the Mind API for an agent.
     *
     * @param tool  name of the tool
     * @param agent name of the agent
     * @return what the tool gave, or an empty text when it failed
     */
    private String read(String tool, String agent) {
        String arguments = Json.createObjectBuilder().add("agent", agent).build().toString();
        String out = this.tools.call(tool, arguments);
        return out == null || out.startsWith(FAILURE) ? "" : out;
    }

    private static String cut(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max) + "\n… (cut)";
    }

    /**
     * Turns the text of the model into questions: one per line, with bullets, numbers and quotes removed.
     *
     * @param text text the model wrote
     * @return up to four distinct questions of a usable size
     */
    private List<String> parse(String text) {
        Set<String> found = new LinkedHashSet<>();
        for (String line : text.split("\\R")) {
            String question = line.strip().replaceAll("^([-*•]|\\d+[.)])\\s*", "").replaceAll("^[\"'“”`]+|[\"'“”`]+$", "").strip();
            if (question.length() >= MIN_LENGTH && question.length() <= MAX_LENGTH) {
                found.add(question);
            }
        }
        return new ArrayList<>(found).subList(0, Math.min(MAX_QUESTIONS, found.size()));
    }
}
