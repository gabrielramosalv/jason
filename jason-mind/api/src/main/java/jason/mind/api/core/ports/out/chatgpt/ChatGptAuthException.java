package jason.mind.api.core.ports.out.chatgpt;

/**
 * Thrown when OpenAI refuses or fails an authentication step. It never carries a token.
 *
 * @author Gabriel Lima
 */
public class ChatGptAuthException extends RuntimeException {

    /** OAuth error code, or {@code null}. */
    private final String code;

    /** Whether the refresh token is no longer valid and the user must sign in again. */
    private final boolean invalidGrant;

    /**
     * Creates the exception.
     *
     * @param message      what failed
     * @param code         OAuth error code, may be {@code null}
     * @param invalidGrant whether the grant was rejected
     */
    public ChatGptAuthException(String message, String code, boolean invalidGrant) {
        super(message);
        this.code = code;
        this.invalidGrant = invalidGrant;
    }

    /**
     * Tells the OAuth error code.
     *
     * @return the code, or {@code null}
     */
    public String code() {
        return this.code;
    }

    /**
     * Tells whether the stored session can no longer be renewed.
     *
     * @return {@code true} when the user must sign in again
     */
    public boolean invalidGrant() {
        return this.invalidGrant;
    }
}
