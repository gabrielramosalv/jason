package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that signs out of ChatGPT.
 *
 * @author Gabriel Lima
 */
public interface DisconnectChatGptPort {

    /**
     * Revokes the session at OpenAI, as far as it can, and clears the tokens from this machine.
     *
     * @return the state of the connection after the sign-out
     */
    ChatGptStatusOut execute();
}
