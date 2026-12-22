package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that asks the model for the title of a conversation.
 *
 * @author Gabriel Lima
 */
public interface GenerateChatTitlePort {

    /**
     * Asks the model for a short title from the first question of a conversation.
     *
     * @param model    slug of the model
     * @param question first question of the conversation
     * @return the title, or an empty text when the model did not give a usable one
     */
    String execute(String model, String question);
}
