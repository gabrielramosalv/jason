package jason.mind.api.core.ports.out.chatgpt;

/**
 * Thrown when OpenAI answers a model call with an error. It never carries a token.
 *
 * @author Gabriel Lima
 */
public class ChatGptApiException extends RuntimeException {

    /** HTTP status of the answer. */
    private final int status;

    /** Error code of the answer, or {@code null}. */
    private final String code;

    /**
     * Creates the exception.
     *
     * @param status  HTTP status
     * @param code    error code of the answer, may be {@code null}
     * @param message message of the answer
     */
    public ChatGptApiException(int status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    /**
     * Tells the HTTP status of the answer.
     *
     * @return the status
     */
    public int status() {
        return this.status;
    }

    /**
     * Tells the error code of the answer.
     *
     * @return the code, or {@code null}
     */
    public String code() {
        return this.code;
    }
}
