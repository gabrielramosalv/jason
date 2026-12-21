package jason.mind.api.core.ports.in.chatgpt;

/**
 * Request of a response from a model.
 *
 * @param body JSON body with {@code model}, {@code input} and optionally {@code instructions}, {@code tools},
 *             {@code reasoning} and {@code text}
 * @author Gabriel Lima
 */
public record StreamChatGptResponseIn(String body) {
}
