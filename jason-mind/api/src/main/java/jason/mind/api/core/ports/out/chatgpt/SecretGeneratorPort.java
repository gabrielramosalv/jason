package jason.mind.api.core.ports.out.chatgpt;

/**
 * Output port that generates the random values of a sign-in attempt.
 *
 * @author Gabriel Lima
 */
public interface SecretGeneratorPort {

    /**
     * Generates an unguessable URL-safe value.
     *
     * @param bytes number of random bytes
     * @return the value, Base64 URL-safe without padding
     */
    String random(int bytes);

    /**
     * Computes the PKCE S256 challenge of a verifier.
     *
     * @param verifier PKCE verifier
     * @return Base64 URL-safe SHA-256 of the verifier, without padding
     */
    String challenge(String verifier);

    /**
     * Generates the identifier of a host.
     *
     * @return {@code urn:uuid:} followed by a random UUID v4
     */
    String hostId();
}
