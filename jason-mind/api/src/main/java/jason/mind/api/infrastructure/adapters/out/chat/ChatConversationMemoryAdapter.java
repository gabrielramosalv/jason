package jason.mind.api.infrastructure.adapters.out.chat;

import jason.mind.api.core.domain.model.chat.ChatConversation;
import jason.mind.api.core.domain.model.chat.ChatConversationSummary;
import jason.mind.api.core.domain.model.chat.ChatMessage;
import jason.mind.api.core.domain.model.chat.ChatRole;
import jason.mind.api.core.domain.model.chat.ChatTurn;
import jason.mind.api.core.ports.out.chat.ChatConversationPort;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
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

    /** Most messages kept in each conversation, for the model and for display. */
    private static final int MAX_MESSAGES = 200;

    /** Longest title, in characters. */
    private static final int MAX_TITLE = 60;

    /** What is kept of one conversation. */
    private static final class Kept {

        /** Messages the model gets as history: only questions and answers that finished. */
        private final List<ChatMessage> messages = new ArrayList<>();

        /** Turns the person saw, including interrupted answers. */
        private final List<ChatTurn> turns = new ArrayList<>();

        /** Title, set by the first question. */
        private String title = "";

        /** Moment of the last activity. */
        private long updatedAt = System.currentTimeMillis();
    }

    /** Conversations by id, in order of use. */
    private final Map<String, Kept> conversations = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Kept> eldest) {
            return this.size() > MAX_CONVERSATIONS;
        }
    };

    @Override
    public synchronized String create() {
        String id = UUID.randomUUID().toString();
        this.conversations.put(id, new Kept());
        return id;
    }

    @Override
    public synchronized boolean exists(String id) {
        return id != null && this.conversations.containsKey(id);
    }

    @Override
    public synchronized List<ChatMessage> messages(String id) {
        Kept kept = id == null ? null : this.conversations.get(id);
        return kept == null ? List.of() : List.copyOf(kept.messages);
    }

    @Override
    public synchronized void append(String id, List<ChatMessage> messages) {
        Kept kept = id == null ? null : this.conversations.get(id);
        if (kept == null) {
            return;
        }
        kept.messages.addAll(messages);
        if (kept.messages.size() > MAX_MESSAGES) {
            kept.messages.subList(0, kept.messages.size() - MAX_MESSAGES).clear();
        }
        kept.updatedAt = System.currentTimeMillis();
    }

    @Override
    public synchronized void addTurn(String id, ChatTurn turn) {
        Kept kept = id == null ? null : this.conversations.get(id);
        if (kept == null) {
            return;
        }
        if (kept.title.isEmpty() && turn.role() == ChatRole.USER) {
            kept.title = title(turn.text());
        }
        kept.turns.add(turn);
        if (kept.turns.size() > MAX_MESSAGES) {
            kept.turns.subList(0, kept.turns.size() - MAX_MESSAGES).clear();
        }
        kept.updatedAt = System.currentTimeMillis();
    }

    @Override
    public synchronized void rename(String id, String title) {
        Kept kept = id == null ? null : this.conversations.get(id);
        if (kept != null && title != null && !title.isBlank()) {
            kept.title = title(title);
        }
    }

    @Override
    public synchronized List<ChatConversationSummary> list() {
        return this.conversations.entrySet().stream()
                .map(entry -> new ChatConversationSummary(entry.getKey(), entry.getValue().title,
                        entry.getValue().updatedAt, entry.getValue().turns.size()))
                .filter(summary -> summary.messages() > 0)
                .sorted(Comparator.comparingLong(ChatConversationSummary::updatedAt).reversed())
                .toList();
    }

    @Override
    public synchronized Optional<ChatConversation> find(String id) {
        Kept kept = id == null ? null : this.conversations.get(id);
        return kept == null ? Optional.empty()
                : Optional.of(new ChatConversation(id, kept.title, kept.updatedAt, List.copyOf(kept.turns)));
    }

    @Override
    public synchronized boolean delete(String id) {
        return id != null && this.conversations.remove(id) != null;
    }

    @Override
    public int limit() {
        return MAX_CONVERSATIONS;
    }

    @Override
    public synchronized void clear() {
        this.conversations.clear();
    }

    private static String title(String question) {
        String text = question == null ? "" : question.strip().replaceAll("\\s+", " ");
        return text.length() <= MAX_TITLE ? text : text.substring(0, MAX_TITLE - 1).stripTrailing() + "…";
    }
}
