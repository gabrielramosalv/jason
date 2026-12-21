package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that gives up a sign-in that is waiting for the browser.
 *
 * @author Gabriel Lima
 */
public interface CancelChatGptSignInPort {

    /**
     * Drops every sign-in attempt that is waiting; a callback that arrives later is refused as an invalid state.
     *
     * @return the state of the connection after the cancellation
     */
    ChatGptStatusOut execute();
}
