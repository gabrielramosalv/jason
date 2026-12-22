package jason.mind.api.infrastructure.adapters.out.chatgpt;

import jason.mind.api.core.domain.model.chatgpt.ChatGptUsage;
import jason.mind.api.core.ports.out.chatgpt.ChatGptUsagePort;

import javax.json.Json;
import javax.json.JsonException;
import javax.json.JsonObject;
import javax.json.JsonObjectBuilder;
import javax.json.JsonReader;
import java.io.IOException;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.TreeMap;
import java.util.logging.Logger;

/**
 * Adapter that keeps the usage of the ChatGPT plan, by day, in {@code ~/.jason-mind/chatgpt-usage.json}, next to the
 * session of the account, so the total survives a restart. The file holds counts only.
 *
 * @author Gabriel Lima
 */
public class ChatGptUsageFileAdapter implements ChatGptUsagePort {

    /** Logger of the integration. */
    private static final Logger LOGGER = Logger.getLogger("Mind");

    /** File that holds the usage. */
    private final Path file;

    /** Lock that serializes reads and writes of the file. */
    private final Object lock = new Object();

    /** Usage by day, loaded on first use. */
    private Map<LocalDate, ChatGptUsage> days;

    /**
     * Creates the adapter on the file of the user directory.
     */
    public ChatGptUsageFileAdapter() {
        this(Path.of(System.getProperty("user.home"), ".jason-mind", "chatgpt-usage.json"));
    }

    ChatGptUsageFileAdapter(Path file) {
        this.file = file;
    }

    @Override
    public void add(LocalDate day, ChatGptUsage usage) {
        synchronized (this.lock) {
            this.load();
            this.days.merge(day, usage, ChatGptUsage::plus);
            this.store();
        }
    }

    @Override
    public Map<LocalDate, ChatGptUsage> days() {
        synchronized (this.lock) {
            this.load();
            return new TreeMap<>(this.days);
        }
    }

    @Override
    public LocalDate since(LocalDate fallback) {
        synchronized (this.lock) {
            this.load();
            return this.days.isEmpty() ? fallback : ((TreeMap<LocalDate, ChatGptUsage>) this.days).firstKey();
        }
    }

    private void load() {
        if (this.days != null) {
            return;
        }
        this.days = new TreeMap<>();
        if (!Files.isRegularFile(this.file)) {
            return;
        }
        try (JsonReader reader = Json.createReader(new StringReader(Files.readString(this.file, StandardCharsets.UTF_8)))) {
            JsonObject days = reader.readObject().getJsonObject("days");
            if (days == null) {
                return;
            }
            for (String key : days.keySet()) {
                JsonObject day = days.getJsonObject(key);
                this.days.put(LocalDate.parse(key), new ChatGptUsage(day.getJsonNumber("input").longValue(),
                        day.getJsonNumber("output").longValue(), day.getJsonNumber("requests").longValue()));
            }
        } catch (IOException | JsonException | DateTimeParseException | ClassCastException | NullPointerException e) {
            LOGGER.warning("Mind: ChatGPT usage file not read: " + e.getClass().getSimpleName());
        }
    }

    private void store() {
        JsonObjectBuilder days = Json.createObjectBuilder();
        this.days.forEach((day, usage) -> days.add(day.toString(), Json.createObjectBuilder()
                .add("input", usage.input()).add("output", usage.output()).add("requests", usage.requests())));
        String text = Json.createObjectBuilder().add("format", 1).add("days", days).build().toString();
        try {
            Files.createDirectories(this.file.getParent());
            Path temp = Files.createTempFile(this.file.getParent(), "chatgpt-usage-", ".tmp");
            try {
                Files.writeString(temp, text, StandardCharsets.UTF_8);
                try {
                    Files.move(temp, this.file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                } catch (AtomicMoveNotSupportedException e) {
                    Files.move(temp, this.file, StandardCopyOption.REPLACE_EXISTING);
                }
            } finally {
                Files.deleteIfExists(temp);
            }
        } catch (IOException e) {
            LOGGER.warning("Mind: ChatGPT usage not stored: " + e.getClass().getSimpleName());
        }
    }
}
