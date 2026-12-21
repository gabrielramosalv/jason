package jason.mind.api.core.ports.in.chatgpt;

/**
 * A model the signed in account can use.
 *
 * @param slug        identifier to send as {@code model}
 * @param displayName name to show
 * @author Gabriel Lima
 */
public record ChatGptModelOut(String slug, String displayName) {
}
