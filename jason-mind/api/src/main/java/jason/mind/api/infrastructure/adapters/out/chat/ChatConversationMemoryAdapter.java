package jason.mind.api.infrastructure.adapters.out.chat;

import jason.mind.api.core.domain.model.chat.ChatMessage;
import jason.mind.api.core.ports.out.chat.ChatConversationPort;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Adapter that keeps the conversations in memory. The least recently used ones are dropped beyond a limit, and each
 * keeps only its newest messages. Nothing survives a restart of the Mind API.
 *
 * @author Gabriel Lima
 */
public class ChatConversationMemoryAdapter implements ChatConversationPort {

    /** Most conversations kept. */
    private static final int MAX_CONVERSATIONS = 32;

    /** Most messages kept in each conversation. */
    private static final int MAX_MESSAGES = 200;

    /** Conversations by id, in order of use. */
    private final Map<String, List<ChatMessage>> conversations = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, List<ChatMessage>> eldest) {
            return this.size() > MAX_CONVERSATIONS;
        }
    };

    @Override
    public synchronized String create() {
        String id = UUID.randomUUID().toString();
        this.conversations.put(id, new ArrayList<>());
        return id;
    }

    @Override
    public synchronized boolean exists(String id) {
        return id != null && this.conversations.containsKey(id);
    }

    @Override
    public synchronized List<ChatMessage> messages(String id) {
        List<ChatMessage> messages = id == null ? null : this.conversations.get(id);
        return messages == null ? List.of() : List.copyOf(messages);
    }

    @Override
    public synchronized void append(String id, List<ChatMessage> messages) {
        List<ChatMessage> kept = id == null ? null : this.conversations.get(id);
        if (kept == null) {
            return;
        }
        kept.addAll(messages);
        if (kept.size() > MAX_MESSAGES) {
            kept.subList(0, kept.size() - MAX_MESSAGES).clear();
        }
    }

    @Override
    public synchronized void clear() {
        this.conversations.clear();
    }
}
