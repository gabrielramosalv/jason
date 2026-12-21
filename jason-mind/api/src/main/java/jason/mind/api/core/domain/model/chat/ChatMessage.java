package jason.mind.api.core.domain.model.chat;

/**
 * One message of a conversation with the language model.
 *
 * @param role    who wrote it
 * @param content text of the message
 * @author Gabriel Lima
 */
public record ChatMessage(ChatRole role, String content) {

}
