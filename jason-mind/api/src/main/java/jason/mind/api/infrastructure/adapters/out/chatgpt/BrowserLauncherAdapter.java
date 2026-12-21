package jason.mind.api.infrastructure.adapters.out.chatgpt;

import jason.mind.api.core.ports.out.chatgpt.BrowserLauncherPort;

import java.awt.Desktop;
import java.io.IOException;
import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.logging.Logger;

/**
 * Opens an address in the default browser: {@link Desktop} when it supports browsing, otherwise the command of the
 * operating system.
 *
 * @author Gabriel Lima
 */
public class BrowserLauncherAdapter implements BrowserLauncherPort {

    private static final Logger LOGGER = Logger.getLogger("Mind");

    @Override
    public boolean open(String url) {
        try {
            if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(URI.create(url));
                return true;
            }
        } catch (IOException | UnsupportedOperationException | SecurityException e) {
            LOGGER.fine("Mind: desktop browse unavailable: " + e.getClass().getSimpleName());
        }
        List<String> command = command(System.getProperty("os.name", ""), url);
        if (command == null) {
            return false;
        }
        try {
            new ProcessBuilder(command).redirectErrorStream(true).start();
            return true;
        } catch (IOException e) {
            LOGGER.warning("Mind: could not open the browser: " + e.getClass().getSimpleName());
            return false;
        }
    }

    static List<String> command(String osName, String url) {
        String os = osName.toLowerCase(Locale.ROOT);
        if (os.contains("win")) {
            return List.of("rundll32", "url.dll,FileProtocolHandler", url);
        }
        if (os.contains("mac")) {
            return List.of("open", url);
        }
        if (os.contains("nux") || os.contains("nix") || os.contains("bsd")) {
            return List.of("xdg-open", url);
        }
        return null;
    }
}
