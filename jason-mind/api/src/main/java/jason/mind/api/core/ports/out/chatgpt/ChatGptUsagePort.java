package jason.mind.api.core.ports.out.chatgpt;

import jason.mind.api.core.domain.model.chatgpt.ChatGptUsage;

import java.time.LocalDate;
import java.util.Map;

/**
 * Port that keeps, per day, what the Mind spent on the ChatGPT plan. It holds counts only: never tokens of the account
 * or the content of a conversation.
 *
 * @author Gabriel Lima
 */
public interface ChatGptUsagePort {

    /**
     * Adds a usage to a day. A failure to store is not thrown: the count is a convenience.
     *
     * @param day   day of the calls
     * @param usage what the calls spent
     */
    void add(LocalDate day, ChatGptUsage usage);

    /**
     * Gives the usage of every day kept.
     *
     * @return the usage by day, oldest first
     */
    Map<LocalDate, ChatGptUsage> days();

    /**
     * Gives the first day the Mind counted.
     *
     * @param fallback day to give when nothing was counted yet
     * @return the first day counted, or the fallback
     */
    LocalDate since(LocalDate fallback);
}
