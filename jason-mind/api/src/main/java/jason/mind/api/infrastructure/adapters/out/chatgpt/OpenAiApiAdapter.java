package jason.mind.api.infrastructure.adapters.out.chatgpt;

import jason.mind.api.core.ports.in.chatgpt.ChatGptEventSink;
import jason.mind.api.core.ports.in.chatgpt.ChatGptModelOut;
import jason.mind.api.core.ports.in.chatgpt.ChatGptStream;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiException;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;

import javax.json.Json;
import javax.json.JsonException;
import javax.json.JsonNumber;
import javax.json.JsonObject;
import javax.json.JsonReader;
import javax.json.JsonValue;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.StringReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * OpenAI API used with the ChatGPT plan: the model list and the streamed Responses endpoint, read as server-sent
 * events and passed on one by one.
 *
 * @author Gabriel Lima
 */
public class OpenAiApiAdapter implements ChatGptApiPort {

    public static final String BASE = "https://api.openai.com/v1";

    private final HttpClient http;

    private final String base;

    /**
     * Creates the adapter against the public OpenAI API.
     */
    public OpenAiApiAdapter() {
        this(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build(), BASE);
    }

    OpenAiApiAdapter(HttpClient http, String base) {
        this.http = http;
        this.base = base;
    }

    @Override
    public List<ChatGptModelOut> models(String accessToken) {
        HttpRequest request = HttpRequest.newBuilder(URI.create(this.base + "/models")).timeout(Duration.ofSeconds(30))
                .header("Authorization", "Bearer " + accessToken).header("Accept", "application/json").GET().build();
        HttpResponse<String> response = this.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        if (response.statusCode() != 200) {
            throw error(response.statusCode(), response.body());
        }
        JsonObject body = json(response.body());
        List<ChatGptModelOut> models = new ArrayList<>();
        if (body.containsKey("models") && body.get("models").getValueType() == JsonValue.ValueType.ARRAY) {
            for (JsonValue value : body.getJsonArray("models")) {
                if (value instanceof JsonObject model && "list".equals(model.getString("visibility", ""))
                        && !model.getString("slug", "").isBlank()) {
                    String slug = model.getString("slug");
                    models.add(new ChatGptModelOut(slug, model.getString("display_name", slug), contextWindow(model)));
                }
            }
        }
        return models;
    }

    /**
     * Reads the context window OpenAI reports for a model.
     *
     * @param model model entry of {@code /models}
     * @return tokens, or {@code null} when the field is missing or not a positive number
     */
    private static Integer contextWindow(JsonObject model) {
        JsonValue value = model.get("context_window");
        if (value instanceof JsonNumber number && number.intValue() > 0) {
            return number.intValue();
        }
        return null;
    }

    @Override
    public ChatGptStream openResponse(String accessToken, String body) {
        HttpRequest request = HttpRequest.newBuilder(URI.create(this.base + "/responses"))
                .header("Authorization", "Bearer " + accessToken).header("Content-Type", "application/json")
                .header("Accept", "text/event-stream")
                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8)).build();
        HttpResponse<InputStream> response = this.send(request, HttpResponse.BodyHandlers.ofInputStream());
        if (response.statusCode() != 200) {
            String text;
            try (InputStream in = response.body()) {
                text = new String(in.readNBytes(64 * 1024), StandardCharsets.UTF_8);
            } catch (IOException e) {
                text = "";
            }
            throw error(response.statusCode(), text);
        }
        return sink -> relay(response.body(), sink);
    }

    static void relay(InputStream body, ChatGptEventSink sink) throws IOException {
        try (InputStream in = body;
             BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            String event = null;
            StringBuilder data = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.isEmpty()) {
                    if (!data.isEmpty()) {
                        sink.emit(event == null ? "message" : event, data.toString());
                    }
                    event = null;
                    data.setLength(0);
                } else if (line.startsWith("event:")) {
                    event = line.substring(6).trim();
                } else if (line.startsWith("data:")) {
                    if (!data.isEmpty()) {
                        data.append('\n');
                    }
                    data.append(line.substring(5).startsWith(" ") ? line.substring(6) : line.substring(5));
                }
            }
            if (!data.isEmpty()) {
                sink.emit(event == null ? "message" : event, data.toString());
            }
        }
    }

    static ChatGptApiException error(int status, String body) {
        JsonObject json = json(body);
        JsonObject error = json.containsKey("error") && json.get("error") instanceof JsonObject e ? e : null;
        if (error != null) {
            return new ChatGptApiException(status, error.getString("code", null), error.getString("message", "OpenAI refused the request"));
        }
        return new ChatGptApiException(status, null, json.getString("detail", "OpenAI answered " + status));
    }

    private <T> HttpResponse<T> send(HttpRequest request, HttpResponse.BodyHandler<T> handler) {
        try {
            return this.http.send(request, handler);
        } catch (IOException e) {
            throw new ChatGptApiException(502, "network_error", "OpenAI unreachable: " + e.getClass().getSimpleName());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ChatGptApiException(499, "interrupted", "request interrupted");
        }
    }

    private static JsonObject json(String body) {
        try (JsonReader reader = Json.createReader(new StringReader(body == null ? "" : body))) {
            return reader.readObject();
        } catch (JsonException | IllegalStateException e) {
            return JsonValue.EMPTY_JSON_OBJECT;
        }
    }
}
