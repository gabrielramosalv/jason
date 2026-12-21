package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that finds the state of the connection with ChatGPT.
 *
 * @author Gabriel Lima
 */
public interface FindChatGptStatusPort {

    /**
     * Reads the state from the stored credentials, without calling OpenAI.
     *
     * @return the state of the connection
     */
    ChatGptStatusOut execute();
}
