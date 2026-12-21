package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.ports.in.chatgpt.CancelChatGptSignInPort;
import jason.mind.api.core.ports.in.chatgpt.ChatGptStatusOut;
import jason.mind.api.core.ports.in.chatgpt.FindChatGptStatusPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptPendingSignInPort;
import lombok.RequiredArgsConstructor;

/**
 * Use case that cancels the sign-in waiting for the browser.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class CancelChatGptSignInUseCase implements CancelChatGptSignInPort {

    /** Attempts waiting for the browser. */
    private final ChatGptPendingSignInPort pending;

    /** Reads the state after the cancellation. */
    private final FindChatGptStatusPort status;

    @Override
    public ChatGptStatusOut execute() {
        this.pending.clear();
        return this.status.execute();
    }
}
