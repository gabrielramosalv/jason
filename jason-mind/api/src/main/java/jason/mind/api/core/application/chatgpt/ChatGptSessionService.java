package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.domain.model.chatgpt.ChatGptCredentials;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiException;
import jason.mind.api.core.ports.out.chatgpt.ChatGptAuthException;
import jason.mind.api.core.ports.out.chatgpt.ChatGptAuthPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptCredentialStorePort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptTokens;
import jason.mind.api.core.ports.out.clock.ClockProviderPort;
import lombok.RequiredArgsConstructor;

import java.util.function.Function;
import java.util.logging.Logger;

/**
 * Keeps the session of the ChatGPT account usable. The refresh token rotates at every use, so every read and renewal
 * of the tokens goes through one lock: two calls never renew with the same refresh token.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class ChatGptSessionService {

    /** Logger of the integration. It never receives a token. */
    private static final Logger LOGGER = Logger.getLogger("Mind");

    /** Margin before the expiry in which the access token is already renewed, in milliseconds. */
    private static final long RENEW_MARGIN_MILLIS = 120_000L;

    /** Protected storage of the credentials. */
    private final ChatGptCredentialStorePort store;

    /** OpenAI authorization server. */
    private final ChatGptAuthPort auth;

    /** Wall clock. */
    private final ClockProviderPort clock;

    /** Lock that serializes the use and renewal of the tokens. */
    private final Object lock = new Object();

    /**
     * Runs a call with a valid access token. When OpenAI answers 401, the session is renewed once and the call is
     * repeated.
     *
     * @param call call that receives the access token
     * @param <T>  type of the result
     * @return result of the call
     * @throws ChatGptNotConnectedException when there is no session, or it cannot be renewed
     */
    public <T> T withAccessToken(Function<String, T> call) {
        String token = this.currentToken(false);
        try {
            return call.apply(token);
        } catch (ChatGptApiException e) {
            if (e.status() != 401) {
                throw e;
            }
        }
        return call.apply(this.currentToken(true));
    }

    /**
     * Signs out: revokes the refresh token as far as the server allows and clears the tokens from this machine.
     *
     * @return {@code true} when OpenAI confirmed the revocation, or there was nothing to revoke
     */
    public boolean signOut() {
        synchronized (this.lock) {
            ChatGptCredentials credentials = this.store.load().orElse(null);
            if (credentials == null || !credentials.signedIn()) {
                return true;
            }
            boolean revoked = false;
            try {
                revoked = this.auth.revoke(credentials.clientId(), credentials.refreshToken());
            } catch (RuntimeException e) {
                LOGGER.warning("Mind: ChatGPT token revocation failed: " + e.getClass().getSimpleName());
            }
            this.store.save(credentials.signedOut());
            return revoked;
        }
    }

    /**
     * Gives the access token, renewing it when it is about to expire or when asked.
     *
     * @param force whether to renew even when the token has not expired
     * @return the access token
     */
    private String currentToken(boolean force) {
        synchronized (this.lock) {
            ChatGptCredentials credentials = this.store.load()
                    .filter(ChatGptCredentials::signedIn)
                    .orElseThrow(() -> new ChatGptNotConnectedException("not connected to ChatGPT"));
            long now = this.clock.nowMilliseconds();
            if (!force && credentials.expiresAt() - now > RENEW_MARGIN_MILLIS) {
                return credentials.accessToken();
            }
            try {
                ChatGptTokens tokens = this.auth.refresh(credentials.clientId(), credentials.refreshToken());
                String idToken = tokens.idToken() != null ? tokens.idToken() : credentials.idToken();
                ChatGptCredentials renewed = credentials.withSession(idToken, tokens.accessToken(),
                        tokens.refreshToken(), tokens.scopes().isEmpty() ? credentials.scopes() : tokens.scopes(),
                        now + tokens.expiresIn() * 1000L, now);
                this.store.save(renewed);
                return renewed.accessToken();
            } catch (ChatGptAuthException e) {
                if (e.invalidGrant()) {
                    this.store.save(credentials.signedOut());
                    throw new ChatGptNotConnectedException("the ChatGPT session expired, sign in again");
                }
                throw e;
            }
        }
    }
}
