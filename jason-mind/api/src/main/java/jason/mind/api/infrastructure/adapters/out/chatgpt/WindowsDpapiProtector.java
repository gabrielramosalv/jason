package jason.mind.api.infrastructure.adapters.out.chatgpt;

import java.io.IOException;
import java.util.Base64;
import java.util.List;

/**
 * Windows Data Protection API in the scope of the current user, called through Windows PowerShell.
 *
 * @author Gabriel Lima
 */
class WindowsDpapiProtector implements SecretProtector {

    private static final String SCRIPT = "Add-Type -AssemblyName System.Security;"
            + "$b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim());"
            + "$r=[Security.Cryptography.ProtectedData]::%s($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser);"
            + "[Convert]::ToBase64String($r)";

    @Override
    public boolean available() {
        return System.getProperty("os.name", "").toLowerCase().contains("win") && SystemCommand.exists("powershell");
    }

    @Override
    public byte[] protect(byte[] plain) throws IOException {
        return this.call("Protect", plain);
    }

    @Override
    public byte[] unprotect(byte[] protectedBytes) throws IOException {
        return this.call("Unprotect", protectedBytes);
    }

    private byte[] call(String method, byte[] value) throws IOException {
        String out = SystemCommand.run(List.of("powershell", "-NoProfile", "-NonInteractive", "-Command",
                String.format(SCRIPT, method)), Base64.getEncoder().encodeToString(value));
        try {
            return Base64.getDecoder().decode(out);
        } catch (IllegalArgumentException e) {
            throw new IOException("DPAPI answered an unexpected value");
        }
    }
}
