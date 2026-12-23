package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input of the suggested questions of the chat.
 *
 * @param model   slug of the model that writes the questions
 * @param agent   agent the questions are about, or {@code null} for the whole system
 * @param refresh whether to ask the model again even when questions are already kept for this model and scope
 * @param language code of the language of the questions ({@code pt} or {@code en}), or {@code null} for English
 * @author Gabriel Lima
 */
public record GenerateChatSuggestionsIn(String model, String agent, boolean refresh, String language) {
}
