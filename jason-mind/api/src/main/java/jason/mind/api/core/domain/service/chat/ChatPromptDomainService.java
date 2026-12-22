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
        List<PromptPart> stateParts = documents.stream()
                .map(document -> new PromptPart(document.agent() + " · cycle " + document.cycle(), PromptPartKind.STATE,
                        document.text().length()))
                .toList();
        String text = documents.size() > 1
                ? question + "\n\n(Agentes selecionados: " + this.names(documents) + ".)"
                : question;
        return this.write(harness, this.state(documents), stateParts, history, text,
                documents.stream().map(AgentDocument::agent).toList());
    }

    /**
     * Writes the prompt of a question asked with no agent selected: in place of full states goes a short summary of
     * each agent, taken from the summary section of its state, and the model looks up the details with the tools.
     *
     * @param harness   files of the harness, in order
     * @param mas       name of the multi-agent system
     * @param documents newest state of each agent
     * @param history   previous messages of the conversation
     * @param question  question being asked
     * @return instructions, messages and the size of each part
     */
    public ChatPrompt buildSummary(List<HarnessPart> harness, String mas, List<AgentDocument> documents,
                                   List<ChatMessage> history, String question) {
        StringBuilder summary = new StringBuilder("# RESUMO DO SMA\n\nSMA **").append(mas).append("**, ")
                .append(documents.size()).append(" agentes. Nenhum agente está selecionado, então o estado completo")
                .append(" não vem aqui: abaixo vai o resumo do ciclo mais recente de cada agente. Use as ferramentas")
                .append(" para detalhar um agente, outro ciclo, mensagens, console, planos ou código.");
        for (AgentDocument document : documents) {
            summary.append("\n\n## ").append(document.agent()).append(" · ciclo ").append(document.cycle());
            for (String line : this.summaryLines(document.text())) {
                summary.append('\n').append(line);
            }
        }
        String text = summary.toString();
        return this.write(harness, text, List.of(new PromptPart("System summary", PromptPartKind.STATE, text.length())),
                history, question, documents.stream().map(AgentDocument::agent).toList());
    }

    /**
     * Joins the harness, the state, the conversation and the question, measuring each part.
     *
     * @param harness    files of the harness, in order
     * @param state      Markdown of the state
     * @param stateParts size of each part of the state
     * @param history    previous messages
     * @param text       question as sent
     * @param agents     agents whose state was sent
     * @return the prompt
     */
    private ChatPrompt write(List<HarnessPart> harness, String state, List<PromptPart> stateParts,
                             List<ChatMessage> history, String text, List<String> agents) {
        List<PromptPart> parts = new ArrayList<>();
        List<String> sections = new ArrayList<>();
        int instructions = 0;
        for (HarnessPart part : harness) {
            if (part.text().isBlank()) {
                continue;
            }
            sections.add(part.text().strip());
            instructions += part.text().strip().length();
        }
        parts.add(new PromptPart("Instructions", PromptPartKind.HARNESS, instructions));
        sections.add(state);
        parts.addAll(stateParts);
        parts.add(new PromptPart("Previous messages (" + history.size() + ")", PromptPartKind.HISTORY,
                history.stream().mapToInt(message -> message.content().length()).sum()));
        parts.add(new PromptPart("Current question", PromptPartKind.QUESTION, text.length()));
        List<ChatMessage> input = new ArrayList<>(history);
        input.add(new ChatMessage(ChatRole.USER, text));
        return new ChatPrompt(String.join(SECTION, sections), input, parts, agents);
    }

    /**
     * Reads the summary section of a state and its last failure, when there is one.
     *
     * @param text Markdown of the state
     * @return the lines of the summary
     */
    private List<String> summaryLines(String text) {
        List<String> lines = new ArrayList<>();
        boolean inSummary = false;
        for (String line : text.lines().toList()) {
            if (line.startsWith("## ")) {
                inSummary = line.equals("## Resumo");
                continue;
            }
            if (inSummary && line.startsWith("- ")) {
                lines.add(line);
            } else if (line.strip().startsWith("Última falha:") && lines.stream().noneMatch(l -> l.contains("Última falha:"))) {
                lines.add("- " + line.strip());
            }
        }
        return lines;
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
