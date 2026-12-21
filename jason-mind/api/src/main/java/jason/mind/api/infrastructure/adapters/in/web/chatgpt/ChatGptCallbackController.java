package jason.mind.api.infrastructure.adapters.in.web.chatgpt;

import jason.mind.api.core.ports.in.chatgpt.CompleteChatGptSignInIn;
import jason.mind.api.core.ports.in.chatgpt.CompleteChatGptSignInOut;
import jason.mind.api.core.ports.in.chatgpt.CompleteChatGptSignInPort;
import jason.mind.api.infrastructure.adapters.in.web.WebExchange;
import lombok.RequiredArgsConstructor;
import net.peelweb.context.controller.Controller;
import net.peelweb.context.controller.Mapping;
import net.peelweb.context.endpoint.Request;
import net.peelweb.context.endpoint.Response;
import net.peelweb.context.endpoint.Responses;
import net.peelweb.enums.HttpContentType;
import net.peelweb.enums.HttpResponseCode;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Loopback callback of the ChatGPT sign-in. It finishes the attempt of the returned state and sends the browser back to
 * the UI with the outcome only, never with the code or a token.
 *
 * @author Gabriel Lima
 */
@Controller("/auth")
@RequiredArgsConstructor
public class ChatGptCallbackController {

    private final CompleteChatGptSignInPort complete;

    @Mapping("/callback")
    public Response callback(Request request) {
        return WebExchange.handle("chatgptCallback", () -> {
            CompleteChatGptSignInOut out = this.complete.execute(new CompleteChatGptSignInIn(request.getParameter("code"),
                    request.getParameter("state"), request.getParameter("client_id"), request.getParameter("error"),
                    request.getParameter("error_description")));
            String outcome = out.connected() ? "chatgpt=connected"
                    : "chatgpt=failed&reason=" + URLEncoder.encode(out.error() == null ? "unknown" : out.error(), StandardCharsets.UTF_8);
            if (out.uiOrigin() == null) {
                return Responses.mount(HttpResponseCode.BAD_REQUEST,
                        "This sign-in link is no longer valid. Return to the Mind Inspector and connect again.",
                        HttpContentType.TEXT).header("Cache-Control", "no-store");
            }
            return Responses.mount(HttpResponseCode.FOUND).header("Location", out.uiOrigin() + "/?" + outcome)
                    .header("Cache-Control", "no-store").header("Referrer-Policy", "no-referrer");
        });
    }
}
