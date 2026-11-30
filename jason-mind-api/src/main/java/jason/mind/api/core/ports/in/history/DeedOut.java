package jason.mind.api.core.ports.in.history;

/**
 * Deed of a plan body that a goal executed.
 *
 * @param index   index of the deed in the plan body
 * @param type    type of the deed (ACTION, INTERNAL_ACTION, ACHIEVE, TEST, ADD_BELIEF...)
 * @param content text of the deed
 * @param line    source line of the deed, or null
 * @param planId  identifier of the plan whose body holds the deed
 * @author Gabriel Lima
 */
public record DeedOut(int index, String type, String content, Integer line, String planId) {

}
