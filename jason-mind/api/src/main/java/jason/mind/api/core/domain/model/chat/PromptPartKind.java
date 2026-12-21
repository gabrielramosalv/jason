package jason.mind.api.core.domain.model.chat;

/**
 * Group of a part of the prompt, used to show how the context window is spent.
 *
 * @author Gabriel Lima
 */
public enum PromptPartKind {

    /** A file of the harness. */
    HARNESS,

    /** The mental state of an agent. */
    STATE,

    /** The previous messages of the conversation. */
    HISTORY,

    /** The question being asked. */
    QUESTION
}
