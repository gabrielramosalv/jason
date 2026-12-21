package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.application.history.InvalidQueryException;
import jason.mind.api.core.domain.model.chatgpt.ChatGptCredentials;
import jason.mind.api.core.ports.in.chatgpt.ConnectChatGptIn;
import jason.mind.api.core.ports.in.chatgpt.ConnectChatGptOut;
import jason.mind.api.core.ports.in.chatgpt.ConnectChatGptPort;
import jason.mind.api.core.ports.out.chatgpt.BrowserLauncherPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptAuthPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptCredentialStorePort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptPendingSignInPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptStorageException;
import jason.mind.api.core.ports.out.chatgpt.SecretGeneratorPort;
import jason.mind.api.core.ports.out.clock.ClockProviderPort;
import lombok.RequiredArgsConstructor;

import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Use case that starts the sign-in with ChatGPT: prepares the attempt (state, nonce, PKCE) and opens the
 * authorization page in the system browser.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class ConnectChatGptUseCase implements ConnectChatGptPort {

    /** Client id used to register the app on the first sign-in. */
    static final String REGISTRATION_CLIENT_ID = "dynamic_agent_client";

    /** Path of the callback on this server. */
    public static final String CALLBACK_PATH = "/auth/callback";

    /** How long an attempt waits for the browser, in milliseconds. */
    private static final long ATTEMPT_MILLIS = 10 * 60_000L;

    /** Hosts a UI origin may have. */
    private static final Set<String> LOCAL_HOSTS = Set.of("localhost", "127.0.0.1", "[::1]");

    /** Protected storage of the credentials. */
    private final ChatGptCredentialStorePort store;

    /** OpenAI authorization server. */
    private final ChatGptAuthPort auth;

    /** Attempts waiting for the browser. */
    private final ChatGptPendingSignInPort pending;

    /** Random values of the attempt. */
    private final SecretGeneratorPort secrets;

    /** System browser. */
    private final BrowserLauncherPort browser;

    /** Wall clock. */
    private final ClockProviderPort clock;

    @Override
    public ConnectChatGptOut execute(ConnectChatGptIn in) {
        if (!this.store.available()) {
            throw new ChatGptStorageException("this machine cannot protect the ChatGPT credentials, so sign-in is disabled");
        }
        String uiOrigin = validOrigin(in.uiOrigin());
        long now = this.clock.nowMilliseconds();
        ChatGptCredentials known = this.store.load().orElse(null);
        String hostId = known != null ? known.hostId() : this.secrets.hostId();
        if (known == null) {
            this.store.save(new ChatGptCredentials(null, null, null, hostId, null, null, null, List.of(), 0L, now));
        }
        boolean first = known == null || known.clientId() == null;
        String clientId = first ? REGISTRATION_CLIENT_ID : known.clientId();
        String verifier = this.secrets.random(48);
        String state = this.secrets.random(32);
        String nonce = this.secrets.random(32);
        String redirectUri = "http://127.0.0.1:" + in.callbackPort() + CALLBACK_PATH;
        this.pending.put(state, new ChatGptPendingSignInPort.Attempt(verifier, nonce, redirectUri, clientId, first,
                uiOrigin, now + ATTEMPT_MILLIS));
        String url = this.auth.authorizationUrl(new ChatGptAuthPort.AuthorizationRequest(clientId, first, hostId,
                redirectUri, state, nonce, this.secrets.challenge(verifier),
                known == null ? null : known.idToken(), known == null ? null : known.email()));
        boolean opened = this.browser.open(url);
        return new ConnectChatGptOut(opened, opened ? null : url);
    }

    /**
     * Accepts only the origin of a UI served from this machine, so the browser is never sent elsewhere.
     *
     * @param origin origin given by the request
     * @return the origin without a trailing slash
     */
    static String validOrigin(String origin) {
        try {
            URI uri = URI.create(origin == null ? "" : origin.trim());
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
            if (uri.getHost() != null && uri.getHost().contains(":")) {
                host = "[" + host + "]";
            }
            boolean plain = uri.getPath() == null || uri.getPath().isEmpty() || uri.getPath().equals("/");
            if (!scheme.equals("http") || !LOCAL_HOSTS.contains(host) || !plain || uri.getUserInfo() != null
                    || uri.getQuery() != null || uri.getFragment() != null) {
                throw new InvalidQueryException("the UI origin must be a local http origin");
            }
            return scheme + "://" + host + (uri.getPort() < 0 ? "" : ":" + uri.getPort());
        } catch (IllegalArgumentException e) {
            throw new InvalidQueryException("the UI origin must be a local http origin");
        }
    }
}
