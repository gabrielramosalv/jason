package jason.mind.api.core.ports.out.chatgpt;

import java.util.List;

/**
 * Tokens returned by the OpenAI token endpoint.
 *
 * @param idToken      ID token, or {@code null} when the response has none (refresh)
 * @param accessToken  access token
 * @param refreshToken refresh token (rotated at every use)
 * @param scopes       granted scopes
 * @param expiresIn    lifetime of the access token, in seconds
 * @author Gabriel Lima
 */
public record ChatGptTokens(String idToken, String accessToken, String refreshToken, List<String> scopes, long expiresIn) {

    /**
     * Describes the tokens without the secrets.
     *
     * @return text with no token in it
     */
    @Override
    public String toString() {
        return "ChatGptTokens[scopes=" + this.scopes + ", expiresIn=" + this.expiresIn + "]";
    }
}
