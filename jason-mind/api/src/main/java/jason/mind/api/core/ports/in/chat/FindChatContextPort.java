package jason.mind.api.core.ports.in.chat;

/**
 * Port for building the text context of an agent for a chat with a language model.
 *
 * @author Gabriel Lima
 */
public interface FindChatContextPort {

    /**
     * Builds the context of an agent at a cycle.
     *
     * @param in agent, cycle, layers and budget
     * @return Markdown text of the requested layers and the size of each one
     */
    ChatContextOut execute(FindChatContextIn in);
}
