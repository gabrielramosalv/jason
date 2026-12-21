package jason.mind.api.core.ports.out.chatgpt;

import java.util.Optional;

/**
 * Output port that keeps the sign-in attempts that wait for the browser to return. An attempt is used once and
 * expires.
 *
 * @author Gabriel Lima
 */
public interface ChatGptPendingSignInPort {

    /**
     * Keeps an attempt under its state.
     *
     * @param state   anti-forgery state
     * @param attempt the attempt
     */
    void put(String state, Attempt attempt);

    /**
     * Takes the attempt of a state, removing it, when it exists and has not expired.
     *
     * @param state state returned by the browser
     * @return the attempt, or empty
     */
    Optional<Attempt> take(String state);

    /**
     * Tells whether some attempt is waiting.
     *
     * @return {@code true} when one is waiting and has not expired
     */
    boolean any();

    /**
     * Drops every waiting attempt, for when a sign-in has finished and the older ones are no longer needed.
     */
    void clear();

    /**
     * What the callback needs to finish the attempt.
     *
     * @param verifier    PKCE verifier
     * @param nonce       ID token nonce
     * @param redirectUri redirect URI of the authorization request
     * @param clientId    client id used in the request
     * @param firstSignIn whether this attempt registers the app
     * @param uiOrigin    origin of the UI to return to
     * @param expiresAt   expiry, in epoch milliseconds
     */
    record Attempt(String verifier, String nonce, String redirectUri, String clientId, boolean firstSignIn,
                   String uiOrigin, long expiresAt) {
    }
}
