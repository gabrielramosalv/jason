package jason.mind.api.infrastructure.adapters.in.web.activity;

import jason.mind.api.core.ports.in.activity.ListActivityPort;
import jason.mind.api.infrastructure.adapters.in.web.WebExchange;
import lombok.RequiredArgsConstructor;
import net.peelweb.context.controller.Controller;
import net.peelweb.context.controller.Mapping;
import net.peelweb.context.endpoint.Request;
import net.peelweb.context.endpoint.Response;
import net.peelweb.context.endpoint.Responses;

/**
 * Controller that exposes the percepts and main goals of the agents.
 *
 * @author Gabriel Lima
 */
@Controller("/api/activity")
@RequiredArgsConstructor
public class ActivityController {

    /** Input port that lists activities. */
    private final ListActivityPort listActivity;

    /**
     * Lists the activities after the {@code after} sequence, or the newest ones before the {@code before} sequence, at
     * most {@code limit} of them.
     *
     * @param request HTTP request carrying the pagination parameters
     * @return response with the activities
     */
    @Mapping
    public Response activity(Request request) {
        return WebExchange.handle("activity", () -> Responses.ok(this.listActivity.execute(
                WebExchange.longValue(request, "after"), WebExchange.longValue(request, "before"),
                WebExchange.integer(request, "limit"))));
    }
}
