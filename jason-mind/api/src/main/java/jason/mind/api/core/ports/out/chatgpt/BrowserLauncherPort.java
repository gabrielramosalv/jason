package jason.mind.api.core.ports.out.chatgpt;

/**
 * Output port that opens an address in the system browser.
 *
 * @author Gabriel Lima
 */
public interface BrowserLauncherPort {

    /**
     * Opens the address in the default browser.
     *
     * @param url address to open
     * @return {@code true} when the browser was asked to open it
     */
    boolean open(String url);
}
