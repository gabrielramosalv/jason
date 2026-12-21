package jason.mind.api.core.domain.model.chat;

/**
 * Text of the mental state of an agent at a cycle, as sent to the language model.
 *
 * @param agent name of the agent
 * @param cycle cycle described
 * @param text  Markdown of the state
 * @author Gabriel Lima
 */
public record AgentDocument(String agent, int cycle, String text) {

}
