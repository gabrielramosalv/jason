package jason.mind.api.core.application.activity;

import jason.mind.api.core.application.history.EntityIds;
import jason.mind.api.core.domain.model.activity.ActivityKind;
import jason.mind.api.core.domain.model.entities.Action;
import jason.mind.api.core.domain.model.entities.ActionResult;
import jason.mind.api.core.domain.model.entities.Belief;
import jason.mind.api.core.domain.model.entities.Event;
import jason.mind.api.core.domain.model.entities.IntendedMeans;
import jason.mind.api.core.domain.model.entities.Intention;
import jason.mind.api.core.domain.model.entities.Message;
import jason.mind.api.core.domain.model.history.Agent;
import jason.mind.api.core.domain.model.history.CycleRecord;
import jason.mind.api.core.domain.model.program.Source;
import jason.mind.api.core.domain.model.program.Trigger;
import jason.mind.api.core.domain.model.timeline.Entity;
import jason.mind.api.core.domain.model.timeline.Occurrence;
import jason.mind.api.core.domain.model.timeline.TimelineEntry;
import jason.mind.api.core.ports.in.activity.ActivityOut;
import jason.mind.api.core.ports.in.activity.ListActivityPort;
import jason.mind.api.core.ports.out.clock.ClockProviderPort;
import jason.mind.api.core.ports.out.history.HistoryQueryRepositoryPort;
import lombok.RequiredArgsConstructor;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Use case that lists what the agents did, in the order of the global sequence, built only from the records of the
 * entities that the history already keeps: percepts and notes (beliefs), events, actions and their results, messages,
 * the main goals (the intentions started by a goal) and their subgoals (the other goals in the stack of the intention).
 * A goal and its subgoals carry the id of the intention, which links them.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class ListActivityUseCase implements ListActivityPort {

    /** Largest page a client may ask for. */
    private static final int MAX_LIMIT = 20_000;

    /** Types of entity that make an activity. */
    private static final Set<String> TYPES = Set.of("belief", "event", "action", "intention");

    /** Namespace of the KQML message handling of Jason, internal and left out of the activities. */
    private static final String INTERNAL_NAMESPACE = "kqml::";

    /** History of the agents. */
    private final HistoryQueryRepositoryPort historyQuery;

    /** Clock used for what happened in a cycle that has not ended. */
    private final ClockProviderPort clock;

    @Override
    public ActivityOut execute(Long after, Long before, Integer limit) {
        int size = limit == null ? MAX_LIMIT : Math.max(1, Math.min(MAX_LIMIT, limit));
        long floor = after == null ? Long.MIN_VALUE : after;
        long ceiling = before == null ? Long.MAX_VALUE : before;
        Times times = new Times(this.clock.nowMilliseconds());
        List<ActivityOut.Item> found = new ArrayList<>();
        for (Agent agent : this.historyQuery.agents()) {
            for (Entity entity : this.historyQuery.entitiesChangedAfter(agent.getName(), TYPES, floor)) {
                // the activities of an entity are never older than its start
                if (entity.getStart() == null || entity.getStart().sequence() < ceiling) {
                    this.collect(entity, floor, times, found);
                }
            }
        }
        for (Message message : this.historyQuery.messages()) {
            Occurrence arrival = message.getArrival();
            if (arrival != null && arrival.sequence() > floor) {
                found.add(this.item(arrival, ActivityKind.MESSAGE, EntityIds.format(message), null, times));
            }
        }
        if (before != null) {
            found.removeIf(item -> item.sequence() >= ceiling);
        }
        found.sort(Comparator.comparingLong(ActivityOut.Item::sequence));
        if (found.size() <= size) {
            return new ActivityOut(List.copyOf(found));
        }
        return new ActivityOut(List.copyOf(after == null ? found.subList(found.size() - size, found.size())
                : found.subList(0, size)));
    }

    private void collect(Entity entity, long floor, Times times, List<ActivityOut.Item> out) {
        switch (entity) {
            case Belief b -> this.belief(b, floor, times, out);
            case Event e -> this.event(e, floor, times, out);
            case Action a -> this.action(a, floor, times, out);
            case Intention i -> this.goal(i, floor, times, out);
            default -> {
            }
        }
    }

    private void belief(Belief belief, long floor, Times times, List<ActivityOut.Item> out) {
        Occurrence start = belief.getStart();
        if (belief.isRule() || start == null || start.sequence() <= floor
                || belief.getContent().contains(INTERNAL_NAMESPACE)) {
            return;
        }
        List<Source> sources = belief.getSources();
        boolean percept = sources.stream().anyMatch(s -> s.category() == Source.Category.PERCEPT);
        boolean told = !percept && sources.stream().anyMatch(s -> s.category() == Source.Category.AGENT);
        if (told) {
            return;
        }
        out.add(this.item(start, percept ? ActivityKind.PERCEPT_ADDED : ActivityKind.BELIEF, belief.getContent(),
                EntityIds.format(belief), times));
    }

    private void event(Event event, long floor, Times times, List<ActivityOut.Item> out) {
        Occurrence start = event.getStart();
        if (start == null || start.sequence() <= floor) {
            return;
        }
        String trigger = event.getBirthTrigger().text();
        if (!trigger.contains(INTERNAL_NAMESPACE)) {
            out.add(this.item(start, ActivityKind.EVENT, trigger, EntityIds.format(event), times));
        }
    }

    private void action(Action action, long floor, Times times, List<ActivityOut.Item> out) {
        Occurrence start = action.getStart();
        if (start == null) {
            return;
        }
        String id = EntityIds.format(action);
        if (start.sequence() > floor) {
            out.add(this.item(start, ActivityKind.ACTION, action.getAction(), id, times));
        }
        for (TimelineEntry<ActionResult> result : action.getResult().entries()) {
            if (result.occurrence().sequence() > floor && result.value() != null) {
                ActivityKind kind = result.value().result() == Action.Result.SUCCESS ? ActivityKind.ACTION_DONE
                        : ActivityKind.ACTION_FAILED;
                out.add(this.item(result.occurrence(), kind, action.getAction(), id, times));
            }
        }
    }

    private void goal(Intention intention, long floor, Times times, List<ActivityOut.Item> out) {
        Occurrence start = intention.getStart();
        List<IntendedMeans> stack = new ArrayList<>(intention.getStack());
        if (start == null || stack.isEmpty()) {
            return;
        }
        stack.sort(Comparator.comparingLong(im -> im.getStart().sequence()));
        Trigger goal = this.triggerOf(stack.get(0));
        if (!isAchieveGoal(goal)) {
            return;
        }
        String id = EntityIds.format(intention);
        if (start.sequence() > floor) {
            out.add(this.item(start, ActivityKind.GOAL_STARTED, goal.literal(), id, times));
        }
        for (IntendedMeans means : stack.subList(1, stack.size())) {
            this.subgoal(means, id, floor, times, out);
        }
        Occurrence end = intention.getEnd();
        if (end != null && end.sequence() > floor) {
            boolean failed = stack.stream().map(this::triggerOf)
                    .anyMatch(t -> t != null && t.operator() == Trigger.Operator.DELETE);
            out.add(this.item(end, failed ? ActivityKind.GOAL_FAILED : ActivityKind.GOAL_ACHIEVED, goal.literal(),
                    id, times));
        }
    }

    private void subgoal(IntendedMeans means, String intentionId, long floor, Times times,
                         List<ActivityOut.Item> out) {
        Trigger subgoal = this.triggerOf(means);
        if (!isAchieveGoal(subgoal)) {
            return;
        }
        Occurrence start = means.getStart();
        if (start.sequence() > floor) {
            out.add(this.item(start, ActivityKind.SUBGOAL_STARTED, subgoal.literal(), intentionId, times));
        }
        Occurrence end = means.getEnd();
        if (end != null && end.sequence() > floor) {
            out.add(this.item(end, ActivityKind.SUBGOAL_ACHIEVED, subgoal.literal(), intentionId, times));
        }
    }

    private static boolean isAchieveGoal(Trigger trigger) {
        return trigger != null && trigger.operator() == Trigger.Operator.ADD && trigger.type() == Trigger.Type.ACHIEVE;
    }

    private Trigger triggerOf(IntendedMeans intendedMeans) {
        Occurrence start = intendedMeans.getStart();
        if (start == null || start.cause() == null || !(start.cause().by() instanceof Event event)) {
            return null;
        }
        return event.getTrigger().before(start.sequence() + 1);
    }

    private ActivityOut.Item item(Occurrence occurrence, ActivityKind kind, String content, String entityId,
                                  Times times) {
        return new ActivityOut.Item(occurrence.sequence(), times.of(occurrence.agent(), occurrence.cycle()),
                occurrence.agent(), occurrence.cycle(), kind.name().toLowerCase(Locale.ROOT), content, entityId);
    }

    /** Wall-clock time of a cycle, read from the history once per request. */
    private final class Times {

        private final long now;

        private final Map<String, Long> cache = new HashMap<>();

        private Times(long now) {
            this.now = now;
        }

        private long of(String agent, int cycle) {
            return this.cache.computeIfAbsent(agent + "#" + cycle, key -> {
                CycleRecord record = ListActivityUseCase.this.historyQuery.cycle(agent, cycle).orElse(null);
                if (record != null) {
                    return record.timeEndMilliseconds();
                }
                CycleRecord oldest = ListActivityUseCase.this.historyQuery.oldestCycle(agent).orElse(null);
                return oldest != null && cycle < oldest.cycle() ? oldest.timeEndMilliseconds() : this.now;
            });
        }
    }
}
