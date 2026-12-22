package jason.mind.api.core.ports.in.chatgpt;

/**
 * What the Mind spent on the ChatGPT plan. It is not the percentage of the plan, which only ChatGPT knows.
 *
 * @param since first day counted, in ISO format
 * @param today usage of today
 * @param total usage since the first day
 * @author Gabriel Lima
 */
public record ChatGptUsageOut(String since, Totals today, Totals total) {

    /**
     * Sums of a period.
     *
     * @param input    tokens sent to the model
     * @param output   tokens the model wrote
     * @param requests calls to the Responses API
     */
    public record Totals(long input, long output, long requests) {
    }
}
