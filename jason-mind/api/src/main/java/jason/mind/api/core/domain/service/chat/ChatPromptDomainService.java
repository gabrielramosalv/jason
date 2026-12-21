package jason.mind.api.core.domain.service.chat;

import jason.mind.api.core.domain.model.chat.AgentDocument;
import jason.mind.api.core.domain.model.chat.ChatMessage;
import jason.mind.api.core.domain.model.chat.ChatPrompt;
import jason.mind.api.core.domain.model.chat.ChatRole;
import jason.mind.api.core.domain.model.chat.HarnessPart;
import jason.mind.api.core.domain.model.chat.PromptPart;
import jason.mind.api.core.domain.model.chat.PromptPartKind;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Domain service that writes the prompt of the chat. What does not change between questions comes first (the harness)
 * and what changes comes after (the mental state, the conversation and the question), so that the provider can reuse
 * the start of the prompt.
 *
 * @author Gabriel Lima
 */
public class ChatPromptDomainService {

    /** Separator between the harness files and the state. */
    private static final String SECTION = "\n\n---\n\n";

    /** Separator between the states of several agents. */
    private static final String AGENT = "\n\n=====\n\n";

    /**
     * Writes the prompt of a question.
     *
     * @param harness   files of the harness, in order
     * @param documents mental state of each agent of the question
     * @param history   previous messages of the conversation
     * @param question  question being asked
     * @return instructions, messages and the size of each part
     */
    public ChatPrompt build(List<HarnessPart> harness, List<AgentDocument> documents, List<ChatMessage> history,
                            String question) {
        List<PromptPart> parts = new ArrayList<>();
        List<String> sections = new ArrayList<>();
        for (HarnessPart part : harness) {
            if (part.text().isBlank()) {
                continue;
            }
            sections.add(part.text().strip());
            parts.add(new PromptPart(part.label(), PromptPartKind.HARNESS, part.text().strip().length()));
        }
        sections.add(this.state(documents));
        for (AgentDocument document : documents) {
            parts.add(new PromptPart(document.agent() + " · ciclo " + document.cycle(), PromptPartKind.STATE,
                    document.text().length()));
        }
        String text = documents.size() > 1
                ? question + "\n\n(Agentes selecionados: " + this.names(documents) + ".)"
                : question;
        parts.add(new PromptPart("Conversa (" + history.size() + " mensagens)", PromptPartKind.HISTORY,
                history.stream().mapToInt(message -> message.content().length()).sum()));
        parts.add(new PromptPart("Pergunta", PromptPartKind.QUESTION, text.length()));
        List<ChatMessage> input = new ArrayList<>(history);
        input.add(new ChatMessage(ChatRole.USER, text));
        List<String> agents = documents.stream().map(AgentDocument::agent).toList();
        return new ChatPrompt(String.join(SECTION, sections), input, parts, agents);
    }

    /**
     * Writes the state of the agents: the document itself for one agent, or an index followed by one block per agent.
     *
     * @param documents mental state of each agent
     * @return Markdown of the state
     */
    private String state(List<AgentDocument> documents) {
        if (documents.size() == 1) {
            return documents.get(0).text();
        }
        String header = documents.stream().map(document -> document.agent() + " (ciclo " + document.cycle() + ")")
                .collect(Collectors.joining(", "));
        String index = documents.stream()
                .map(document -> "- " + document.agent() + " (ciclo " + document.cycle() + "): " + this.summary(document.text()))
                .collect(Collectors.joining("\n"));
        String blocks = documents.stream().map(AgentDocument::text).collect(Collectors.joining(AGENT));
        return "Esta pergunta traz o estado de " + documents.size() + " agentes: " + header
                + ". Há um bloco \"ESTADO MENTAL\" por agente, separados por \"=====\".\n\nÍndice dos agentes:\n"
                + index + AGENT + blocks;
    }

    /**
     * Finds the line of the summary of a state that describes the active intention.
     *
     * @param text Markdown of the state
     * @return the line, or a note that there is no active intention
     */
    private String summary(String text) {
        return text.lines()
                .filter(line -> line.startsWith("- Intenção `") || line.startsWith("- Intenções"))
                .findFirst()
                .map(line -> line.substring(2))
                .orElse("sem intenção ativa");
    }

    /**
     * Joins the names of the agents.
     *
     * @param documents mental state of each agent
     * @return names separated by commas
     */
    private String names(List<AgentDocument> documents) {
        return documents.stream().map(AgentDocument::agent).collect(Collectors.joining(", "));
    }
}
