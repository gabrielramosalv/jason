package jason.mind.api.core.ports.in.chatgpt;

import java.io.IOException;

/**
 * A response that is already accepted by OpenAI and is ready to be forwarded, event by event, to the client.
 *
 * @author Gabriel Lima
 */
public interface ChatGptStream {

    /**
     * Forwards the events to the sink until the response ends, then releases the connection; ends early when the
     * sink fails.
     *
     * @param sink receiver of the events
     * @throws IOException when the connection to OpenAI breaks
     */
    void run(ChatGptEventSink sink) throws IOException;
}
