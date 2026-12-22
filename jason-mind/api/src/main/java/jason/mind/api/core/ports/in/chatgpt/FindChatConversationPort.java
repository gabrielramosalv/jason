package jason.mind.api.core.ports.in.chatgpt;

import jason.mind.api.core.domain.model.chat.ChatConversation;

/**
 * Input port that reads one conversation of the chat.
 *
 * @author Gabriel Lima
 */
public interface FindChatConversationPort {

    /**
     * Reads a conversation with all its turns.
     *
     * @param id id of the conversation
     * @return the conversation
     * @throws jason.mind.api.core.application.chatgpt.ChatConversationNotFoundException when it is not kept
     */
    ChatConversation execute(String id);
}
