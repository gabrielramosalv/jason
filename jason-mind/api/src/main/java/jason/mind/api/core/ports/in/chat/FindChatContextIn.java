package jason.mind.api.core.ports.in.chat;

import java.util.Set;

/**
 * Input of the query that builds the text context of an agent for a chat with a language model.
 *
 * @param agent  name of the agent
 * @param cycle  cycle to observe, or null for the newest
 * @param layers layers to include ("now", "why"), or null for the default ones
 * @param budget maximum number of characters of each layer, or null for the default of the layer
 * @author Gabriel Lima
 */
public record FindChatContextIn(String agent, Integer cycle, Set<String> layers, Integer budget) {

}
