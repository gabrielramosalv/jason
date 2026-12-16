package jason.mind.api.core.ports.in.activity;

/**
 * Input port that lists the activities of the agents.
 *
 * @author Gabriel Lima
 */
public interface ListActivityPort {

    /**
     * Lists activities.
     *
     * @param after sequence to start after, or {@code null} for the latest ones
     * @param before only activities older than this sequence, or null for no upper bound
     * @param limit largest number of activities, or {@code null} for the default
     * @return the activities
     */
    ActivityOut execute(Long after, Long before, Integer limit);
}
