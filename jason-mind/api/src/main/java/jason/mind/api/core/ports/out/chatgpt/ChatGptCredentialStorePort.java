package jason.mind.api.core.ports.out.chatgpt;

import jason.mind.api.core.domain.model.chatgpt.ChatGptCredentials;

import java.util.Optional;

/**
 * Output port of the protected storage of the ChatGPT credentials of this machine. There is no unprotected fallback:
 * when the machine cannot protect them, nothing is stored.
 *
 * @author Gabriel Lima
 */
public interface ChatGptCredentialStorePort {

    /**
     * Tells whether the machine can keep the credentials protected.
     *
     * @return {@code true} when saving is possible
     */
    boolean available();

    /**
     * Reads the stored credentials.
     *
     * @return the credentials, or empty when there are none or they cannot be read
     */
    Optional<ChatGptCredentials> load();

    /**
     * Replaces the stored credentials in one step.
     *
     * @param credentials credentials to keep
     * @throws ChatGptStorageException when they cannot be stored protected
     */
    void save(ChatGptCredentials credentials);

    /**
     * Removes the stored credentials.
     */
    void clear();
}
