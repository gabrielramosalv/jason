package jason.mind.api.core.ports.in.chatgpt;

import java.util.List;

/**
 * Question to a model about the mental state of one or more agents.
 *
 * @param model    slug of the model
 * @param question question being asked
 * @param history  previous messages of the conversation, oldest first
 * @param targets  agents whose state goes with the question
 * @author Gabriel Lima
 */
public record StreamChatGptResponseIn(String model, String question, List<TurnIn> history, List<TargetIn> targets) {

    /**
     * One previous message.
     *
     * @param role    {@code user} or {@code assistant}
     * @param content text of the message
     */
    public record TurnIn(String role, String content) {

    }

    /**
     * One agent of the question.
     *
     * @param agent name of the agent
     * @param cycle cycle of the state, or null for the newest
     */
    public record TargetIn(String agent, Integer cycle) {

    }
}
