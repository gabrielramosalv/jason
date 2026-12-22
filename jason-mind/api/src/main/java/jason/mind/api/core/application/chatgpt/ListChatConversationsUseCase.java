package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.ports.in.chatgpt.ChatConversationsOut;
import jason.mind.api.core.ports.in.chatgpt.ListChatConversationsPort;
import jason.mind.api.core.ports.out.chat.ChatConversationPort;
import lombok.RequiredArgsConstructor;

/**
 * Use case that lists the conversations of the chat.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class ListChatConversationsUseCase implements ListChatConversationsPort {

    /** Conversations of the chat. */
    private final ChatConversationPort conversations;

    @Override
    public ChatConversationsOut execute() {
        return new ChatConversationsOut(this.conversations.list(), this.conversations.limit());
    }
}
