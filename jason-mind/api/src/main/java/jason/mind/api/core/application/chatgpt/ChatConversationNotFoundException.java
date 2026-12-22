package jason.mind.api.core.application.chatgpt;

/**
 * Raised when a conversation is no longer kept by the Mind API, for example after a restart.
 *
 * @author Gabriel Lima
 */
public class ChatConversationNotFoundException extends RuntimeException {

    /**
     * Creates the exception.
     *
     * @param id id of the conversation
     */
    public ChatConversationNotFoundException(String id) {
        super("conversation " + id + " not found");
    }
}
