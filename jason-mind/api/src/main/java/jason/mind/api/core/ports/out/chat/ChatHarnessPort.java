package jason.mind.api.core.ports.out.chat;

import jason.mind.api.core.domain.model.chat.HarnessPart;
import jason.mind.api.core.domain.model.chat.ToolCatalog;

import java.util.List;

/**
 * Port that reads the files of the harness of the chat.
 *
 * @author Gabriel Lima
 */
public interface ChatHarnessPort {

    /**
     * Reads the files of the harness.
     *
     * @return the files, in the order they enter the prompt
     */
    List<HarnessPart> parts();

    /**
     * Reads the tools offered to the model.
     *
     * @return the tools and their namespace
     */
    ToolCatalog tools();

    /**
     * Reads the instructions that ask the model for the title of a conversation.
     *
     * @return the instructions
     */
    String titleInstructions();

    /**
     * Reads the instructions that ask the model for suggested questions about the running system.
     *
     * @return the instructions
     */
    String suggestionInstructions();
}
