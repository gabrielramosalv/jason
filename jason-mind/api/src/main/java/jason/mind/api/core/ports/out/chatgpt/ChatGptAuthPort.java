package jason.mind.api.core.ports.out.chatgpt;

/**
 * Output port of the OpenAI authorization server.
 *
 * @author Gabriel Lima
 */
public interface ChatGptAuthPort {

    /**
     * Builds the address of the authorization page.
     *
     * @param request parameters of the attempt
     * @return the address to open in the browser
     */
    String authorizationUrl(AuthorizationRequest request);

    /**
     * Exchanges the authorization code for tokens.
     *
     * @param clientId    client id of the registration
     * @param code        authorization code
     * @param redirectUri the same redirect URI of the authorization request
     * @param verifier    PKCE verifier of the attempt
     * @return the tokens
     * @throws ChatGptAuthException when OpenAI refuses the exchange
     */
    ChatGptTokens exchangeCode(String clientId, String code, String redirectUri, String verifier);

    /**
     * Renews the session with the refresh token.
     *
     * @param clientId     client id of the registration
     * @param refreshToken current refresh token
     * @return the new tokens (the refresh token is replaced)
     * @throws ChatGptAuthException when OpenAI refuses the refresh
     */
    ChatGptTokens refresh(String clientId, String refreshToken);

    /**
     * Validates an ID token: signature against the published keys, issuer, audience, expiry and nonce.
     *
     * @param idToken  token to validate
     * @param clientId expected audience
     * @param nonce    nonce sent in the authorization request, or {@code null} when it is not checked (refresh)
     * @return the identity the token proves
     * @throws ChatGptAuthException when any check fails
     */
    ChatGptIdentity validateIdToken(String idToken, String clientId, String nonce);

    /**
     * Revokes a refresh token at the server, as far as the server supports it.
     *
     * @param clientId     client id of the registration
     * @param refreshToken token to revoke
     * @return {@code true} when OpenAI confirmed the revocation
     */
    boolean revoke(String clientId, String refreshToken);

    /**
     * Parameters of an authorization request.
     *
     * @param clientId      client id; the dynamic registration id on the first sign-in
     * @param firstSignIn   whether this registers the app and sends the agent name
     * @param hostId        {@code ext_agent_host_id}
     * @param redirectUri   loopback redirect URI
     * @param state         anti-forgery state
     * @param nonce         ID token nonce
     * @param challenge     PKCE S256 challenge
     * @param idTokenHint   ID token of a previous sign-in, or {@code null}
     * @param loginHint     email of a previous sign-in, or {@code null}
     */
    record AuthorizationRequest(String clientId, boolean firstSignIn, String hostId, String redirectUri, String state,
                                String nonce, String challenge, String idTokenHint, String loginHint) {
    }
}
