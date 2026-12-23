package jason.mind.api.core.ports.in.chatgpt;

import java.util.List;

/**
 * Question to a model about the mental state of one or more agents.
 *
 * @param model    slug of the model
 * @param question question being asked
 * @param conversationId id of the conversation the question continues, or null to start one
 * @param targets  agents whose state goes with the question
 * @param language code of the language of the interface ({@code pt} or {@code en}), or null for the language of the question
 * @author Gabriel Lima
 */
public record StreamChatGptResponseIn(String model, String question, String conversationId, List<TargetIn> targets,
                                      String language) {

    /**
     * One agent of the question.
     *
     * @param agent name of the agent
     * @param cycle cycle of the state, or null for the newest
     */
    public record TargetIn(String agent, Integer cycle) {

    }
}
