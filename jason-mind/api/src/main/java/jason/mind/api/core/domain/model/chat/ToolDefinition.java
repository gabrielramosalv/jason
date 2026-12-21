package jason.mind.api.core.domain.model.chat;

/**
 * A query of the Mind API that the language model may call.
 *
 * @param name        name of the tool
 * @param description what it returns and when to use it
 * @param parameters  JSON Schema of the arguments
 * @author Gabriel Lima
 */
public record ToolDefinition(String name, String description, String parameters) {

}
