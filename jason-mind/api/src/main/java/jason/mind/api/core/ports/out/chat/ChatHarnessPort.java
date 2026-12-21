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
}
