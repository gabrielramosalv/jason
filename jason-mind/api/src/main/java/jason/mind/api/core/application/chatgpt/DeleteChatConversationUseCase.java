package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.ports.in.chatgpt.DeleteChatConversationPort;
import jason.mind.api.core.ports.out.chat.ChatConversationPort;
import lombok.RequiredArgsConstructor;

/**
 * Use case that deletes one conversation of the chat.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class DeleteChatConversationUseCase implements DeleteChatConversationPort {

    /** Conversations of the chat. */
    private final ChatConversationPort conversations;

    @Override
    public void execute(String id) {
        if (!this.conversations.delete(id)) {
            throw new ChatConversationNotFoundException(id);
        }
    }
}
