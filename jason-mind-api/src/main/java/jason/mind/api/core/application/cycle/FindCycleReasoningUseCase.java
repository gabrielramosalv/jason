package jason.mind.api.core.application.cycle;

import jason.mind.api.core.application.history.CycleNotFoundException;
import jason.mind.api.core.application.history.CyclePrunedException;
import jason.mind.api.core.application.history.EntityIds;
import jason.mind.api.core.application.history.HistoryView;
import jason.mind.api.core.application.history.SubgoalOwners;
import jason.mind.api.core.domain.model.entities.Binding;
import jason.mind.api.core.domain.model.entities.Event;
import jason.mind.api.core.domain.model.entities.IntendedMeans;
import jason.mind.api.core.domain.model.entities.Intention;
import jason.mind.api.core.domain.model.entities.Message;
import jason.mind.api.core.domain.model.entities.Plan;
import jason.mind.api.core.domain.model.history.Agent;
import jason.mind.api.core.domain.model.history.CycleRecord;
import jason.mind.api.core.domain.model.history.OccurrenceRecord;
import jason.mind.api.core.domain.model.program.Trigger;
import jason.mind.api.core.domain.model.timeline.Entity;
import jason.mind.api.core.domain.model.timeline.Moment;
import jason.mind.api.core.domain.model.timeline.ReasoningStep;
import jason.mind.api.core.domain.model.trace.PlanSelection;
import jason.mind.api.core.domain.model.trace.TermEvaluation;
import jason.mind.api.core.domain.model.history.Effect;
import jason.mind.api.core.domain.service.history.EffectsDomainService;
import jason.mind.api.core.domain.service.reasoning.Candidate;
import jason.mind.api.core.domain.service.reasoning.CandidatesDomainService;
import jason.mind.api.core.domain.service.reasoning.QueueDomainService;
import jason.mind.api.core.domain.service.reasoning.StepCandidates;
import jason.mind.api.core.ports.in.cycle.CycleReasoningOut;
import jason.mind.api.core.ports.in.cycle.FindCycleReasoningIn;
import jason.mind.api.core.ports.in.cycle.FindCycleReasoningPort;
import jason.mind.api.core.ports.in.history.EntityRefOut;
import jason.mind.api.core.ports.out.history.HistoryQueryRepositoryPort;
import lombok.RequiredArgsConstructor;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.IdentityHashMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Use case that reconstructs the reasoning steps of a closed cycle of an agent.
 * Occurrences and plan selections are grouped by step; for each step it rebuilds the inputs,
 * the candidates and the choice made, together with the entities created, changed and removed.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class FindCycleReasoningUseCase implements FindCycleReasoningPort {

    /** Read-only access to the recorded history. */
    private final HistoryQueryRepositoryPort historyQuery;

    /** Domain service that rebuilds the candidates of each selection step. */
    private final CandidatesDomainService candidates;

    /** Domain service that orders the event and intention queues. */
    private final QueueDomainService queue;

    /** Domain service that derives what entities did to other entities, the same rule the lifecycle uses. */
    private final EffectsDomainService effects;

    /**
     * Finds the entity whose timeline was changed to a given value in a step.
     *
     * @param records  occurrences of the step
     * @param timeline name of the changed timeline
     * @param value    value the timeline was changed to
     * @return the first entity changed to the value, or {@code null} if none was
     */
    private static Entity findChangedTo(List<OccurrenceRecord> records, String timeline, Object value) {
        for (OccurrenceRecord r : records) {
            if (r.kind() == OccurrenceRecord.Kind.CHANGE && timeline.equals(r.timeline()) && value.equals(r.value())) {
                return r.entity();
            }
        }
        return null;
    }

    /**
     * Finds the event handled in a step from its occurrences, ignoring events born in the step.
     *
     * @param records occurrences of the step
     * @return the first event with an occurrence other than its start, or {@code null} if none
     */
    private static Event findEventOf(List<OccurrenceRecord> records) {
        for (OccurrenceRecord r : records) {
            if (r.entity() instanceof Event e && r.kind() != OccurrenceRecord.Kind.START) {
                return e;
            }
        }
        return null;
    }

    /**
     * Finds the plan chosen for an event by looking at the intended means started for it in the step
     * that follows the option search.
     *
     * @param entries all steps of the cycle, in order
     * @param idx     position of the option search step
     * @param event   event whose plan is wanted
     * @return the plan of the intended means caused by the event, or {@code null} if none was started
     */
    private static Plan findChosenPlan(List<Map.Entry<StepKey, List<OccurrenceRecord>>> entries, int idx, Event event) {
        if (idx + 1 >= entries.size() || entries.get(idx + 1).getKey().step() != ReasoningStep.ADD_INTENDED_MEANS) {
            return null;
        }
        for (OccurrenceRecord r : entries.get(idx + 1).getValue()) {
            if (r.kind() == OccurrenceRecord.Kind.START && r.entity() instanceof IntendedMeans im
                    && r.occurrence().cause() != null && r.occurrence().cause().by() == event) {
                return im.getPlan();
            }
        }
        return null;
    }

    /**
     * Derives what the entities of a step did to other entities in it, by the same rule as the lifecycle:
     * effects on intended means count only when the intended means is a subgoal.
     *
     * @param records   occurrences of the step
     * @param effectsOf domain service that derives the effects of an entity
     * @param owners    owner intention of each intended means
     * @return the effects of the step, in occurrence order
     */
    private static List<CycleReasoningOut.EffectOut> effectsIn(List<OccurrenceRecord> records,
                                                               EffectsDomainService effectsOf, SubgoalOwners owners) {
        Map<Entity, Boolean> causes = new IdentityHashMap<>();
        for (OccurrenceRecord r : records) {
            if (r.occurrence().cause() != null) {
                causes.put(r.occurrence().cause().by(), Boolean.TRUE);
            }
        }
        Map<Long, CycleReasoningOut.EffectOut> bySequence = new TreeMap<>();
        for (Entity by : causes.keySet()) {
            for (Effect f : effectsOf.effectsOf(by, records)) {
                if (f.entity() instanceof IntendedMeans im && !owners.isSubgoal(im)) {
                    continue;
                }
                String kind = switch (f.kind()) {
                    case START -> "GENERATES";
                    case CHANGE -> "MODIFIES";
                    case END -> "REMOVES";
                };
                bySequence.put(f.sequence(),
                        new CycleReasoningOut.EffectOut(kind, EntityIds.format(by), HistoryView.ref(f.entity()), f.sequence()));
            }
        }
        return new ArrayList<>(bySequence.values());
    }

    /**
     * Describes the entity of an occurrence together with the sequence of the occurrence.
     *
     * @param r occurrence of the entity
     * @return entity reference with the sequence
     */
    private static CycleReasoningOut.OccurrenceOut occurrenceOf(OccurrenceRecord r) {
        return new CycleReasoningOut.OccurrenceOut(r.entity().typeName(), EntityIds.format(r.entity()), r.entity().label(),
                r.sequence());
    }

    /**
     * Builds the output of a step with its inputs, candidates, choice, the entities it created,
     * changed and removed, and the effects some entities had on others. Context term evaluations are included only for the option search step.
     *
     * @param key          key of the step
     * @param searchMethod plan search method used, or {@code null} when not applicable
     * @param sc           inputs, candidates and choice of the step
     * @param records      occurrences of the step
     * @param effectsOf    domain service that derives the effects of an entity
     * @param owners       owner intention of each intended means, to tell subgoals apart
     * @return the output of the step
     */
    private static CycleReasoningOut.StepOut buildStep(StepKey key, String searchMethod, StepCandidates sc,
                                                  List<OccurrenceRecord> records, EffectsDomainService effectsOf,
                                                  SubgoalOwners owners) {
        List<CycleReasoningOut.OccurrenceOut> created = new ArrayList<>();
        List<CycleReasoningOut.ChangeOut> changed = new ArrayList<>();
        List<CycleReasoningOut.OccurrenceOut> removed = new ArrayList<>();
        for (OccurrenceRecord r : records) {
            switch (r.kind()) {
                case START, ARRIVAL -> created.add(occurrenceOf(r));
                case END -> removed.add(occurrenceOf(r));
                case CHANGE -> changed.add(
                        new CycleReasoningOut.ChangeOut(r.entity().typeName(), EntityIds.format(r.entity()),
                                r.entity().label(), r.timeline(), HistoryView.formatValue(r.value()), r.sequence(),
                                HistoryView.deedOf(r.entity(), r.timeline(), r.value())));
            }
        }
        // in a selection the inputs are the options, each with its verdict; the event of the plan search is only the subject and is left out
        List<CycleReasoningOut.InputOut> inputs = new ArrayList<>();
        if (!sc.candidates().isEmpty() || key.step() == ReasoningStep.FIND_OPTION) {
            for (Candidate c : sc.candidates()) {
                List<CycleReasoningOut.TermOut> terms = null;
                if (key.step() == ReasoningStep.FIND_OPTION) {
                    terms = new ArrayList<>();
                    if (c.evaluation() != null) {
                        for (TermEvaluation t : c.evaluation().context()) {
                            List<CycleReasoningOut.BindingOut> bs = new ArrayList<>();
                            for (Binding b : t.bindings()) {
                                bs.add(new CycleReasoningOut.BindingOut(b.name(), b.value()));
                            }
                            terms.add(new CycleReasoningOut.TermOut(t.index(), t.result().name(), bs));
                        }
                    }
                }
                Entity e = c.entity();
                inputs.add(new CycleReasoningOut.InputOut(e.typeName(), EntityIds.format(e), e.label(), c.chosen(),
                        c.rule() == null ? null : c.rule().name(), terms));
            }
        } else {
            for (Entity e : sc.inputs()) {
                EntityRefOut ref = HistoryView.ref(e);
                inputs.add(new CycleReasoningOut.InputOut(ref.type(), ref.id(), ref.label(), null, null, null));
            }
        }
        return new CycleReasoningOut.StepOut(key.step().name(), key.step().getPhase().name(), key.iteration(),
                key.ordinal(), searchMethod, inputs, created, changed, removed, effectsIn(records, effectsOf, owners));
    }

    @Override
    public CycleReasoningOut execute(FindCycleReasoningIn in) {
        Agent agent = HistoryView.agent(this.historyQuery, in.agent());
        CycleRecord newest = this.historyQuery.lastClosedCycle(in.agent()).orElse(null);
        if (newest == null || in.cycle() > newest.cycle() || in.cycle() < 0) {
            throw new CycleNotFoundException(in.agent(), in.cycle());
        }
        CycleRecord oldest = this.historyQuery.oldestCycle(in.agent()).orElse(newest);
        if (in.cycle() < oldest.cycle()) {
            throw new CyclePrunedException(in.agent(), in.cycle());
        }

        Map<StepKey, List<OccurrenceRecord>> byStep = new TreeMap<>(Comparator.comparingInt(StepKey::iteration)
                .thenComparing(StepKey::step).thenComparingInt(StepKey::ordinal));
        for (OccurrenceRecord r : this.historyQuery.occurrencesAt(in.agent(), in.cycle())) {
            Moment m = r.occurrence().moment();
            if (!m.agent().equals(in.agent())) {
                continue;
            }
            byStep.computeIfAbsent(new StepKey(m.iteration(), m.step(), m.ordinal()), k -> new ArrayList<>()).add(r);
        }
        Map<StepKey, PlanSelection> selections = new TreeMap<>(Comparator.comparingInt(StepKey::iteration)
                .thenComparing(StepKey::step).thenComparingInt(StepKey::ordinal));
        for (PlanSelection ps : this.historyQuery.planSelectionsAt(in.agent(), in.cycle())) {
            StepKey k = new StepKey(ps.moment().iteration(), ps.moment().step(), ps.moment().ordinal());
            selections.put(k, ps);
            byStep.computeIfAbsent(k, x -> new ArrayList<>());
        }

        List<Entity> entities = this.historyQuery.entitiesAt(in.agent(), in.cycle());
        List<Event> events = new ArrayList<>();
        List<Intention> intentions = new ArrayList<>();
        List<Plan> plans = new ArrayList<>();
        List<Message> messages = new ArrayList<>();
        for (Entity e : entities) {
            if (e instanceof Event ev) {
                events.add(ev);
            } else if (e instanceof Intention i) {
                intentions.add(i);
            } else if (e instanceof Plan p) {
                plans.add(p);
            } else if (e instanceof Message m) {
                messages.add(m);
            }
        }
        plans.sort(Comparator.comparingLong(Plan::getOrderKey));

        SubgoalOwners owners = SubgoalOwners.of(this.historyQuery, in.agent());
        List<CycleReasoningOut.StepOut> steps = new ArrayList<>();
        List<Map.Entry<StepKey, List<OccurrenceRecord>>> entries = new ArrayList<>(byStep.entrySet());
        sortChronologically(entries, selections, newest);
        for (int idx = 0; idx < entries.size(); idx++) {
            StepKey key = entries.get(idx).getKey();
            List<OccurrenceRecord> records = entries.get(idx).getValue();
            PlanSelection selection = selections.get(key);
            long firstSeq = records.isEmpty() ? (selection == null ? newest.sequenceEnd() : selection.sequence()) :
                            records.get(0).sequence();
            if (selection != null) {
                firstSeq = Math.min(firstSeq, selection.sequence());
            }
            long before = firstSeq - 1;

            StepCandidates sc = StepCandidates.empty();
            String searchMethod = null;
            switch (key.step()) {
                case SELECT_EVENT -> {
                    Event chosen = (Event) findChangedTo(records, "place", Event.Place.SELECTED);
                    sc = this.candidates.selectEvent(this.queue.eventQueue(events, before), chosen, agent.getConfig());
                }
                case PROCESS_MESSAGES -> {
                    Message chosen = null;
                    for (OccurrenceRecord r : records) {
                        if (r.kind() == OccurrenceRecord.Kind.END && r.entity() instanceof Message m
                                && m.getReceiver().equals(in.agent())) {
                            chosen = m;
                            break;
                        }
                    }
                    sc = this.candidates.selectMessage(this.queue.mailbox(messages, in.agent(), before), chosen,
                            agent.getConfig());
                }
                case SELECT_INTENTION -> {
                    Intention chosen = (Intention) findChangedTo(records, "place", Intention.Place.SELECTED_INTENTION);
                    sc = this.candidates.selectIntention(this.queue.intentionQueue(intentions, before), chosen,
                            agent.getConfig());
                }
                case FIND_OPTION -> {
                    Event event = selection != null ? selection.event() : findEventOf(records);
                    if (event != null) {
                        // the chosen plan comes from the selection record; without a record it is deduced from the intended means created in the next step
                        Plan chosen = selection != null ? selection.chosen() : findChosenPlan(entries, idx, event);
                        Trigger t = event.getTrigger().before(before + 1);
                        List<Plan> alive = new ArrayList<>();
                        for (Plan p : plans) {
                            if (HistoryView.aliveAt(p, before)) {
                                alive.add(p);
                            }
                        }
                        sc = this.candidates.findOption(event, t == null ? event.getBirthTrigger() : t, alive,
                                selection, chosen, agent.getConfig());
                    }
                    searchMethod = selection == null ? null : selection.searchMethod().name();
                }
                case EXECUTE_INTENTION -> {
                    List<Entity> inputs = new ArrayList<>();
                    for (Intention i : intentions) {
                        if (HistoryView.aliveAt(i, before) && i.getPlace().before(before + 1)
                                == Intention.Place.SELECTED_INTENTION) {
                            // whoever executes is the goal on top of the stack: it is the input of the step
                            IntendedMeans top = null;
                            List<IntendedMeans> stack = i.getStack();
                            for (int k = stack.size() - 1; k >= 0 && top == null; k--) {
                                if (HistoryView.aliveAt(stack.get(k), before)) {
                                    top = stack.get(k);
                                }
                            }
                            inputs.add(top != null ? top : i);
                        }
                    }
                    sc = new StepCandidates(inputs, null, List.of());
                }
                default -> {
                }
            }
            steps.add(buildStep(key, searchMethod, sc, records, this.effects, owners));
        }
        return new CycleReasoningOut(in.agent(), in.cycle(), steps);
    }

    /**
     * Orders the steps of the cycle in the order they ran.
     * <p>
     * The map keeps the keys by iteration, step and ordinal, which groups the repetitions of a step. The deliberation loop
     * repeats select event and select plan until an event gets a plan, and the iteration only counts phases, so the real order
     * is the global sequence of the first occurrence of each step. A step with no occurrence and no plan selection goes right
     * after the closest earlier step of the same iteration and ordinal.
     *
     * @param entries    steps of the cycle with their occurrences, in key order; reordered in place
     * @param selections plan selections by step
     * @param newest     newest closed cycle, whose end sequence is the fallback
     */
    private static void sortChronologically(List<Map.Entry<StepKey, List<OccurrenceRecord>>> entries,
                                            Map<StepKey, PlanSelection> selections, CycleRecord newest) {
        Map<StepKey, Double> when = new HashMap<>();
        for (Map.Entry<StepKey, List<OccurrenceRecord>> e : entries) {
            long first = Long.MAX_VALUE;
            if (!e.getValue().isEmpty()) {
                first = e.getValue().get(0).sequence();
            }
            PlanSelection ps = selections.get(e.getKey());
            if (ps != null) {
                first = Math.min(first, ps.sequence());
            }
            if (first != Long.MAX_VALUE) {
                when.put(e.getKey(), (double) first);
            }
        }
        for (Map.Entry<StepKey, List<OccurrenceRecord>> e : entries) {
            if (when.containsKey(e.getKey())) {
                continue;
            }
            double base = -1;
            for (Map.Entry<StepKey, List<OccurrenceRecord>> o : entries) {
                StepKey k = o.getKey();
                Double w = when.get(k);
                if (w != null && k.iteration() == e.getKey().iteration() && k.ordinal() == e.getKey().ordinal()
                        && k.step().ordinal() < e.getKey().step().ordinal()) {
                    base = Math.max(base, w);
                }
            }
            when.put(e.getKey(), base >= 0 ? base + 0.5 : (double) newest.sequenceEnd());
        }
        // the sort is stable: ties keep the key order
        entries.sort(Comparator.comparingDouble(e -> when.get(e.getKey())));
    }

    /**
     * Key that identifies a reasoning step inside a cycle.
     * Keys are ordered by iteration, step and ordinal.
     *
     * @param iteration iteration of the reasoning loop inside the cycle
     * @param step      reasoning step
     * @param ordinal   position of the step among repetitions of the same step in the iteration
     */
    private record StepKey(int iteration, ReasoningStep step, int ordinal) {

    }
}
