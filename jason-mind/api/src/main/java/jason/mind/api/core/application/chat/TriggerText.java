package jason.mind.api.core.application.chat;

/**
 * Helpers to read the text of a trigger, which may end with a block of annotations.
 *
 * @author Gabriel Lima
 */
final class TriggerText {

    private TriggerText() {
    }

    /**
     * Finds the first bracket outside parentheses and quotes.
     *
     * @param text trigger text
     * @return the index of the bracket, or -1
     */
    private static int topLevelBracket(String text) {
        int depth = 0;
        boolean quoted = false;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '"' && (i == 0 || text.charAt(i - 1) != '\\')) {
                quoted = !quoted;
            }
            if (quoted) {
                continue;
            }
            if (c == '(') {
                depth++;
            } else if (c == ')') {
                depth--;
            } else if (c == '[' && depth == 0) {
                return i;
            }
        }
        return -1;
    }

    /**
     * Removes the final block of annotations.
     *
     * @param trigger trigger text
     * @return the trigger without annotations
     */
    static String strip(String trigger) {
        int open = topLevelBracket(trigger);
        return open < 0 ? trigger : trigger.substring(0, open);
    }

    /**
     * Removes annotations and the numeric suffix of variables, so triggers that differ only in what is generated compare equal.
     *
     * @param trigger trigger text
     * @return the shape of the trigger
     */
    static String shape(String trigger) {
        return strip(trigger).replaceAll("_\\d+", "_");
    }

    /**
     * Reads an annotation {@code name(...)} with balanced parentheses.
     *
     * @param trigger trigger text
     * @param name    name of the annotation
     * @return the content between the parentheses, or null
     */
    static String annotation(String trigger, String name) {
        int start = trigger.indexOf(name + "(");
        if (start < 0) {
            return null;
        }
        int depth = 0;
        for (int i = start + name.length(); i < trigger.length(); i++) {
            if (trigger.charAt(i) == '(') {
                depth++;
            } else if (trigger.charAt(i) == ')' && --depth == 0) {
                return trigger.substring(start + name.length() + 1, i);
            }
        }
        return null;
    }
}
