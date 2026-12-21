package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.ports.in.chatgpt.ChatGptStatusOut;
import jason.mind.api.core.ports.in.chatgpt.DisconnectChatGptPort;
import jason.mind.api.core.ports.in.chatgpt.FindChatGptStatusPort;
import lombok.RequiredArgsConstructor;

/**
 * Use case that signs out of ChatGPT.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class DisconnectChatGptUseCase implements DisconnectChatGptPort {

    /** Session of the account. */
    private final ChatGptSessionService session;

    /** Reads the state after the sign-out. */
    private final FindChatGptStatusPort status;

    @Override
    public ChatGptStatusOut execute() {
        this.session.signOut();
        return this.status.execute();
    }
}
