package jason.mind.api.core.ports.in.cycle;

import jason.mind.api.core.ports.in.history.DeedOut;
import jason.mind.api.core.ports.in.history.EntityRefOut;

import java.util.List;

/**
 * Output with the reasoning of an agent in a cycle, step by step.
 *
 * @param agent name of the agent
 * @param cycle number of the cycle
 * @param steps reasoning steps of the cycle
 * @author Gabriel Lima
 */
public record CycleReasoningOut(String agent, int cycle, List<StepOut> steps) {

    /**
     * Reasoning step.
     *
     * @param step         name of the step
     * @param phase        name of the phase
     * @param iteration    iteration inside the cycle
     * @param ordinal      position inside the step
     * @param searchMethod plan search method, or null
     * @param inputs       entities the step works on; in a selection step they are the options, each with the verdict
     * @param created      entities created in the step, each with the sequence of its occurrence
     * @param changed      changes made in the step
     * @param removed      entities removed in the step, each with the sequence of its occurrence
     * @param effects      what entities of the step did to other entities in it: generated, modified or removed them
     */
    public record StepOut(String step, String phase, int iteration, int ordinal, String searchMethod,
                          List<InputOut> inputs,
                          List<OccurrenceOut> created, List<ChangeOut> changed, List<OccurrenceOut> removed,
                          List<EffectOut> effects) {

    }

    /**
     * Entity that was created or removed in a step, with the occurrence that did it.
     *
     * @param type     type of the entity
     * @param id       identifier of the entity
     * @param label    label of the entity
     * @param sequence sequence of the occurrence, the total order of the facts inside the agent
     */
    public record OccurrenceOut(String type, String id, String label, long sequence) {

    }

    /**
     * Input of a step: an entity the step works on. In a selection step (message, event, plan or intention) the inputs are
     * the options and each one tells whether it was chosen; in the other steps the inputs are only the entities they act on.
     *
     * @param type   type of the entity
     * @param id     identifier of the entity
     * @param label  label of the entity
     * @param chosen whether the option was chosen, or null when the step does not choose
     * @param rule   rule that explains the outcome of the option, or null
     * @param terms  context term evaluations of a plan in the plan selection, or null
     */
    public record InputOut(String type, String id, String label, Boolean chosen, String rule, List<TermOut> terms) {

    }

    /**
     * Evaluation of a context term.
     *
     * @param index    position of the term
     * @param verdict  verdict of the term
     * @param bindings bindings produced
     */
    public record TermOut(int index, String verdict, List<BindingOut> bindings) {

    }

    /**
     * Variable binding.
     *
     * @param name  name of the variable
     * @param value bound value
     */
    public record BindingOut(String name, String value) {

    }

    /**
     * Change of an entity timeline.
     *
     * @param type     type of the entity
     * @param id       identifier of the entity
     * @param label    label of the entity
     * @param timeline name of the timeline
     * @param value    new value
     * @param sequence sequence of the occurrence, the total order of the facts inside the agent
     * @param deed     the deed a goal executed when the change is of its current deed, or null
     */
    public record ChangeOut(String type, String id, String label, String timeline, String value, long sequence,
                            DeedOut deed) {

    }

    /**
     * Effect of an entity on another one in a step.
     *
     * @param kind   kind of the effect: GENERATES, MODIFIES or REMOVES
     * @param by     identifier of the entity that caused it
     * @param entity entity that was generated, modified or removed
     * @param sequence sequence of the occurrence of the effect
     */
    public record EffectOut(String kind, String by, EntityRefOut entity, long sequence) {

    }
}
