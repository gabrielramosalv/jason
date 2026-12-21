package jason.mind.api.infrastructure.adapters.out.chatgpt;

import java.io.IOException;

/**
 * Protection of bytes by the operating system of the user, so the stored file cannot be read by another account.
 *
 * @author Gabriel Lima
 */
interface SecretProtector {

    /**
     * Tells whether this machine offers the protection.
     *
     * @return {@code true} when protect and unprotect work here
     */
    boolean available();

    /**
     * Protects the bytes.
     *
     * @param plain bytes to protect
     * @return protected bytes
     * @throws IOException when the system refuses
     */
    byte[] protect(byte[] plain) throws IOException;

    /**
     * Recovers protected bytes.
     *
     * @param protectedBytes bytes returned by {@link #protect(byte[])}
     * @return the original bytes
     * @throws IOException when the system refuses
     */
    byte[] unprotect(byte[] protectedBytes) throws IOException;
}
