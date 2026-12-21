package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.domain.model.chatgpt.ChatGptCredentials;
import jason.mind.api.core.ports.in.chatgpt.CompleteChatGptSignInIn;
import jason.mind.api.core.ports.in.chatgpt.CompleteChatGptSignInOut;
import jason.mind.api.core.ports.in.chatgpt.CompleteChatGptSignInPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptAuthException;
import jason.mind.api.core.ports.out.chatgpt.ChatGptAuthPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptCredentialStorePort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptIdentity;
import jason.mind.api.core.ports.out.chatgpt.ChatGptPendingSignInPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptStorageException;
import jason.mind.api.core.ports.out.chatgpt.ChatGptTokens;
import jason.mind.api.core.ports.out.clock.ClockProviderPort;
import lombok.RequiredArgsConstructor;

import java.util.List;
import java.util.logging.Logger;

/**
 * Use case that finishes the sign-in when the browser returns to the callback: checks the state, exchanges the code,
 * validates the ID token and stores the credentials.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class CompleteChatGptSignInUseCase implements CompleteChatGptSignInPort {

    /** Logger of the integration. It never receives a token or a code. */
    private static final Logger LOGGER = Logger.getLogger("Mind");

    /** Protected storage of the credentials. */
    private final ChatGptCredentialStorePort store;

    /** OpenAI authorization server. */
    private final ChatGptAuthPort auth;

    /** Attempts waiting for the browser. */
    private final ChatGptPendingSignInPort pending;

    /** Wall clock. */
    private final ClockProviderPort clock;

    @Override
    public CompleteChatGptSignInOut execute(CompleteChatGptSignInIn in) {
        ChatGptPendingSignInPort.Attempt attempt = in.state() == null ? null : this.pending.take(in.state()).orElse(null);
        if (attempt == null) {
            return new CompleteChatGptSignInOut(null, false, "invalid_state");
        }
        if (in.error() != null) {
            return new CompleteChatGptSignInOut(attempt.uiOrigin(), false, safeError(in.error()));
        }
        if (in.code() == null || in.code().isBlank()) {
            return new CompleteChatGptSignInOut(attempt.uiOrigin(), false, "missing_code");
        }
        String clientId = attempt.clientId();
        if (attempt.firstSignIn()) {
            if (in.clientId() == null || in.clientId().isBlank()) {
                return new CompleteChatGptSignInOut(attempt.uiOrigin(), false, "missing_client_id");
            }
            clientId = in.clientId();
        }
        try {
            ChatGptTokens tokens = this.auth.exchangeCode(clientId, in.code(), attempt.redirectUri(), attempt.verifier());
            if (tokens.idToken() == null || tokens.refreshToken() == null) {
                return new CompleteChatGptSignInOut(attempt.uiOrigin(), false, "incomplete_tokens");
            }
            ChatGptIdentity identity = this.auth.validateIdToken(tokens.idToken(), clientId, attempt.nonce());
            long now = this.clock.nowMilliseconds();
            ChatGptCredentials known = this.store.load().orElseThrow(() -> new ChatGptStorageException("registration missing"));
            this.store.save(new ChatGptCredentials(identity.email(), identity.subject(), clientId, known.hostId(),
                    tokens.idToken(), tokens.accessToken(), tokens.refreshToken(),
                    tokens.scopes() == null ? List.of() : tokens.scopes(), now + tokens.expiresIn() * 1000L, now));
            this.pending.clear();
            return new CompleteChatGptSignInOut(attempt.uiOrigin(), true, null);
        } catch (ChatGptAuthException e) {
            LOGGER.warning("Mind: ChatGPT sign-in refused: " + e.getMessage());
            return new CompleteChatGptSignInOut(attempt.uiOrigin(), false, "sign_in_refused");
        } catch (ChatGptStorageException e) {
            LOGGER.warning("Mind: ChatGPT credentials not stored: " + e.getMessage());
            return new CompleteChatGptSignInOut(attempt.uiOrigin(), false, "storage_unavailable");
        }
    }

    /**
     * Keeps only a short OAuth error code, never free text from the URL.
     *
     * @param error value of the {@code error} parameter
     * @return the code when it is a plain OAuth code, otherwise {@code access_denied}
     */
    private static String safeError(String error) {
        return error.matches("[a-z_]{1,40}") ? error : "access_denied";
    }
}
