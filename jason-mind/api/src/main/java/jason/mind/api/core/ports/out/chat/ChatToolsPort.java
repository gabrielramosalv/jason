package jason.mind.api.core.ports.out.chat;

/**
 * Port that runs a tool called by the language model.
 *
 * @author Gabriel Lima
 */
public interface ChatToolsPort {

    /**
     * Runs a tool. A failure of the query is returned as text for the model, not thrown.
     *
     * @param name      name of the tool, without the namespace
     * @param arguments JSON of the arguments
     * @return text of the result
     */
    String call(String name, String arguments);
}
