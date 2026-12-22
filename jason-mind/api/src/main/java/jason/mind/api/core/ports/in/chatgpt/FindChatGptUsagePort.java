package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that reads what the Mind spent on the ChatGPT plan.
 *
 * @author Gabriel Lima
 */
public interface FindChatGptUsagePort {

    /**
     * Gives the usage of today and the total.
     *
     * @return the usage
     */
    ChatGptUsageOut execute();
}
