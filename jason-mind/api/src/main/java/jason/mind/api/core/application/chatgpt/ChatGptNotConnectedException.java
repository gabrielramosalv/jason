package jason.mind.api.core.application.chatgpt;

/**
 * Thrown when a call needs a signed in ChatGPT account and there is none, or the session can no longer be renewed.
 *
 * @author Gabriel Lima
 */
public class ChatGptNotConnectedException extends RuntimeException {

    /**
     * Creates the exception.
     *
     * @param message why there is no usable session
     */
    public ChatGptNotConnectedException(String message) {
        super(message);
    }
}
