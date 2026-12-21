package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that lists the models available to the signed in account.
 *
 * @author Gabriel Lima
 */
public interface ListChatGptModelsPort {

    /**
     * Asks OpenAI for the models the account can use, keeping those meant to be listed.
     *
     * @return the models, in the order OpenAI gives them
     */
    ChatGptModelsOut execute();
}
