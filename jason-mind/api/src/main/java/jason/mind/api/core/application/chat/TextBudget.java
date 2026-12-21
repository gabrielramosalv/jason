package jason.mind.api.core.application.chat;

import jason.mind.api.core.ports.in.chat.ChatContextOut;

/**
 * Accumulates the lines of a layer under a limit of characters. Headings always enter; items enter in order until the first
 * one that does not fit, and from then on every item is counted as omitted.
 *
 * @author Gabriel Lima
 */
final class TextBudget {

    /** Maximum number of characters accepted for items. */
    private final int limit;

    /** Text accumulated so far. */
    private final StringBuilder text = new StringBuilder();

    /** Items that entered the text. */
    private int items;

    /** Items left out. */
    private int omitted;

    /**
     * Creates an empty budget.
     *
     * @param limit maximum number of characters accepted for items
     */
    TextBudget(int limit) {
        this.limit = limit;
    }

    /**
     * Adds a line that does not count against the budget.
     *
     * @param line text of the line
     */
    void heading(String line) {
        this.text.append(line).append('\n');
    }

    /**
     * Adds an item if it fits in what is left of the budget.
     *
     * @param line text of the item, possibly with several lines
     */
    void item(String line) {
        if (this.omitted > 0 || this.text.length() + line.length() + 1 > this.limit) {
            this.omitted++;
            return;
        }
        this.text.append(line).append('\n');
        this.items++;
    }

    /**
     * Closes the layer, adding a notice when items were left out.
     *
     * @param name name of the layer
     * @return the text of the layer and its size
     */
    Layer finish(String name) {
        if (this.omitted > 0) {
            this.text.append("- … ").append(this.omitted).append(this.omitted == 1 ? " item omitido" : " itens omitidos")
                    .append(" (limite de ").append(this.limit).append(" caracteres)\n");
        }
        String result = this.text.toString();
        return new Layer(result, new ChatContextOut.LayerOut(name, this.items, this.omitted,
                result.length()));
    }
}
