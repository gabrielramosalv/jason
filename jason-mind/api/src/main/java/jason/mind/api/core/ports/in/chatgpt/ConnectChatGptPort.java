package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that starts the sign-in with ChatGPT in the system browser.
 *
 * @author Gabriel Lima
 */
public interface ConnectChatGptPort {

    /**
     * Prepares a sign-in attempt and opens the authorization page.
     *
     * @param in origin of the UI to return to
     * @return whether the browser was opened
     */
    ConnectChatGptOut execute(ConnectChatGptIn in);
}
