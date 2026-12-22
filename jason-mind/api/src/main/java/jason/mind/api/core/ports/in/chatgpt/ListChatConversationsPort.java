package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that lists the conversations of the chat.
 *
 * @author Gabriel Lima
 */
public interface ListChatConversationsPort {

    /**
     * Lists the conversations kept.
     *
     * @return the conversations and the limit
     */
    ChatConversationsOut execute();
}
