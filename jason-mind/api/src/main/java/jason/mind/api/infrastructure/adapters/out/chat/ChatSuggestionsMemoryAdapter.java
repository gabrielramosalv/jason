package jason.mind.api.infrastructure.adapters.out.chat;

import jason.mind.api.core.ports.out.chat.ChatSuggestionsPort;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Adapter that keeps the suggested questions in memory, for the latest model and scope pairs. Nothing survives a restart
 * of the Mind API.
 *
 * @author Gabriel Lima
 */
public class ChatSuggestionsMemoryAdapter implements ChatSuggestionsPort {

    /** Most model and scope pairs kept. */
    private static final int MAX_ENTRIES = 64;

    /** Questions by model and scope, in order of use. */
    private final Map<String, List<String>> kept = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, List<String>> eldest) {
            return this.size() > MAX_ENTRIES;
        }
    };

    @Override
    public synchronized Optional<List<String>> find(String model, String agent, String language) {
        return Optional.ofNullable(this.kept.get(key(model, agent, language)));
    }

    @Override
    public synchronized void save(String model, String agent, String language, List<String> questions) {
        this.kept.put(key(model, agent, language), List.copyOf(questions));
    }

    @Override
    public synchronized void clear() {
        this.kept.clear();
    }

    private static String key(String model, String agent, String language) {
        return model + "|" + (agent == null ? "*" : agent) + "|" + language;
    }
}
