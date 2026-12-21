package jason.mind.api.core.ports.out.chat;

import jason.mind.api.core.domain.model.chat.ChatMessage;

import java.util.List;

/**
 * Port that keeps the conversations of the chat while the Mind API runs.
 *
 * @author Gabriel Lima
 */
public interface ChatConversationPort {

    /**
     * Starts an empty conversation.
     *
     * @return id of the conversation
     */
    String create();

    /**
     * Tells whether a conversation is kept.
     *
     * @param id id of the conversation
     * @return {@code true} when it is kept
     */
    boolean exists(String id);

    /**
     * Reads the messages of a conversation.
     *
     * @param id id of the conversation
     * @return the messages, oldest first, or an empty list when the conversation is not kept
     */
    List<ChatMessage> messages(String id);

    /**
     * Adds messages to the end of a conversation; does nothing when the conversation is no longer kept.
     *
     * @param id       id of the conversation
     * @param messages messages to add
     */
    void append(String id, List<ChatMessage> messages);

    /**
     * Drops every conversation.
     */
    void clear();
}
