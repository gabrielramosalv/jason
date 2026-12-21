package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.ports.in.chatgpt.ChatGptModelsOut;
import jason.mind.api.core.ports.in.chatgpt.ListChatGptModelsPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;
import lombok.RequiredArgsConstructor;

/**
 * Use case that lists the models the signed in account can use.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class ListChatGptModelsUseCase implements ListChatGptModelsPort {

    /** Session of the account. */
    private final ChatGptSessionService session;

    /** OpenAI API. */
    private final ChatGptApiPort api;

    @Override
    public ChatGptModelsOut execute() {
        return new ChatGptModelsOut(this.session.withAccessToken(this.api::models));
    }
}
