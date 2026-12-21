package jason.mind.api.core.domain.model.chat;

import java.util.List;

/**
 * Prompt sent to the language model: the instructions, the messages and the size of each part.
 *
 * @param instructions harness followed by the mental state of the agents
 * @param input        previous messages followed by the question
 * @param parts        size of each part, in the order they were written
 * @param agents       agents whose state was sent
 * @author Gabriel Lima
 */
public record ChatPrompt(String instructions, List<ChatMessage> input, List<PromptPart> parts, List<String> agents) {

    public ChatPrompt {
        input = List.copyOf(input);
        parts = List.copyOf(parts);
        agents = List.copyOf(agents);
    }
}
