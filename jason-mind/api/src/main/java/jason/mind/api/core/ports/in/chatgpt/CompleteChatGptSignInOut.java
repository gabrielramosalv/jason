package jason.mind.api.core.ports.in.chatgpt;

/**
 * Result of the callback of the sign-in.
 *
 * @param uiOrigin  origin of the UI where the browser goes next, or {@code null} when it is unknown
 * @param connected whether the account is now connected
 * @param error     short reason when it is not connected, or {@code null}
 * @author Gabriel Lima
 */
public record CompleteChatGptSignInOut(String uiOrigin, boolean connected, String error) {
}
