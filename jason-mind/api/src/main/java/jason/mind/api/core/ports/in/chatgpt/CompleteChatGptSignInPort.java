package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that finishes the sign-in when the browser returns to the local callback.
 *
 * @author Gabriel Lima
 */
public interface CompleteChatGptSignInPort {

    /**
     * Validates the return, exchanges the code for tokens, validates the ID token and stores the credentials.
     *
     * @param in parameters of the callback
     * @return where to send the browser and whether the account is connected
     */
    CompleteChatGptSignInOut execute(CompleteChatGptSignInIn in);
}
