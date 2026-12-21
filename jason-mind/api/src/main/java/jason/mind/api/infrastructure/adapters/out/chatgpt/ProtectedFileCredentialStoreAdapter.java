package jason.mind.api.infrastructure.adapters.out.chatgpt;

import jason.mind.api.core.domain.model.chatgpt.ChatGptCredentials;
import jason.mind.api.core.ports.out.chatgpt.ChatGptCredentialStorePort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptStorageException;

import javax.json.Json;
import javax.json.JsonArrayBuilder;
import javax.json.JsonException;
import javax.json.JsonObject;
import javax.json.JsonObjectBuilder;
import javax.json.JsonReader;
import javax.json.JsonString;
import java.io.IOException;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.FileSystems;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.List;
import java.util.Optional;
import java.util.logging.Logger;

/**
 * Credentials kept in one file under the home of the user, protected as a whole by the operating system. The file is
 * replaced atomically and, on POSIX systems, readable only by its owner.
 *
 * @author Gabriel Lima
 */
public class ProtectedFileCredentialStoreAdapter implements ChatGptCredentialStorePort {

    private static final Logger LOGGER = Logger.getLogger("Mind");

    private static final int FORMAT = 1;

    private final Path file;

    private final SecretProtector protector;

    private final Object lock = new Object();

    /**
     * Creates the store in {@code ~/.jason-mind/chatgpt-credentials} with the protection of this operating system.
     */
    public ProtectedFileCredentialStoreAdapter() {
        this(Path.of(System.getProperty("user.home"), ".jason-mind", "chatgpt-credentials"), systemProtector());
    }

    ProtectedFileCredentialStoreAdapter(Path file, SecretProtector protector) {
        this.file = file;
        this.protector = protector;
    }

    static SecretProtector systemProtector() {
        String os = System.getProperty("os.name", "").toLowerCase();
        if (os.contains("win")) {
            return new WindowsDpapiProtector();
        }
        if (os.contains("mac")) {
            return new KeyringProtector(new KeyringProtector.MacKeychain());
        }
        return new KeyringProtector(new KeyringProtector.SecretToolKeyring());
    }

    @Override
    public boolean available() {
        return this.protector.available();
    }

    @Override
    public Optional<ChatGptCredentials> load() {
        synchronized (this.lock) {
            if (!Files.isRegularFile(this.file) || !this.protector.available()) {
                return Optional.empty();
            }
            try {
                byte[] plain = this.protector.unprotect(Files.readAllBytes(this.file));
                return Optional.of(read(new String(plain, StandardCharsets.UTF_8)));
            } catch (IOException | RuntimeException e) {
                LOGGER.warning("Mind: ChatGPT credentials unreadable: " + e.getClass().getSimpleName());
                return Optional.empty();
            }
        }
    }

    @Override
    public void save(ChatGptCredentials credentials) {
        synchronized (this.lock) {
            if (!this.protector.available()) {
                throw new ChatGptStorageException("no protected storage on this machine");
            }
            try {
                byte[] sealed = this.protector.protect(write(credentials).getBytes(StandardCharsets.UTF_8));
                Files.createDirectories(this.file.getParent());
                Path temp = Files.createTempFile(this.file.getParent(), "chatgpt-", ".tmp");
                try {
                    restrict(temp);
                    Files.write(temp, sealed);
                    try {
                        Files.move(temp, this.file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                    } catch (AtomicMoveNotSupportedException e) {
                        Files.move(temp, this.file, StandardCopyOption.REPLACE_EXISTING);
                    }
                } finally {
                    Files.deleteIfExists(temp);
                }
            } catch (IOException e) {
                throw new ChatGptStorageException("credentials not stored: " + e.getClass().getSimpleName());
            }
        }
    }

    @Override
    public void clear() {
        synchronized (this.lock) {
            try {
                Files.deleteIfExists(this.file);
            } catch (IOException e) {
                LOGGER.warning("Mind: ChatGPT credentials not removed: " + e.getClass().getSimpleName());
            }
        }
    }

    private static void restrict(Path path) throws IOException {
        if (FileSystems.getDefault().supportedFileAttributeViews().contains("posix")) {
            Files.setPosixFilePermissions(path, PosixFilePermissions.fromString("rw-------"));
        }
    }

    static String write(ChatGptCredentials c) {
        JsonObjectBuilder out = Json.createObjectBuilder().add("format", FORMAT);
        put(out, "email", c.email());
        put(out, "subject", c.subject());
        put(out, "clientId", c.clientId());
        put(out, "hostId", c.hostId());
        put(out, "idToken", c.idToken());
        put(out, "accessToken", c.accessToken());
        put(out, "refreshToken", c.refreshToken());
        JsonArrayBuilder scopes = Json.createArrayBuilder();
        c.scopes().forEach(scopes::add);
        return out.add("scopes", scopes).add("expiresAt", c.expiresAt()).add("savedAt", c.savedAt()).build().toString();
    }

    static ChatGptCredentials read(String text) {
        try (JsonReader reader = Json.createReader(new StringReader(text))) {
            JsonObject in = reader.readObject();
            if (in.getInt("format", 0) != FORMAT) {
                throw new IllegalStateException("unknown credentials format");
            }
            List<String> scopes = in.containsKey("scopes")
                    ? in.getJsonArray("scopes").getValuesAs(JsonString.class).stream().map(JsonString::getString).toList()
                    : List.of();
            return new ChatGptCredentials(in.getString("email", null), in.getString("subject", null),
                    in.getString("clientId", null), in.getString("hostId", null), in.getString("idToken", null),
                    in.getString("accessToken", null), in.getString("refreshToken", null), scopes,
                    in.getJsonNumber("expiresAt").longValue(), in.getJsonNumber("savedAt").longValue());
        } catch (JsonException | ClassCastException | NullPointerException e) {
            throw new IllegalStateException("malformed credentials");
        }
    }

    private static void put(JsonObjectBuilder out, String name, String value) {
        if (value != null) {
            out.add(name, value);
        }
    }
}
