package jason.mind.api.infrastructure.adapters.out.chatgpt;

import jason.mind.api.core.ports.out.chatgpt.ChatGptPendingSignInPort;
import jason.mind.api.core.ports.out.clock.ClockProviderPort;
import lombok.RequiredArgsConstructor;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Sign-in attempts kept in memory: each one is taken once and expires.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class PendingSignInMemoryAdapter implements ChatGptPendingSignInPort {

    private static final int MAX_ATTEMPTS = 8;

    private final ClockProviderPort clock;

    private final Map<String, Attempt> attempts = new ConcurrentHashMap<>();

    @Override
    public void put(String state, Attempt attempt) {
        this.expire();
        if (this.attempts.size() >= MAX_ATTEMPTS) {
            this.attempts.clear();
        }
        this.attempts.put(state, attempt);
    }

    @Override
    public Optional<Attempt> take(String state) {
        Attempt attempt = this.attempts.remove(state);
        if (attempt == null || attempt.expiresAt() <= this.clock.nowMilliseconds()) {
            return Optional.empty();
        }
        return Optional.of(attempt);
    }

    @Override
    public boolean any() {
        this.expire();
        return !this.attempts.isEmpty();
    }

    @Override
    public void clear() {
        this.attempts.clear();
    }

    private void expire() {
        long now = this.clock.nowMilliseconds();
        this.attempts.values().removeIf(attempt -> attempt.expiresAt() <= now);
    }
}
