package jason.mind.api.core.application.lifecycle;

import jason.mind.api.core.application.history.EntityIds;
import jason.mind.api.core.application.history.EntityNotFoundException;
import jason.mind.api.core.application.history.EntityPrunedException;
import jason.mind.api.core.application.history.HistoryView;
import jason.mind.api.core.application.history.InvalidQueryException;
import jason.mind.api.core.application.history.SubgoalOwners;
import jason.mind.api.core.domain.model.entities.IntendedMeans;
import jason.mind.api.core.domain.model.entities.Intention;
import jason.mind.api.core.domain.model.entities.Message;
import jason.mind.api.core.domain.model.history.CycleRecord;
import jason.mind.api.core.domain.model.history.Effect;
import jason.mind.api.core.domain.model.history.OccurrenceRecord;
import jason.mind.api.core.domain.model.timeline.Cause;
import jason.mind.api.core.domain.model.timeline.Entity;
import jason.mind.api.core.domain.model.timeline.Moment;
import jason.mind.api.core.domain.service.history.EffectsDomainService;
import jason.mind.api.core.ports.in.lifecycle.FindEntityLifecycleIn;
import jason.mind.api.core.ports.in.lifecycle.FindEntityLifecyclePort;
import jason.mind.api.core.ports.in.lifecycle.LifecycleOut;
import jason.mind.api.core.ports.out.history.HistoryQueryRepositoryPort;
import lombok.RequiredArgsConstructor;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Use case that builds the lifecycle of an entity page by page.
 * The lifecycle merges the entity's own occurrences, the subgoals pushed on an intention and the
 * effects the entity caused on other entities, ordered by sequence and limited to closed cycles.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class FindEntityLifecycleUseCase implements FindEntityLifecyclePort {

    /** Page size used when the query gives no limit. */
    public static final int DEFAULT_LIMIT = 20;

    /** Read-only access to the recorded history. */
    private final HistoryQueryRepositoryPort historyQuery;

    /** Domain service that derives the effects caused by an entity. */
    private final EffectsDomainService effects;

    /**
     * Builds the output of a moment.
     *
     * @param m moment to describe
     * @return the moment with cycle, iteration, phase, step and ordinal
     */
    private static LifecycleOut.MomentOut toMoment(Moment m) {
        return new LifecycleOut.MomentOut(m.cycle(), m.iteration(), m.getPhase().name(), m.step().name(), m.ordinal());
    }

    /**
     * Builds the output of an entity, including the sender when it is a message.
     *
     * @param e entity to describe, possibly {@code null}
     * @return the entity output, or {@code null} when the entity is {@code null}
     */
    private static LifecycleOut.EntityOut entity(Entity e) {
        if (e == null) {
            return null;
        }
        String sender = e instanceof Message m ? m.getSender() : null;
        return new LifecycleOut.EntityOut(e.typeName(), EntityIds.format(e), e.label(), sender);
    }

    /**
     * Tells whether an entity can be seen by an agent. A message is visible to its sender once sent
     * and to its receiver once arrived; any other entity is visible once its start is in a closed cycle.
     *
     * @param e     entity being checked
     * @param agent name of the agent being queried
     * @return {@code true} if the entity is visible
     */
    private boolean visibleTo(Entity e, String agent) {
        if (e instanceof Message m) {
            if (m.getStart() != null && m.getStart().agent().equals(agent)) {
                return this.isVisible(agent, m.getStart().sequence());
            }
            return m.getArrival() != null && this.isVisible(agent, m.getArrival().sequence());
        }
        return e.getStart() != null && this.isVisible(e.getStart().agent(), e.getStart().sequence());
    }

    /**
     * Tells whether a sequence of an agent belongs to a closed cycle.
     *
     * @param agent    name of the agent that owns the sequence
     * @param sequence sequence being checked
     * @return {@code true} if the sequence is not after the last closed cycle of the agent
     */
    private boolean isVisible(String agent, long sequence) {
        return sequence <= this.historyQuery.lastClosedCycle(agent).map(CycleRecord::sequenceEnd).orElse(-1L);
    }

    /**
     * Builds the output of a cause, hiding causes whose entity was pruned.
     *
     * @param c cause to describe, possibly {@code null}
     * @return the cause with its entity and code location, or {@code null} when there is no cause or its entity was
     * pruned
     */
    private LifecycleOut.CauseOut describeCause(Cause c) {
        if (c == null) {
            return null;
        }
        Entity by = c.by();
        if (by.getId() > 0 && this.historyQuery.wasPruned(
                by.getStart() == null ? ((Message) by).getReceiver() : by.getStart().agent(), by.getId())) {
            return null;
        }
        LifecycleOut.LocationOut loc = c.location() == null ? null : new LifecycleOut.LocationOut(
                EntityIds.format(c.location().plan()), c.location().deed(), c.location().line());
        return new LifecycleOut.CauseOut(entity(by), loc);
    }

    @Override
    public LifecycleOut execute(FindEntityLifecycleIn in) {
        HistoryView.agent(this.historyQuery, in.agent());
        long id = EntityIds.parse(in.id());
        if (id < 0) {
            throw new EntityNotFoundException(in.agent(), in.id());
        }
        int limit = in.limit() == null ? DEFAULT_LIMIT : in.limit();
        if (limit < 1) {
            throw new InvalidQueryException("limit must be positive");
        }
        boolean newestFirst = in.order() != null && "desc".equalsIgnoreCase(in.order().trim());
        if (in.order() != null && !newestFirst && !"asc".equalsIgnoreCase(in.order().trim())) {
            throw new InvalidQueryException("order must be asc or desc");
        }
        Entity e = this.historyQuery.entityById(in.agent(), id).orElse(null);
        if (e == null) {
            if (this.historyQuery.wasPruned(in.agent(), id)) {
                throw new EntityPrunedException(in.agent(), in.id());
            }
            throw new EntityNotFoundException(in.agent(), in.id());
        }
        if (!this.visibleTo(e, in.agent())) {
            throw new EntityNotFoundException(in.agent(), in.id());
        }

        // the lifecycle of an entity holds only what is its own and what it caused itself: the intention does not inherit the goals' lifecycle
        List<Effect> fx = new ArrayList<>();
        for (Effect f : this.effects.effectsOf(e, this.historyQuery.causedBy(in.agent(), e))) {
            if (this.isVisible(f.moment().agent(), f.sequence())) {
                fx.add(f);
            }
        }

        List<LifecycleOut.EntryOut> entries = new ArrayList<>();
        for (OccurrenceRecord r : this.historyQuery.occurrencesOf(in.agent(), e)) {
            if (!this.isVisible(r.occurrence().agent(), r.sequence())) {
                continue;
            }
            if (r.kind() == OccurrenceRecord.Kind.START && e instanceof Message && !r.occurrence().agent().equals(
                    in.agent())) {
                continue;
            }
            String kind = r.kind() == OccurrenceRecord.Kind.ARRIVAL ? "START" : r.kind().name();
            entries.add(new LifecycleOut.EntryOut(r.sequence(), kind, LifecycleCodes.describeOwn(e, r, fx),
                    r.kind() == OccurrenceRecord.Kind.CHANGE ? r.timeline() : null,
                    r.kind() == OccurrenceRecord.Kind.CHANGE ? HistoryView.formatValue(r.value()) : null,
                    toMoment(r.occurrence().moment()), this.describeCause(r.occurrence().cause()), null, null,
                    r.kind() == OccurrenceRecord.Kind.CHANGE && r.value() instanceof Entity ve ? entity(ve) : null,
                    r.kind() == OccurrenceRecord.Kind.CHANGE ? HistoryView.deedOf(e, r.timeline(), r.value()) : null));
        }
        if (e instanceof Intention intention) {
            List<IntendedMeans> stack = intention.getStack();
            for (int k = 1; k < stack.size(); k++) {
                IntendedMeans im = stack.get(k);
                if (!this.isVisible(in.agent(), im.getStart().sequence()) || stack.get(k - 1).getEnd() != null
                        && stack.get(k - 1).getEnd().sequence() <= im.getStart().sequence()) {
                    continue;
                }
                entries.add(new LifecycleOut.EntryOut(im.getStart().sequence(), "CHANGE", "INTENTION_SUBGOAL_PUSHED",
                        "stack", EntityIds.format(im), toMoment(im.getStart().moment()),
                        this.describeCause(im.getStart().cause()), null, null, entity(im), null));
            }
        }
        SubgoalOwners owners = SubgoalOwners.of(this.historyQuery, in.agent());
        for (Effect f : fx) {
            if (f.entity() instanceof IntendedMeans im && !owners.isSubgoal(im)) {
                continue;
            }
            String kind = switch (f.kind()) {
                case START -> "GENERATES";
                case CHANGE -> "MODIFIES";
                case END -> "REMOVES";
            };
            boolean subgoal = f.entity() instanceof IntendedMeans im && owners.isSubgoal(im);
            LifecycleOut.EntityOut into = subgoal ? entity(owners.ownerOf((IntendedMeans) f.entity())) : null;
            entries.add(
                    new LifecycleOut.EntryOut(f.sequence(), kind, LifecycleCodes.describeEffect(e, f, subgoal), f.timeline(),
                            f.kind() == Effect.Kind.CHANGE ? HistoryView.formatValue(f.value()) : null,
                            toMoment(f.moment()), null, entity(f.entity()), into,
                            f.kind() == Effect.Kind.CHANGE && f.value() instanceof Entity ve ? entity(ve) : null,
                            f.kind() == Effect.Kind.CHANGE ? HistoryView.deedOf(f.entity(), f.timeline(), f.value()) : null));
        }
        entries.sort(newestFirst ? Comparator.comparingLong(LifecycleOut.EntryOut::sequence).reversed()
                : Comparator.comparingLong(LifecycleOut.EntryOut::sequence));
        long after = in.after() == null ? Long.MIN_VALUE : in.after();
        long before = in.before() == null ? Long.MAX_VALUE : in.before();
        List<LifecycleOut.EntryOut> page = new ArrayList<>();
        Long next = null;
        for (LifecycleOut.EntryOut en : entries) {
            if (newestFirst ? en.sequence() >= before : en.sequence() <= after) {
                continue;
            }
            if (page.size() == limit) {
                next = page.get(page.size() - 1).sequence();
                break;
            }
            page.add(en);
        }
        String sender = e instanceof Message m ? m.getSender() : null;
        return new LifecycleOut(EntityIds.format(e), e.typeName(), e.label(), sender, page, next);
    }
}
