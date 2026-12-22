package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.domain.model.chatgpt.ChatGptUsage;
import jason.mind.api.core.ports.in.chatgpt.ChatGptModelOut;
import jason.mind.api.core.ports.in.chatgpt.ChatGptStream;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptUsagePort;
import jason.mind.api.core.ports.out.clock.ClockProviderPort;
import lombok.RequiredArgsConstructor;

import javax.json.Json;
import javax.json.JsonException;
import javax.json.JsonObject;
import javax.json.JsonReader;
import java.io.IOException;
import java.io.StringReader;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Set;

/**
 * Wraps the OpenAI API to count what every response spends, whoever asked for it: the answers of the chat, each round
 * of tools, the titles and the suggested questions. A response that ends in failure or is cancelled still counts as a
 * request, with the tokens it reported, if any.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class MeteredChatGptApi implements ChatGptApiPort {

    /** Events of OpenAI that close a response and carry its usage. */
    private static final Set<String> CLOSING_EVENTS = Set.of("response.completed", "response.incomplete", "response.failed");

    /** API that does the calls. */
    private final ChatGptApiPort api;

    /** Where the usage is kept. */
    private final ChatGptUsagePort usage;

    /** Wall clock. */
    private final ClockProviderPort clock;

    @Override
    public java.util.List<ChatGptModelOut> models(String accessToken) {
        return this.api.models(accessToken);
    }

    @Override
    public ChatGptStream openResponse(String accessToken, String body) {
        ChatGptStream stream = this.api.openResponse(accessToken, body);
        return sink -> {
            ChatGptUsage[] spent = {null};
            try {
                stream.run((event, data) -> {
                    if (CLOSING_EVENTS.contains(event)) {
                        spent[0] = read(data);
                    }
                    sink.emit(event, data);
                });
            } finally {
                this.usage.add(Instant.ofEpochMilli(this.clock.nowMilliseconds()).atZone(ZoneId.systemDefault()).toLocalDate(),
                        spent[0] == null ? new ChatGptUsage(0, 0, 1) : spent[0]);
            }
        };
    }

    /**
     * Reads the tokens a closing event reports.
     *
     * @param data JSON of the event
     * @return one request with its tokens, or without tokens when the event gives none
     */
    private static ChatGptUsage read(String data) {
        try (JsonReader reader = Json.createReader(new StringReader(data))) {
            JsonObject response = reader.readObject().getJsonObject("response");
            JsonObject tokens = response == null ? null : response.getJsonObject("usage");
            if (tokens == null) {
                return new ChatGptUsage(0, 0, 1);
            }
            return new ChatGptUsage(tokens.getJsonNumber("input_tokens") == null ? 0 : tokens.getJsonNumber("input_tokens").longValue(),
                    tokens.getJsonNumber("output_tokens") == null ? 0 : tokens.getJsonNumber("output_tokens").longValue(), 1);
        } catch (JsonException | IllegalStateException | ClassCastException e) {
            return new ChatGptUsage(0, 0, 1);
        }
    }
}
