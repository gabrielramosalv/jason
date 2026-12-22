package jason.mind.api.core.ports.in.chatgpt;

import java.util.List;

/**
 * Suggested questions of the chat.
 *
 * @param questions short questions about the running system, empty when the model gave none
 * @param cached    whether they came from what was kept instead of a new call to the model
 * @author Gabriel Lima
 */
public record ChatSuggestionsOut(List<String> questions, boolean cached) {
}
