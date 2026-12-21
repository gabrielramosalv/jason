package jason.mind.api.core.domain.model.chat;

/**
 * Size of one part of the prompt.
 *
 * @param label name shown to the person
 * @param kind  group of the part
 * @param chars characters of the part
 * @author Gabriel Lima
 */
public record PromptPart(String label, PromptPartKind kind, int chars) {

}
