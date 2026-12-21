package jason.mind.api.infrastructure.adapters.in.web.chatgpt;

import jason.mind.api.core.application.chatgpt.ChatGptNotConnectedException;
import jason.mind.api.core.ports.in.chatgpt.CancelChatGptSignInPort;
import jason.mind.api.core.ports.in.chatgpt.ChatGptStream;
import jason.mind.api.core.ports.in.chatgpt.ConnectChatGptIn;
import jason.mind.api.core.ports.in.chatgpt.ConnectChatGptPort;
import jason.mind.api.core.ports.in.chatgpt.DisconnectChatGptPort;
import jason.mind.api.core.ports.in.chatgpt.FindChatGptStatusPort;
import jason.mind.api.core.ports.in.chatgpt.ListChatGptModelsPort;
import jason.mind.api.core.ports.in.chatgpt.StreamChatGptResponseIn;
import jason.mind.api.core.ports.in.chatgpt.StreamChatGptResponsePort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiException;
import jason.mind.api.core.ports.out.chatgpt.ChatGptAuthException;
import jason.mind.api.core.ports.out.chatgpt.ChatGptStorageException;
import jason.mind.api.infrastructure.adapters.in.web.WebExchange;
import lombok.RequiredArgsConstructor;
import net.peelweb.context.controller.Controller;
import net.peelweb.context.controller.Mapping;
import net.peelweb.context.endpoint.Request;
import net.peelweb.context.endpoint.Response;
import net.peelweb.context.endpoint.Responses;
import net.peelweb.enums.HttpMethod;
import net.peelweb.enums.HttpResponseCode;

import javax.json.Json;
import javax.json.JsonException;
import javax.json.JsonObject;
import javax.json.JsonReader;
import java.io.StringReader;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.IntSupplier;
import java.util.function.Supplier;

/**
 * Routes of the ChatGPT account of this machine: sign-in, state, models, streamed responses and sign-out. Tokens never
 * leave the server.
 *
 * @author Gabriel Lima
 */
@Controller("/api/ai/chatgpt")
@RequiredArgsConstructor
public class ChatGptController {

    private final ConnectChatGptPort connect;

    private final FindChatGptStatusPort status;

    private final ListChatGptModelsPort models;

    private final StreamChatGptResponsePort responses;

    private final DisconnectChatGptPort disconnect;

    private final CancelChatGptSignInPort cancel;

    private final IntSupplier serverPort;

    @Mapping(value = "/connect", method = HttpMethod.POST)
    public Response connect(Request request) {
        return WebExchange.write("chatgptConnect", request, () -> guarded(() -> {
            String origin = text(request.getBody(), "uiOrigin");
            if (origin == null) {
                origin = request.getHeader("Origin");
            }
            return Responses.ok(this.connect.execute(new ConnectChatGptIn(origin, this.serverPort.getAsInt())));
        }));
    }

    @Mapping("/status")
    public Response status() {
        return WebExchange.handle("chatgptStatus", () -> guarded(() -> Responses.ok(this.status.execute())));
    }

    @Mapping("/models")
    public Response models() {
        return WebExchange.handle("chatgptModels", () -> guarded(() -> Responses.ok(this.models.execute())));
    }

    @Mapping(value = "/responses", method = HttpMethod.POST)
    public Response responses(Request request) {
        return WebExchange.write("chatgptResponses", request, () -> guarded(() -> {
            ChatGptStream stream = this.responses.execute(new StreamChatGptResponseIn(request.getBody()));
            return Responses.stream(events -> stream.run(events::send)).header("Cache-Control", "no-store");
        }));
    }

    @Mapping(value = "/disconnect", method = HttpMethod.POST)
    public Response disconnect(Request request) {
        return WebExchange.write("chatgptDisconnect", request, () -> guarded(() -> Responses.ok(this.disconnect.execute())));
    }

    @Mapping(value = "/cancel", method = HttpMethod.POST)
    public Response cancel(Request request) {
        return WebExchange.write("chatgptCancel", request, () -> guarded(() -> Responses.ok(this.cancel.execute())));
    }

    static Response guarded(Supplier<Response> route) {
        try {
            return route.get().header("Cache-Control", "no-store");
        } catch (ChatGptNotConnectedException e) {
            return failure(HttpResponseCode.UNAUTHORIZED, "not_connected", e.getMessage());
        } catch (ChatGptStorageException e) {
            return failure(HttpResponseCode.SERVICE_UNAVAILABLE, "storage_unavailable", e.getMessage());
        } catch (ChatGptAuthException e) {
            return failure(HttpResponseCode.BAD_GATEWAY, e.code(), e.getMessage());
        } catch (ChatGptApiException e) {
            return failure(code(e.status()), e.code() == null ? "openai_error" : e.code(), e.getMessage());
        }
    }

    private static Response failure(HttpResponseCode code, String error, String message) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("error", error == null ? "error" : error);
        body.put("message", message == null ? code.getReason() : message);
        return Responses.mount(code, body, net.peelweb.enums.HttpContentType.JSON);
    }

    private static HttpResponseCode code(int status) {
        for (HttpResponseCode code : HttpResponseCode.values()) {
            if (code.getNumber() == status) {
                return code;
            }
        }
        return HttpResponseCode.BAD_GATEWAY;
    }

    static String text(String body, String field) {
        if (body == null || body.isBlank()) {
            return null;
        }
        try (JsonReader reader = Json.createReader(new StringReader(body))) {
            JsonObject json = reader.readObject();
            return json.getString(field, null);
        } catch (JsonException | IllegalStateException | ClassCastException e) {
            return null;
        }
    }
}
