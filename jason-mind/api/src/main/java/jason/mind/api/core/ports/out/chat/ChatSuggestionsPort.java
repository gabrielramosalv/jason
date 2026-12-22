package jason.mind.api.core.ports.out.chat;

import java.util.List;
import java.util.Optional;

/**
 * Port that keeps the suggested questions of the chat while the Mind API runs, so the plan of the account is not spent
 * every time the chat opens.
 *
 * @author Gabriel Lima
 */
public interface ChatSuggestionsPort {

    /**
     * Reads the questions kept for a model and scope.
     *
     * @param model slug of the model
     * @param agent agent of the scope, or {@code null} for the whole system
     * @return the questions, or empty when none are kept
     */
    Optional<List<String>> find(String model, String agent);

    /**
     * Keeps the questions of a model and scope.
     *
     * @param model     slug of the model
     * @param agent     agent of the scope, or {@code null} for the whole system
     * @param questions questions to keep
     */
    void save(String model, String agent, List<String> questions);

    /**
     * Drops every kept question.
     */
    void clear();
}
