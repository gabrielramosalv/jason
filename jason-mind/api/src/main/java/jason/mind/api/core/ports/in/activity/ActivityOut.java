package jason.mind.api.core.ports.in.activity;

import java.util.List;

/**
 * Activities of the agents, in increasing sequence order.
 *
 * @param activities the activities
 * @author Gabriel Lima
 */
public record ActivityOut(List<Item> activities) {

    /**
     * One activity.
     *
     * @param sequence         global sequence of the activity
     * @param timeMilliseconds wall clock time of the activity
     * @param agent            name of the agent
     * @param cycle            reasoning cycle of the agent
     * @param kind             kind of the activity in lower case
     * @param content          percept or goal literal
     */
    public record Item(long sequence, long timeMilliseconds, String agent, int cycle, String kind, String content,
                       String entityId) {
    }
}
