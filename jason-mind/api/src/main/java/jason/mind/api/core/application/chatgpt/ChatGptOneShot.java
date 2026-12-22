package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;
import lombok.RequiredArgsConstructor;

import javax.json.Json;
import javax.json.JsonException;
import javax.json.JsonReader;
import java.io.IOException;
import java.io.StringReader;

/**
 * Runs one short call to the Responses API with no tools and no stored response, and gathers the text of the answer.
 * Shared by the use cases that ask the model for a title or for suggested questions.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
class ChatGptOneShot {

    /** Event of OpenAI that carries a piece of the answer. */
    private static final String DELTA_EVENT = "response.output_text.delta";

    /** Session of the account. */
    private final ChatGptSessionService session;

    /** OpenAI API. */
    private final ChatGptApiPort api;

    /**
     * Asks the model one question.
     *
     * @param model        slug of the model
     * @param instructions instructions of the call
     * @param input        text the model answers
     * @return the text of the answer, or an empty text when the call failed
     */
    String complete(String model, String instructions, String input) {
        String body = Json.createObjectBuilder()
                .add("model", model)
                .add("instructions", instructions)
                .add("input", Json.createArrayBuilder().add(Json.createObjectBuilder()
                        .add("role", "user").add("content", input)))
                .add("store", false)
                .add("stream", true)
                .build().toString();
        StringBuilder text = new StringBuilder();
        try {
            this.session.withAccessToken(token -> this.api.openResponse(token, body)).run((event, data) -> {
                if (DELTA_EVENT.equals(event)) {
                    text.append(this.delta(data));
                }
            });
        } catch (IOException | RuntimeException ignored) {
            return "";
        }
        return text.toString();
    }

    /**
     * Reads the text of a piece of the answer.
     *
     * @param data JSON of the event
     * @return the text, or an empty text when the event is not readable
     */
    private String delta(String data) {
        try (JsonReader reader = Json.createReader(new StringReader(data))) {
            return reader.readObject().getString("delta", "");
        } catch (JsonException | IllegalStateException | ClassCastException e) {
            return "";
        }
    }
}
