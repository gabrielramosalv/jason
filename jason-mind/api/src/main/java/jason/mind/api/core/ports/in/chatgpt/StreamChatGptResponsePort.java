package jason.mind.api.core.ports.in.chatgpt;

/**
 * Input port that asks a model for a response and streams it.
 *
 * @author Gabriel Lima
 */
public interface StreamChatGptResponsePort {

    /**
     * Validates the request, renews the token when needed and opens the response at OpenAI, so that any refusal is
     * known before the first event.
     *
     * @param in request of the response
     * @return the response, ready to be forwarded
     */
    ChatGptStream execute(StreamChatGptResponseIn in);
}
