package jason.mind.api.core.ports.out.chat;

import jason.mind.api.core.domain.model.chat.ChatConversation;
import jason.mind.api.core.domain.model.chat.ChatConversationSummary;
import jason.mind.api.core.domain.model.chat.ChatMessage;
import jason.mind.api.core.domain.model.chat.ChatTurn;

import java.util.List;
import java.util.Optional;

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
     * Adds a turn to the display history of a conversation: what the person saw, kept even when the answer was
     * interrupted or failed. The first question gives the conversation its title. Does nothing when the conversation is
     * no longer kept.
     *
     * @param id   id of the conversation
     * @param turn turn to add
     */
    void addTurn(String id, ChatTurn turn);

    /**
     * Sets the title of a conversation; does nothing when the conversation is no longer kept.
     *
     * @param id    id of the conversation
     * @param title new title
     */
    void rename(String id, String title);

    /**
     * Lists the conversations kept.
     *
     * @return the conversations, most recent activity first
     */
    List<ChatConversationSummary> list();

    /**
     * Reads a conversation with all its turns.
     *
     * @param id id of the conversation
     * @return the conversation, or empty when it is not kept
     */
    Optional<ChatConversation> find(String id);

    /**
     * Drops one conversation.
     *
     * @param id id of the conversation
     * @return {@code true} when it was kept
     */
    boolean delete(String id);

    /**
     * Tells how many conversations are kept at most.
     *
     * @return the limit
     */
    int limit();

    /**
     * Drops every conversation.
     */
    void clear();
}
