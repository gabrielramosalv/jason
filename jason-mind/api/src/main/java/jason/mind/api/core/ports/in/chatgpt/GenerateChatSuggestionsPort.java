package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that asks the model for questions worth asking about the running system or about one agent.
 *
 * @author Gabriel Lima
 */
public interface GenerateChatSuggestionsPort {

    /**
     * Gives the suggested questions, from what is kept or from a new call to the model.
     *
     * @param in model, scope and whether to refresh
     * @return the questions
     * @throws jason.mind.api.core.application.history.InvalidQueryException when the model is missing
     */
    ChatSuggestionsOut execute(GenerateChatSuggestionsIn in);
}
