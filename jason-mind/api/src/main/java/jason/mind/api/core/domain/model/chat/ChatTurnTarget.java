package jason.mind.api.core.domain.model.chat;

/**
 * An agent whose state went with a question, and the cycle of that state.
 *
 * @param agent name of the agent
 * @param cycle cycle of the state, or {@code null} for the newest
 * @author Gabriel Lima
 */
public record ChatTurnTarget(String agent, Integer cycle) {
}
