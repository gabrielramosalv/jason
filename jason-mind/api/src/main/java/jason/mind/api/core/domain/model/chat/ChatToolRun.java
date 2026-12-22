package jason.mind.api.core.domain.model.chat;

/**
 * A query the model made to the Mind API while answering.
 *
 * @param name      name of the tool
 * @param arguments arguments the model sent, as JSON text
 * @param output    result given back to the model
 * @param failed    whether the query failed
 * @param error     first characters of the failure, or {@code null}
 * @author Gabriel Lima
 */
public record ChatToolRun(String name, String arguments, String output, boolean failed, String error) {
}
