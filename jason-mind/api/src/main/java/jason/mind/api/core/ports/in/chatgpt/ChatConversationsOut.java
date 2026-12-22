package jason.mind.api.core.ports.in.chatgpt;

import jason.mind.api.core.domain.model.chat.ChatConversationSummary;

import java.util.List;

/**
 * The conversations kept by the Mind API.
 *
 * @param conversations conversations, newest activity first
 * @param limit         most conversations kept; beyond it the least recently used is dropped
 * @author Gabriel Lima
 */
public record ChatConversationsOut(List<ChatConversationSummary> conversations, int limit) {
}
