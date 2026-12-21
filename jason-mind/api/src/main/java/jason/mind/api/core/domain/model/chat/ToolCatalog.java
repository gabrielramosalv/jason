package jason.mind.api.core.domain.model.chat;

import java.util.List;

/**
 * Tools offered to the language model, grouped in one namespace.
 *
 * @param namespace   name of the group
 * @param description what the group is for
 * @param tools       the tools
 * @author Gabriel Lima
 */
public record ToolCatalog(String namespace, String description, List<ToolDefinition> tools) {

    public ToolCatalog {
        tools = List.copyOf(tools);
    }
}
