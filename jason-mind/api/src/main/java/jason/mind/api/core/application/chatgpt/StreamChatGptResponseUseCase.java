package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.application.history.InvalidQueryException;
import jason.mind.api.core.ports.in.chatgpt.ChatGptStream;
import jason.mind.api.core.ports.in.chatgpt.StreamChatGptResponseIn;
import jason.mind.api.core.ports.in.chatgpt.StreamChatGptResponsePort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;
import lombok.RequiredArgsConstructor;

import javax.json.Json;
import javax.json.JsonException;
import javax.json.JsonObject;
import javax.json.JsonObjectBuilder;
import javax.json.JsonReader;
import javax.json.JsonValue;
import java.io.StringReader;
import java.util.Map;
import java.util.Set;

/**
 * Use case that asks a model for a response and streams it. The request is cleaned to what the ChatGPT plan route
 * accepts: it is never stored and always streamed, and the fields the route does not support are dropped.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class StreamChatGptResponseUseCase implements StreamChatGptResponsePort {

    /** Fields the route accepts. */
    private static final Set<String> ALLOWED = Set.of("model", "input", "instructions", "tools", "tool_choice",
            "parallel_tool_calls", "reasoning", "text", "include", "service_tier");

    /** Tool types the route does not support. */
    private static final Set<String> UNSUPPORTED_TOOLS = Set.of("image_generation", "file_search", "code_interpreter",
            "computer_use_preview", "computer", "mcp", "tool_search");

    /** Session of the account. */
    private final ChatGptSessionService session;

    /** OpenAI API. */
    private final ChatGptApiPort api;

    @Override
    public ChatGptStream execute(StreamChatGptResponseIn in) {
        String body = this.clean(in.body());
        return this.session.withAccessToken(token -> this.api.openResponse(token, body));
    }

    /**
     * Validates the request and builds the body sent to OpenAI.
     *
     * @param raw JSON given by the client
     * @return JSON for OpenAI
     */
    private String clean(String raw) {
        JsonObject request;
        try (JsonReader reader = Json.createReader(new StringReader(raw == null ? "" : raw))) {
            request = reader.readObject();
        } catch (JsonException | IllegalStateException e) {
            throw new InvalidQueryException("the body must be a JSON object");
        }
        if (request.getString("model", "").isBlank()) {
            throw new InvalidQueryException("model is required");
        }
        if (!request.containsKey("input") || request.isNull("input")) {
            throw new InvalidQueryException("input is required");
        }
        JsonObjectBuilder out = Json.createObjectBuilder();
        for (Map.Entry<String, JsonValue> field : request.entrySet()) {
            if (ALLOWED.contains(field.getKey()) && field.getValue().getValueType() != JsonValue.ValueType.NULL) {
                out.add(field.getKey(), field.getValue());
            }
        }
        if (request.containsKey("tools") && request.get("tools").getValueType() == JsonValue.ValueType.ARRAY) {
            for (JsonValue tool : request.getJsonArray("tools")) {
                if (tool instanceof JsonObject object && UNSUPPORTED_TOOLS.contains(object.getString("type", ""))) {
                    throw new InvalidQueryException("tool type not supported with the ChatGPT plan: " + object.getString("type"));
                }
            }
        }
        out.add("store", false);
        out.add("stream", true);
        return out.build().toString();
    }
}
