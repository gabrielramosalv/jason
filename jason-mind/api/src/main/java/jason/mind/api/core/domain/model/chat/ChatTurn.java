package jason.mind.api.core.domain.model.chat;

import java.util.List;

/**
 * One turn of a conversation as the person saw it: a question, or an answer with the queries that led to it.
 *
 * @param role    who wrote it
 * @param text    text of the question or of the answer
 * @param targets agents whose state went with the question (the agents summarized for an answer)
 * @param tools   queries the model made, in order; empty for a question
 * @param stats   time and tokens of the answer, or {@code null} for a question or an answer that did not finish
 * @param failed  whether the answer failed or was interrupted
 * @author Gabriel Lima
 */
public record ChatTurn(ChatRole role, String text, List<ChatTurnTarget> targets, List<ChatToolRun> tools,
                       ChatTurnStats stats, boolean failed) {
}
