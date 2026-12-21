package jason.mind.api.core.domain.model.chat;

/**
 * One file of the harness that teaches the language model how to answer about Jason agents.
 *
 * @param label name of the file
 * @param text  Markdown of the file
 * @author Gabriel Lima
 */
public record HarnessPart(String label, String text) {

}
