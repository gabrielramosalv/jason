package jason.mind.api.core.ports.in.chat;

import java.util.List;

/**
 * Text context of an agent at a cycle, ready to be sent to a language model.
 *
 * @param agent       name of the agent
 * @param cycle       cycle described, after clamping to the retained window
 * @param clamped     whether the requested cycle was moved into the retained window
 * @param sequenceEnd last sequence of the cycle, the cut up to which every part was read
 * @param text        Markdown of the layers, in Portuguese
 * @param layers      size of each layer
 * @author Gabriel Lima
 */
public record ChatContextOut(String agent, Integer cycle, boolean clamped, Long sequenceEnd, String text,
                             List<LayerOut> layers) {

    /**
     * Size of one layer of the text.
     *
     * @param name    name of the layer
     * @param items   items that fit in the budget
     * @param omitted items left out because of the budget
     * @param chars   characters of the layer
     */
    public record LayerOut(String name, int items, int omitted, int chars) {

    }
}
