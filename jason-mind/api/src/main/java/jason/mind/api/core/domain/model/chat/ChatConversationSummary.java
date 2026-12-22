package jason.mind.api.core.domain.model.chat;

/**
 * A conversation in the list of conversations.
 *
 * @param id        id of the conversation
 * @param title     first question, shortened
 * @param updatedAt moment of the last activity, in milliseconds since the epoch
 * @param messages  number of turns kept
 * @author Gabriel Lima
 */
public record ChatConversationSummary(String id, String title, long updatedAt, int messages) {
}
