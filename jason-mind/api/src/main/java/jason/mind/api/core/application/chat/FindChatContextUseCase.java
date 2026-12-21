package jason.mind.api.core.application.chat;

import jason.mind.api.core.application.history.InvalidQueryException;
import jason.mind.api.core.ports.in.agent.AgentStateOut;
import jason.mind.api.core.ports.in.agent.FindAgentStateIn;
import jason.mind.api.core.ports.in.agent.FindAgentStatePort;
import jason.mind.api.core.ports.in.chat.ChatContextOut;
import jason.mind.api.core.ports.in.chat.FindChatContextIn;
import jason.mind.api.core.ports.in.chat.FindChatContextPort;
import jason.mind.api.core.ports.in.cycle.CycleReasoningOut;
import jason.mind.api.core.ports.in.cycle.FindCycleReasoningIn;
import jason.mind.api.core.ports.in.cycle.FindCycleReasoningPort;
import jason.mind.api.core.ports.in.history.EntityRefOut;
import jason.mind.api.core.ports.in.lifecycle.FindEntityLifecycleIn;
import jason.mind.api.core.ports.in.lifecycle.FindEntityLifecyclePort;
import jason.mind.api.core.ports.in.lifecycle.LifecycleOut;
import jason.mind.api.core.ports.in.plan.FindPlansIn;
import jason.mind.api.core.ports.in.plan.FindPlansPort;
import jason.mind.api.core.ports.in.plan.PlansOut;
import lombok.RequiredArgsConstructor;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Use case that builds the text context of an agent for a chat with a language model. It reads the state, the reasoning,
 * the plans and the lifecycle of entities up to the same cycle and writes them as Markdown in layers, each with its own
 * budget of characters.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class FindChatContextUseCase implements FindChatContextPort {

    /** Name of the layer with the state of the agent. */
    public static final String NOW = "now";

    /** Name of the layer with the reasoning of the cycle. */
    public static final String WHY = "why";

    /** Layers that can be requested. */
    public static final Set<String> LAYERS = Set.of(NOW, WHY);

    /** Layers built when the query names none. */
    private static final Set<String> DEFAULT_LAYERS = new LinkedHashSet<>(List.of(NOW, WHY));

    /** Default budget of the "now" layer, in characters. */
    private static final int NOW_BUDGET = 6000;

    /** Default budget of the "why" layer, in characters. */
    private static final int WHY_BUDGET = 4000;

    /** Smallest budget accepted. */
    private static final int MIN_BUDGET = 500;

    /** Most entities whose origin is looked up in a query. */
    private static final int MAX_ORIGINS = 40;

    /** Most beliefs whose origin is looked up in a query. */
    private static final int MAX_BELIEF_ORIGINS = 15;

    /** Most entries read from the lifecycle of an action. */
    private static final int ACTION_ENTRIES = 20;

    /** Longest label of a cause that is written in full. */
    private static final int MAX_LABEL = 120;

    /** Port that finds the state of an agent. */
    private final FindAgentStatePort findState;

    /** Port that finds the reasoning of a cycle. */
    private final FindCycleReasoningPort findReasoning;

    /** Port that finds the lifecycle of an entity. */
    private final FindEntityLifecyclePort findLifecycle;

    /** Port that finds the plans of an agent. */
    private final FindPlansPort findPlans;

    /**
     * Builds a one-line description of how an entity was born, from the first entry of its lifecycle.
     *
     * @param agent name of the agent
     * @param id    id of the entity
     * @return the description, or null when the entity has no recorded birth
     */
    private String originOf(String agent, String id) {
        LifecycleOut life;
        try {
            life = this.findLifecycle.execute(new FindEntityLifecycleIn(agent, id, null, null, 1, "asc"));
        } catch (RuntimeException e) {
            return null;
        }
        if (life.entries().isEmpty()) {
            return null;
        }
        LifecycleOut.EntryOut first = life.entries().get(0);
        StringBuilder s = new StringBuilder("nasceu no ciclo ").append(first.moment().cycle()).append(", passo ")
                .append(first.moment().step());
        if (first.code() != null) {
            s.append(" (").append(first.code().toLowerCase().replace('_', ' ')).append(')');
        }
        LifecycleOut.CauseOut cause = first.cause();
        if (cause != null && cause.by() != null) {
            s.append("; causa: ").append(cause.by().type()).append(" `").append(cause.by().id()).append("` `")
                    .append(shorten(cause.by().label())).append('`');
            if (cause.by().sender() != null) {
                s.append(" de `").append(cause.by().sender()).append('`');
            }
            if (cause.location() != null && cause.location().planId() != null) {
                s.append(" no plano `").append(cause.location().planId()).append('`');
                if (cause.location().line() != null) {
                    s.append(" linha ").append(cause.location().line());
                }
            }
        }
        return s.toString();
    }

    private static String shorten(String label) {
        String text = TriggerText.strip(label);
        return text.length() > MAX_LABEL ? text.substring(0, MAX_LABEL) + "…" : text;
    }

    /**
     * Summarizes an external action and the entries of its lifecycle, which carry its result and failure reason.
     *
     * @param agent  name of the agent
     * @param action action the intention waits for
     * @param cut    last sequence of the cycle, so nothing after it is told
     * @return the description of the action
     */
    private String actionOf(String agent, EntityRefOut action, long cut) {
        StringBuilder s = new StringBuilder("`").append(action.label()).append("` (`").append(action.id()).append("`)");
        try {
            LifecycleOut life = this.findLifecycle.execute(new FindEntityLifecycleIn(agent, action.id(), null, null, ACTION_ENTRIES, "asc"));
            List<String> steps = new ArrayList<>();
            for (LifecycleOut.EntryOut e : life.entries()) {
                if (e.sequence() > cut) {
                    break;
                }
                String what = e.code() != null ? e.code().toLowerCase().replace('_', ' ') : e.kind().toLowerCase();
                steps.add("ciclo " + e.moment().cycle() + ": " + what + (e.value() == null ? "" : " = " + e.value()));
            }
            if (!steps.isEmpty()) {
                s.append(". Histórico da ação: ").append(String.join("; ", steps)).append('.');
            }
        } catch (RuntimeException e) {
            s.append('.');
        }
        return s.toString();
    }

    private Map<String, String> origins(AgentStateOut state) {
        Map<String, String> r = new LinkedHashMap<>();
        List<String> ids = new ArrayList<>();
        if (state.intentions() != null) {
            state.intentions().forEach(i -> ids.add(i.id()));
        }
        if (state.events() != null) {
            state.events().forEach(e -> ids.add(e.id()));
        }
        int beliefs = 0;
        if (state.beliefs() != null) {
            for (AgentStateOut.BeliefOut b : state.beliefs()) {
                boolean notable = b.change() != null || b.categories().contains("mentalNote") || b.categories().contains("message");
                if (notable && !b.annotations().contains("hide_in_mind_inspector") && beliefs++ < MAX_BELIEF_ORIGINS) {
                    ids.add(b.id());
                }
            }
        }
        for (String id : ids.stream().limit(MAX_ORIGINS + MAX_BELIEF_ORIGINS).toList()) {
            String o = this.originOf(state.agent(), id);
            if (o != null) {
                r.put(id, o);
            }
        }
        return r;
    }

    private Map<String, String> actions(AgentStateOut state) {
        Map<String, String> r = new LinkedHashMap<>();
        if (state.intentions() != null) {
            for (AgentStateOut.IntentionOut i : state.intentions()) {
                if (i.waitingOn() != null && "action".equalsIgnoreCase(i.waitingOn().type())) {
                    r.put(i.id(), this.actionOf(state.agent(), i.waitingOn(), state.sequenceEnd()));
                }
            }
        }
        return r;
    }

    @Override
    public ChatContextOut execute(FindChatContextIn in) {
        Set<String> layers = in.layers() == null || in.layers().isEmpty() ? DEFAULT_LAYERS : in.layers();
        for (String l : layers) {
            if (!LAYERS.contains(l)) {
                throw new InvalidQueryException("unknown layer: " + l);
            }
        }
        if (in.budget() != null && in.budget() < MIN_BUDGET) {
            throw new InvalidQueryException("budget must be at least " + MIN_BUDGET);
        }
        AgentStateOut state = this.findState.execute(
                new FindAgentStateIn(in.agent(), in.cycle(), Set.of("beliefs", "intentions", "events")));
        if (state.cycle() == null) {
            return new ChatContextOut(in.agent(), null, false, null, "", List.of());
        }
        Map<String, PlansOut.PlanOut> plans = new LinkedHashMap<>();
        for (PlansOut.PlanOut p : this.findPlans.execute(new FindPlansIn(in.agent())).plans()) {
            plans.put(p.id(), p);
        }
        List<String> parts = new ArrayList<>();
        List<ChatContextOut.LayerOut> stats = new ArrayList<>();
        if (layers.contains(NOW)) {
            Layer now = NowLayerWriter.write(state, this.origins(state), this.actions(state), plans,
                    in.budget() == null ? NOW_BUDGET : in.budget());
            parts.add(now.text());
            stats.add(now.stats());
        }
        if (layers.contains(WHY)) {
            CycleReasoningOut reasoning = this.findReasoning.execute(new FindCycleReasoningIn(in.agent(), state.cycle()));
            Layer why = WhyLayerWriter.write(reasoning, plans, in.budget() == null ? WHY_BUDGET : in.budget());
            parts.add(why.text());
            stats.add(why.stats());
        }
        return new ChatContextOut(state.agent(), state.cycle(), state.clamped(), state.sequenceEnd(),
                String.join("\n", parts), stats);
    }
}
