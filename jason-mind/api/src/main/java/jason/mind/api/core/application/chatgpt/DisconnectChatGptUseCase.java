package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.ports.in.chatgpt.ChatGptStatusOut;
import jason.mind.api.core.ports.in.chatgpt.DisconnectChatGptPort;
import jason.mind.api.core.ports.in.chatgpt.FindChatGptStatusPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptPendingSignInPort;
import jason.mind.api.core.ports.out.chat.ChatConversationPort;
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

    /** Attempts waiting for the browser, dropped with the sign-out. */
    private final ChatGptPendingSignInPort pending;

    /** Conversations of the chat, dropped with the sign-out. */
    private final ChatConversationPort conversations;

    /** Reads the state after the sign-out. */
    private final FindChatGptStatusPort status;

    @Override
    public ChatGptStatusOut execute() {
        this.session.signOut();
        this.pending.clear();
        this.conversations.clear();
        return this.status.execute();
    }
}
