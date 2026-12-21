package jason.mind.api.infrastructure.adapters.in.web.chatgpt;

import jason.mind.api.core.application.history.InvalidQueryException;
import jason.mind.api.core.ports.in.chatgpt.StreamChatGptResponseIn;

import javax.json.Json;
import javax.json.JsonArray;
import javax.json.JsonException;
import javax.json.JsonNumber;
import javax.json.JsonObject;
import javax.json.JsonReader;
import javax.json.JsonString;
import javax.json.JsonValue;
import java.io.StringReader;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * Reads the body of a question to a ChatGPT model. The prompt is written by the Mind API, so a body that brings its own
 * instructions or tools is refused.
 *
 * @author Gabriel Lima
 */
final class StreamChatGptRequestMapper {

    /** Fields that only the Mind API may write. */
    private static final Set<String> REFUSED = Set.of("instructions", "tools", "input");

    private StreamChatGptRequestMapper() {
    }

    /**
     * Reads the body of the request.
     *
     * @param body JSON with {@code model}, {@code question}, {@code history} and {@code targets}
     * @return input of the use case
     */
    static StreamChatGptResponseIn toIn(String body) {
        JsonObject json;
        try (JsonReader reader = Json.createReader(new StringReader(body == null ? "" : body))) {
            json = reader.readObject();
        } catch (JsonException | IllegalStateException e) {
            throw new InvalidQueryException("the body must be a JSON object");
        }
        for (String field : REFUSED) {
            if (json.containsKey(field)) {
                throw new InvalidQueryException(field + " is written by the Mind API and cannot be sent");
            }
        }
        return new StreamChatGptResponseIn(string(json.get("model")), string(json.get("question")),
                history(json.get("history")), targets(json.get("targets")));
    }

    private static List<StreamChatGptResponseIn.TurnIn> history(JsonValue value) {
        List<StreamChatGptResponseIn.TurnIn> turns = new ArrayList<>();
        for (JsonObject turn : objects(value, "history")) {
            turns.add(new StreamChatGptResponseIn.TurnIn(string(turn.get("role")), string(turn.get("content"))));
        }
        return turns;
    }

    private static List<StreamChatGptResponseIn.TargetIn> targets(JsonValue value) {
        List<StreamChatGptResponseIn.TargetIn> targets = new ArrayList<>();
        for (JsonObject target : objects(value, "targets")) {
            JsonValue cycle = target.get("cycle");
            Integer number = null;
            if (cycle instanceof JsonNumber json && json.isIntegral()) {
                number = json.intValue();
            } else if (cycle != null && cycle.getValueType() != JsonValue.ValueType.NULL) {
                throw new InvalidQueryException("cycle must be an integer or null");
            }
            targets.add(new StreamChatGptResponseIn.TargetIn(string(target.get("agent")), number));
        }
        return targets;
    }

    private static List<JsonObject> objects(JsonValue value, String field) {
        if (value == null || value.getValueType() == JsonValue.ValueType.NULL) {
            return List.of();
        }
        if (!(value instanceof JsonArray array)) {
            throw new InvalidQueryException(field + " must be an array");
        }
        List<JsonObject> objects = new ArrayList<>();
        for (JsonValue item : array) {
            if (!(item instanceof JsonObject object)) {
                throw new InvalidQueryException(field + " must hold objects");
            }
            objects.add(object);
        }
        return objects;
    }

    private static String string(JsonValue value) {
        return value instanceof JsonString json ? json.getString() : null;
    }
}
