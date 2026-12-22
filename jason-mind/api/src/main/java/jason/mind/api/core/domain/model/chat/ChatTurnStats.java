package jason.mind.api.core.domain.model.chat;

/**
 * Time and tokens of an answer, as reported by OpenAI.
 *
 * @param totalMs      time from the question to the end of the answer
 * @param promptTokens input tokens of every round of the answer
 * @param answerTokens output tokens of every round of the answer
 * @param lastPrompt   input tokens of the last round, which is what fills the context window
 * @param lastAnswer   output tokens of the last round
 * @author Gabriel Lima
 */
public record ChatTurnStats(long totalMs, long promptTokens, long answerTokens, long lastPrompt, long lastAnswer) {
}
