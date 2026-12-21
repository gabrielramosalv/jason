package jason.mind.api.core.ports.in.chatgpt;

import java.io.IOException;

/**
 * Receiver of the events of a streamed response. An {@link IOException} from it means the client is gone and the
 * stream must stop.
 *
 * @author Gabriel Lima
 */
@FunctionalInterface
public interface ChatGptEventSink {

    /**
     * Receives one event.
     *
     * @param event name of the event, the {@code type} of the OpenAI event
     * @param data  JSON data of the event
     * @throws IOException when the event could not be delivered
     */
    void emit(String event, String data) throws IOException;
}
