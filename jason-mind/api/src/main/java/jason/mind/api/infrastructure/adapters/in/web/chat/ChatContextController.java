package jason.mind.api.infrastructure.adapters.in.web.chat;

import jason.mind.api.core.ports.in.chat.FindChatContextIn;
import jason.mind.api.core.ports.in.chat.FindChatContextPort;
import jason.mind.api.infrastructure.adapters.in.web.WebExchange;
import lombok.RequiredArgsConstructor;
import net.peelweb.context.controller.Controller;
import net.peelweb.context.controller.Mapping;
import net.peelweb.context.endpoint.Request;
import net.peelweb.context.endpoint.Response;
import net.peelweb.context.endpoint.Responses;

/**
 * Controller that exposes the text context of an agent for a chat with a language model.
 *
 * @author Gabriel Lima
 */
@Controller("/api/agents")
@RequiredArgsConstructor
public class ChatContextController {

    /** Input port that builds the context of an agent. */
    private final FindChatContextPort findChatContext;

    /**
     * Returns the context of the agent named in the path, at the cycle given by {@code cycle}, with the layers listed in
     * {@code layers} and at most {@code budget} characters in each one.
     *
     * @param request HTTP request carrying the agent name, the cycle, the layers and the budget
     * @return response with the text of the context and the size of each layer
     */
    @Mapping("/{name}/chat-context")
    public Response getContext(Request request) {
        return WebExchange.handle("chatContext", () -> Responses.ok(this.findChatContext.execute(
                new FindChatContextIn(request.getPathVariable("name"), WebExchange.integer(request, "cycle"),
                        WebExchange.set(request, "layers"), WebExchange.integer(request, "budget")))));
    }
}
