package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.domain.model.chatgpt.ChatGptCredentials;
import jason.mind.api.core.ports.in.chatgpt.ChatGptStatusOut;
import jason.mind.api.core.ports.in.chatgpt.FindChatGptStatusPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptCredentialStorePort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptPendingSignInPort;
import jason.mind.api.core.ports.out.clock.ClockProviderPort;
import lombok.RequiredArgsConstructor;

/**
 * Use case that reports the state of the connection with ChatGPT from the stored credentials.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class FindChatGptStatusUseCase implements FindChatGptStatusPort {

    /** Protected storage of the credentials. */
    private final ChatGptCredentialStorePort store;

    /** Attempts waiting for the browser. */
    private final ChatGptPendingSignInPort pending;

    /** Wall clock. */
    private final ClockProviderPort clock;

    @Override
    public ChatGptStatusOut execute() {
        ChatGptCredentials credentials = this.store.load().orElse(null);
        boolean connected = credentials != null && credentials.signedIn();
        Long expires = connected ? Math.max(0L, (credentials.expiresAt() - this.clock.nowMilliseconds()) / 1000L) : null;
        return new ChatGptStatusOut(connected, connected && credentials.planUsageEnabled(),
                credentials == null ? null : credentials.email(), expires, this.pending.any(), this.store.available());
    }
}
