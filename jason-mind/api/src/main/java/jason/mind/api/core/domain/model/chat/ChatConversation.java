package jason.mind.api.core.domain.model.chat;

import java.util.List;

/**
 * A conversation with every turn kept.
 *
 * @param id        id of the conversation
 * @param title     first question, shortened
 * @param updatedAt moment of the last activity, in milliseconds since the epoch
 * @param turns     turns, oldest first
 * @author Gabriel Lima
 */
public record ChatConversation(String id, String title, long updatedAt, List<ChatTurn> turns) {
}
