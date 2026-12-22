package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that deletes one conversation of the chat.
 *
 * @author Gabriel Lima
 */
public interface DeleteChatConversationPort {

    /**
     * Drops a conversation.
     *
     * @param id id of the conversation
     * @throws jason.mind.api.core.application.chatgpt.ChatConversationNotFoundException when it is not kept
     */
    void execute(String id);
}
