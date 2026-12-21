package jason.mind.api.infrastructure.adapters.out.chatgpt;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;

/**
 * AES-GCM with a key kept in the keyring of the system (macOS Keychain or the Secret Service of Linux), so the file
 * holds only ciphertext.
 *
 * @author Gabriel Lima
 */
class KeyringProtector implements SecretProtector {

    private static final int IV_BYTES = 12;

    private static final int TAG_BITS = 128;

    private final Keyring keyring;

    private final SecureRandom random = new SecureRandom();

    KeyringProtector(Keyring keyring) {
        this.keyring = keyring;
    }

    @Override
    public boolean available() {
        return this.keyring.available();
    }

    @Override
    public byte[] protect(byte[] plain) throws IOException {
        byte[] key = this.keyring.read();
        if (key == null) {
            key = new byte[32];
            this.random.nextBytes(key);
            this.keyring.write(key);
        }
        byte[] iv = new byte[IV_BYTES];
        this.random.nextBytes(iv);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(TAG_BITS, iv));
            byte[] sealed = cipher.doFinal(plain);
            return ByteBuffer.allocate(IV_BYTES + sealed.length).put(iv).put(sealed).array();
        } catch (GeneralSecurityException e) {
            throw new IOException("encryption failed", e);
        } finally {
            Arrays.fill(key, (byte) 0);
        }
    }

    @Override
    public byte[] unprotect(byte[] protectedBytes) throws IOException {
        byte[] key = this.keyring.read();
        if (key == null || protectedBytes.length <= IV_BYTES) {
            throw new IOException("no key to read the credentials");
        }
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"),
                    new GCMParameterSpec(TAG_BITS, protectedBytes, 0, IV_BYTES));
            return cipher.doFinal(protectedBytes, IV_BYTES, protectedBytes.length - IV_BYTES);
        } catch (GeneralSecurityException e) {
            throw new IOException("decryption failed", e);
        } finally {
            Arrays.fill(key, (byte) 0);
        }
    }

    /**
     * Where the key of the file lives.
     */
    interface Keyring {

        boolean available();

        byte[] read() throws IOException;

        void write(byte[] key) throws IOException;
    }

    /**
     * Secret Service of Linux through {@code secret-tool}; the key goes on the standard input.
     */
    static class SecretToolKeyring implements Keyring {

        private static final java.util.List<String> ATTRIBUTES = java.util.List.of("application", "jason-mind-inspector",
                "item", "chatgpt-credentials-key");

        @Override
        public boolean available() {
            return System.getProperty("os.name", "").toLowerCase().contains("linux") && SystemCommand.exists("secret-tool");
        }

        @Override
        public byte[] read() throws IOException {
            java.util.List<String> command = new java.util.ArrayList<>(java.util.List.of("secret-tool", "lookup"));
            command.addAll(ATTRIBUTES);
            try {
                String value = SystemCommand.run(command, null);
                return value.isEmpty() ? null : Base64.getDecoder().decode(value);
            } catch (IOException | IllegalArgumentException e) {
                return null;
            }
        }

        @Override
        public void write(byte[] key) throws IOException {
            java.util.List<String> command = new java.util.ArrayList<>(java.util.List.of("secret-tool", "store",
                    "--label=Jason Mind Inspector ChatGPT"));
            command.addAll(ATTRIBUTES);
            SystemCommand.run(command, Base64.getEncoder().encodeToString(key));
        }
    }

    /**
     * macOS Keychain through {@code security}; with {@code -w} last and no value, the key is read from the standard
     * input.
     */
    static class MacKeychain implements Keyring {

        private static final String SERVICE = "jason-mind-inspector-chatgpt";

        @Override
        public boolean available() {
            return System.getProperty("os.name", "").toLowerCase().contains("mac") && SystemCommand.exists("security");
        }

        @Override
        public byte[] read() throws IOException {
            try {
                String value = SystemCommand.run(java.util.List.of("security", "find-generic-password", "-a",
                        System.getProperty("user.name", "user"), "-s", SERVICE, "-w"), null);
                return value.isEmpty() ? null : Base64.getDecoder().decode(value);
            } catch (IOException | IllegalArgumentException e) {
                return null;
            }
        }

        @Override
        public void write(byte[] key) throws IOException {
            String encoded = Base64.getEncoder().encodeToString(key);
            SystemCommand.run(java.util.List.of("security", "add-generic-password", "-U", "-a",
                    System.getProperty("user.name", "user"), "-s", SERVICE, "-w"), encoded + "\n" + encoded + "\n");
        }
    }
}
