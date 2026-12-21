package jason.mind.api.infrastructure.adapters.out.chatgpt;

import jason.mind.api.core.ports.out.chatgpt.SecretGeneratorPort;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.UUID;

/**
 * Random values of the sign-in from {@link SecureRandom}: base64url without padding, the PKCE S256 challenge and a
 * UUIDv4 host id.
 *
 * @author Gabriel Lima
 */
public class SecretGeneratorAdapter implements SecretGeneratorPort {

    private final SecureRandom random = new SecureRandom();

    @Override
    public String random(int bytes) {
        byte[] value = new byte[bytes];
        this.random.nextBytes(value);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(value);
    }

    @Override
    public String challenge(String verifier) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is not available", e);
        }
    }

    @Override
    public String hostId() {
        return "urn:uuid:" + UUID.randomUUID();
    }
}
