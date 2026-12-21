package jason.mind.api.core.ports.out.chatgpt;

/**
 * Identity proven by a validated ID token.
 *
 * @param subject identity of the account ({@code sub})
 * @param email   email of the account, or {@code null} when the token has none
 * @author Gabriel Lima
 */
public record ChatGptIdentity(String subject, String email) {
}
