package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input of the start of the sign-in with ChatGPT.
 *
 * @param uiOrigin     origin of the UI that asked, where the browser returns after the sign-in
 * @param callbackPort port of this server, where the browser returns with the authorization code
 * @author Gabriel Lima
 */
public record ConnectChatGptIn(String uiOrigin, int callbackPort) {
}
