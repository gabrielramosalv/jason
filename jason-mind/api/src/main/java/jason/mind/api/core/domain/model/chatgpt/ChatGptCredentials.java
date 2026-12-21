package jason.mind.api.core.domain.model.chatgpt;

import java.util.List;

/**
 * Registration of a ChatGPT account on this host and, while signed in, the tokens of its session. A sign-out clears
 * the tokens but keeps the registration (account and issued client id), so a later sign-in reuses it.
 *
 * @param email         email of the account, from the validated ID token
 * @param subject       validated subject of the ID token, the identity of the account
 * @param clientId      client id issued by OpenAI when the account was registered
 * @param hostId        identifier of this host sent as {@code ext_agent_host_id}
 * @param idToken       ID token kept to hint the account at the next sign-in, or {@code null} when signed out
 * @param accessToken   access token, or {@code null} when signed out
 * @param refreshToken  refresh token, or {@code null} when signed out
 * @param scopes        scopes granted by the user
 * @param expiresAt     instant the access token expires, in epoch milliseconds
 * @param savedAt       instant the tokens were received, in epoch milliseconds
 * @author Gabriel Lima
 */
public record ChatGptCredentials(String email, String subject, String clientId, String hostId, String idToken,
                                 String accessToken, String refreshToken, List<String> scopes, long expiresAt,
                                 long savedAt) {

    /** Scope that lets the app use the plan of the user for Responses requests. */
    public static final String PLAN_USAGE_SCOPE = "chatgpt.tokens.use.direct";

    /**
     * Copies the scopes into an immutable list.
     */
    public ChatGptCredentials {
        scopes = scopes == null ? List.of() : List.copyOf(scopes);
    }

    /**
     * Tells whether there is a session with tokens.
     *
     * @return {@code true} when both the access and the refresh token are present
     */
    public boolean signedIn() {
        return this.accessToken != null && this.refreshToken != null;
    }

    /**
     * Tells whether the user allowed this app to use the plan.
     *
     * @return {@code true} when the plan usage scope was granted
     */
    public boolean planUsageEnabled() {
        return this.scopes.contains(PLAN_USAGE_SCOPE);
    }

    /**
     * Returns the same registration with the tokens of a new session.
     *
     * @param newIdToken      new ID token
     * @param newAccessToken  new access token
     * @param newRefreshToken new refresh token
     * @param newScopes       scopes of the new tokens
     * @param newExpiresAt    expiry of the new access token, in epoch milliseconds
     * @param now             instant the tokens were received, in epoch milliseconds
     * @return credentials with the new tokens
     */
    public ChatGptCredentials withSession(String newIdToken, String newAccessToken, String newRefreshToken,
                                          List<String> newScopes, long newExpiresAt, long now) {
        return new ChatGptCredentials(this.email, this.subject, this.clientId, this.hostId, newIdToken, newAccessToken,
                newRefreshToken, newScopes, newExpiresAt, now);
    }

    /**
     * Returns the same registration without any token.
     *
     * @return credentials of a signed out account
     */
    public ChatGptCredentials signedOut() {
        return new ChatGptCredentials(this.email, this.subject, this.clientId, this.hostId, null, null, null,
                this.scopes, 0L, this.savedAt);
    }

    /**
     * Describes the credentials without any token.
     *
     * @return text that never carries a token
     */
    @Override
    public String toString() {
        return "ChatGptCredentials[email=" + this.email + ", clientId=" + this.clientId + ", signedIn=" + this.signedIn() + "]";
    }
}
