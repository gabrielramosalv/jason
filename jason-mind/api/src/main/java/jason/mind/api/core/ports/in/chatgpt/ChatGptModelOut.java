package jason.mind.api.core.ports.in.chatgpt;

/**
 * A model the signed in account can use.
 *
 * @param slug        identifier to send as {@code model}
 * @param displayName   name to show
 * @param contextWindow context window in tokens reported by OpenAI, or {@code null} when it did not send it
 * @author Gabriel Lima
 */
public record ChatGptModelOut(String slug, String displayName, Integer contextWindow) {
}
