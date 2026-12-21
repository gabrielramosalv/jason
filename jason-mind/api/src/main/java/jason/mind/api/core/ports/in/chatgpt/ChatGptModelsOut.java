package jason.mind.api.core.ports.in.chatgpt;

import java.util.List;

/**
 * Models available to the signed in account.
 *
 * @param models the models, in the order OpenAI gives them
 * @author Gabriel Lima
 */
public record ChatGptModelsOut(List<ChatGptModelOut> models) {
}
