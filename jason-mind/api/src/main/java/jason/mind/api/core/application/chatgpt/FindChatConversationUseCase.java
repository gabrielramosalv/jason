package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.domain.model.chat.ChatConversation;
import jason.mind.api.core.ports.in.chatgpt.FindChatConversationPort;
import jason.mind.api.core.ports.out.chat.ChatConversationPort;
import lombok.RequiredArgsConstructor;

/**
 * Use case that reads one conversation of the chat.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class FindChatConversationUseCase implements FindChatConversationPort {

    /** Conversations of the chat. */
    private final ChatConversationPort conversations;

    @Override
    public ChatConversation execute(String id) {
        return this.conversations.find(id).orElseThrow(() -> new ChatConversationNotFoundException(id));
    }
}
