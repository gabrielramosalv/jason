package jason.mind.api.core.ports.out.chatgpt;

/**
 * Thrown when the credentials cannot be stored in a protected way.
 *
 * @author Gabriel Lima
 */
public class ChatGptStorageException extends RuntimeException {

    /**
     * Creates the exception.
     *
     * @param message what failed, without any credential
     */
    public ChatGptStorageException(String message) {
        super(message);
    }
}
