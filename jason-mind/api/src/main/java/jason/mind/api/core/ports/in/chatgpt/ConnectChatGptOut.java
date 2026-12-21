package jason.mind.api.core.ports.in.chatgpt;

/**
 * Result of the start of the sign-in.
 *
 * @param opened           whether the system browser was opened at the authorization page
 * @param authorizationUrl address of the authorization page, only when the browser could not be opened and the
 *                         address carries no hint about the account; otherwise {@code null}
 * @author Gabriel Lima
 */
public record ConnectChatGptOut(boolean opened, String authorizationUrl) {
}
