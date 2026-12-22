package jason.mind.api.core.domain.model.chatgpt;

/**
 * Tokens and requests that the Mind spent on the ChatGPT plan.
 *
 * @param input    tokens sent to the model
 * @param output   tokens the model wrote
 * @param requests calls to the Responses API
 * @author Gabriel Lima
 */
public record ChatGptUsage(long input, long output, long requests) {

    /** Nothing spent. */
    public static final ChatGptUsage NONE = new ChatGptUsage(0, 0, 0);

    /**
     * Adds another usage to this one.
     *
     * @param other usage to add
     * @return the sum
     */
    public ChatGptUsage plus(ChatGptUsage other) {
        return new ChatGptUsage(this.input + other.input, this.output + other.output, this.requests + other.requests);
    }
}
