package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.domain.model.chatgpt.ChatGptUsage;
import jason.mind.api.core.ports.in.chatgpt.ChatGptUsageOut;
import jason.mind.api.core.ports.in.chatgpt.FindChatGptUsagePort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptUsagePort;
import jason.mind.api.core.ports.out.clock.ClockProviderPort;
import lombok.RequiredArgsConstructor;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/**
 * Use case that reads what the Mind spent on the ChatGPT plan, today and in total.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class FindChatGptUsageUseCase implements FindChatGptUsagePort {

    /** Where the usage is kept. */
    private final ChatGptUsagePort usage;

    /** Wall clock. */
    private final ClockProviderPort clock;

    @Override
    public ChatGptUsageOut execute() {
        LocalDate today = Instant.ofEpochMilli(this.clock.nowMilliseconds()).atZone(ZoneId.systemDefault()).toLocalDate();
        ChatGptUsage total = ChatGptUsage.NONE;
        ChatGptUsage now = ChatGptUsage.NONE;
        for (var day : this.usage.days().entrySet()) {
            total = total.plus(day.getValue());
            if (day.getKey().equals(today)) {
                now = day.getValue();
            }
        }
        return new ChatGptUsageOut(this.usage.since(today).toString(), totals(now), totals(total));
    }

    private static ChatGptUsageOut.Totals totals(ChatGptUsage usage) {
        return new ChatGptUsageOut.Totals(usage.input(), usage.output(), usage.requests());
    }
}
