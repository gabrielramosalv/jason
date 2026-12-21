package jason.mind.api.core.ports.in.chatgpt;

/**
 * Parameters of the return of the browser to the local callback.
 *
 * @param code             authorization code, or {@code null} on error
 * @param state            state of the sign-in attempt
 * @param clientId         client id issued at the registration, when the callback carries it
 * @param error            OAuth error, or {@code null}
 * @param errorDescription description of the error, or {@code null}
 * @author Gabriel Lima
 */
public record CompleteChatGptSignInIn(String code, String state, String clientId, String error, String errorDescription) {
}
