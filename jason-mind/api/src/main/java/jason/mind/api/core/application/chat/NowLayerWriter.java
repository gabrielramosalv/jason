package jason.mind.api.core.application.chat;

import jason.mind.api.core.ports.in.agent.AgentStateOut;
import jason.mind.api.core.ports.in.plan.PlansOut;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Writes the "now" layer of the chat context: the state of the agent at the end of the cycle, with the origin of each entity.
 *
 * @author Gabriel Lima
 */
final class NowLayerWriter {

    /** Annotation that hides a belief from the inspector. */
    private static final String HIDDEN = "hide_in_mind_inspector";

    /** Largest number of deeds of a plan that is shown. */
    private static final int MAX_DEEDS = 25;

    private NowLayerWriter() {
    }

    /**
     * Builds the layer.
     *
     * @param state   state of the agent at the cycle
     * @param origins origin text of entities, by id
     * @param actions text about the external action an intention waits for, by intention id
     * @param plans   plans of the agent, by id
     * @param budget  maximum number of characters for items
     * @return the text of the layer and its size
     */
    static Layer write(AgentStateOut state, Map<String, String> origins, Map<String, String> actions,
                       Map<String, PlansOut.PlanOut> plans, int budget) {
        TextBudget out = new TextBudget(budget);
        out.heading("# ESTADO MENTAL (Mind State v2)");
        out.heading("Agente: **" + state.agent() + "** · ciclo: **" + state.cycle() + "** · histórico disponível: ciclos "
                + state.oldestCycle() + " a " + state.newestCycle() + (state.clamped() ? " (o ciclo pedido foi ajustado ao disponível)" : "") + ".");
        BeliefGroups groups = BeliefGroups.of(state.beliefs() == null ? List.of() : state.beliefs());
        out.heading("");
        out.heading("## Resumo");
        out.heading("- Crenças visíveis: " + groups.total() + " (" + groups.percepts().size() + " percebidas do ambiente, "
                + groups.toldCount() + " ditas por outros agentes, " + groups.notes().size() + " notas mentais próprias, "
                + groups.rules().size() + " regras próprias).");
        List<AgentStateOut.IntentionOut> intentions = state.intentions() == null ? List.of() : state.intentions();
        List<AgentStateOut.EventOut> events = state.events() == null ? List.of() : state.events();
        if (intentions.isEmpty()) {
            out.heading("- Nenhuma intenção ativa neste ciclo.");
        }
        for (AgentStateOut.IntentionOut i : intentions) {
            out.heading("- Intenção `" + i.id() + "`: " + summary(i) + ".");
        }
        out.heading("- Eventos pendentes: " + events.size() + ".");

        out.heading("");
        out.heading("## Intenções");
        for (AgentStateOut.IntentionOut i : intentions) {
            out.item(intention(i, state, origins, actions.get(i.id()), plans, events));
        }
        out.heading("");
        out.heading("## Eventos pendentes");
        if (events.isEmpty()) {
            out.heading("Nenhum evento pendente.");
        }
        for (AgentStateOut.EventOut e : events) {
            out.item("- `" + e.id() + "` `" + e.trigger() + "` (" + e.place() + ", " + e.state() + (e.atomic() ? ", atômico" : "")
                    + ")" + change(e.change()) + origin(origins.get(e.id())));
        }
        out.heading("");
        out.heading("## Crenças");
        if (groups.total() == 0) {
            out.heading("Nenhuma crença visível.");
        }
        if (!groups.percepts().isEmpty()) {
            out.heading("### Percebidas do ambiente (origem `percept`)");
            counted(out, groups.percepts(), origins);
        }
        for (Map.Entry<String, List<AgentStateOut.BeliefOut>> e : groups.told().entrySet()) {
            out.heading("### Ditas por outro agente: `" + e.getKey() + "`");
            counted(out, e.getValue(), origins);
        }
        if (!groups.notes().isEmpty()) {
            out.heading("### Notas mentais próprias (origem `self`)");
            counted(out, groups.notes(), origins);
        }
        if (!groups.rules().isEmpty()) {
            out.heading("### Regras próprias");
            counted(out, groups.rules(), origins);
        }
        return out.finish("now");
    }

    private static void counted(TextBudget out, List<AgentStateOut.BeliefOut> beliefs, Map<String, String> origins) {
        Map<String, Integer> times = new LinkedHashMap<>();
        Map<String, AgentStateOut.BeliefOut> first = new LinkedHashMap<>();
        for (AgentStateOut.BeliefOut b : beliefs) {
            times.merge(b.content(), 1, Integer::sum);
            first.putIfAbsent(b.content(), b);
        }
        for (Map.Entry<String, Integer> e : times.entrySet()) {
            AgentStateOut.BeliefOut b = first.get(e.getKey());
            out.item("- `" + e.getKey() + "`" + (e.getValue() > 1 ? " ×" + e.getValue() : "") + change(b.change())
                    + origin(origins.get(b.id())));
        }
    }

    private static String change(String change) {
        if ("new".equals(change)) {
            return " (nova neste ciclo)";
        }
        if ("removed".equals(change)) {
            return " (removida neste ciclo)";
        }
        return "";
    }

    private static String origin(String origin) {
        return origin == null ? "" : " · " + origin;
    }

    private static String summary(AgentStateOut.IntentionOut i) {
        return "estado " + i.state() + ", " + i.levels().size() + (i.levels().size() == 1 ? " nível" : " níveis") + " na pilha, "
                + (i.executedInCycle() ? "executou" : "não executou") + " um passo neste ciclo";
    }

    private static String situation(AgentStateOut.IntentionOut i, List<AgentStateOut.EventOut> events, String action) {
        StringBuilder s = new StringBuilder();
        switch (i.state()) {
            case "WAITING_EVENT" -> {
                String ref = i.waitingOn() == null ? "" : " `" + i.waitingOn().id() + "` (`" + i.waitingOn().label() + "`)";
                boolean queued = i.waitingOn() != null && events.stream().anyMatch(e -> e.id().equals(i.waitingOn().id()));
                s.append("Está dentro do evento").append(ref).append(", que ela mesma disparou; fica parada até o interpretador escolher o plano para esse evento")
                        .append(queued ? " (o evento ainda está na fila de eventos pendentes)." : " (o evento NÃO está mais na fila de eventos pendentes).");
            }
            case "WAITING_ACTION" -> s.append("Espera o retorno da ação externa").append(action == null ? "." : " " + action);
            case "PENDING" -> s.append("Está pendente: aguarda um `.wait` ou a resposta de um `.send` com `askOne`/`askAll`.");
            case "SUSPENDED" -> s.append("Está suspensa e só volta quando a condição de suspensão acabar.");
            case "SELECTED" -> s.append("Foi a intenção escolhida para executar neste ciclo.");
            default -> s.append("Está na fila de intenções, esperando ser escolhida.");
        }
        return s.toString();
    }

    private static String intention(AgentStateOut.IntentionOut i, AgentStateOut state, Map<String, String> origins, String action,
                                    Map<String, PlansOut.PlanOut> plans, List<AgentStateOut.EventOut> events) {
        List<String> l = new ArrayList<>();
        l.add("### Intenção `" + i.id() + "` — " + i.state() + (i.change() == null ? "" : "new".equals(i.change()) ? " (nasceu neste ciclo)" : " (terminou neste ciclo)"));
        if (origins.get(i.id()) != null) {
            l.add("Origem: " + origins.get(i.id()));
        }
        l.add("Situação: " + situation(i, events, action));
        l.add("Pilha de objetivos, do primeiro ao mais recente:");
        for (StackRun r : StackRun.collapse(i.levels())) {
            String n = r.from() == r.to() ? String.valueOf(r.from() + 1) : (r.from() + 1) + "–" + (r.to() + 1);
            if (r.times() > 1) {
                List<String> parts = new ArrayList<>();
                for (AgentStateOut.LevelOut b : r.block()) {
                    parts.add("[" + b.kind() + "] `" + TriggerText.shape(b.trigger()) + "`");
                }
                l.add("  " + n + ". ↻ repetido " + r.times() + " vezes: " + String.join(" → ", parts));
            } else {
                AgentStateOut.LevelOut b = r.block().get(0);
                l.add("  " + n + ". [" + b.kind() + "] `" + TriggerText.strip(b.trigger()) + "`");
            }
        }
        if (!i.levels().isEmpty()) {
            AgentStateOut.LevelOut top = i.levels().get(i.levels().size() - 1);
            if (i.levels().size() > 1) {
                l.add("Nível mais recente (" + i.levels().size() + "): `" + top.trigger() + "`");
            }
            String code = TriggerText.annotation(top.trigger(), "code");
            String error = TriggerText.annotation(top.trigger(), "error");
            if (code != null) {
                l.add("Última falha: `" + code + "`" + (error == null ? "" : ", erro `" + error + "`"));
            }
            topPlan(l, state, top, plans);
        }
        return String.join("\n", l);
    }

    private static void topPlan(List<String> l, AgentStateOut state, AgentStateOut.LevelOut top, Map<String, PlansOut.PlanOut> plans) {
        if (state.intendedMeans() == null) {
            return;
        }
        for (AgentStateOut.IntendedMeansOut im : state.intendedMeans()) {
            if (!im.id().equals(top.intendedMeansId())) {
                continue;
            }
            if (!im.bindings().isEmpty()) {
                List<String> b = new ArrayList<>();
                for (AgentStateOut.BindingOut x : im.bindings()) {
                    b.add(x.name() + "=" + x.value());
                }
                l.add("Variáveis ligadas no nível do topo: " + String.join(", ", b));
            }
            PlansOut.PlanOut plan = im.planId() == null ? null : plans.get(im.planId());
            if (plan == null) {
                return;
            }
            l.add("  Plano do topo (" + plan.id() + "): `" + plan.label() + "`");
            if (!plan.context().isEmpty()) {
                l.add("  Contexto do plano: `" + String.join(" & ", plan.context()) + "`");
            }
            int n = Math.min(plan.body().size(), MAX_DEEDS);
            for (int k = 0; k < n; k++) {
                PlansOut.DeedOut d = plan.body().get(k);
                l.add("    " + (k + 1) + ". `" + d.content() + "`" + (d.line() == null ? "" : " (linha " + d.line() + ")")
                        + (im.currentDeed() != null && im.currentDeed() == k ? "  ◀ deed atual" : ""));
            }
            if (plan.body().size() > n) {
                l.add("    … e mais " + (plan.body().size() - n) + " deeds");
            }
            return;
        }
    }

    /**
     * Beliefs of the agent grouped by origin, without the ones hidden by the inspector.
     *
     * @param percepts beliefs perceived from the environment
     * @param told     beliefs told by other agents, by sender
     * @param notes    mental notes of the agent
     * @param rules    rules of the agent
     * @param total    visible beliefs
     */
    private record BeliefGroups(List<AgentStateOut.BeliefOut> percepts, Map<String, List<AgentStateOut.BeliefOut>> told,
                                List<AgentStateOut.BeliefOut> notes, List<AgentStateOut.BeliefOut> rules, int total) {

        static BeliefGroups of(List<AgentStateOut.BeliefOut> beliefs) {
            List<AgentStateOut.BeliefOut> percepts = new ArrayList<>();
            List<AgentStateOut.BeliefOut> notes = new ArrayList<>();
            List<AgentStateOut.BeliefOut> rules = new ArrayList<>();
            Map<String, List<AgentStateOut.BeliefOut>> told = new LinkedHashMap<>();
            int total = 0;
            for (AgentStateOut.BeliefOut b : beliefs) {
                if (b.annotations().contains(HIDDEN)) {
                    continue;
                }
                total++;
                if (b.categories().contains("rule")) {
                    rules.add(b);
                } else if (b.categories().contains("environment")) {
                    percepts.add(b);
                } else if (b.categories().contains("message")) {
                    told.computeIfAbsent(senderOf(b), k -> new ArrayList<>()).add(b);
                } else {
                    notes.add(b);
                }
            }
            return new BeliefGroups(percepts, told, notes, rules, total);
        }

        int toldCount() {
            return this.told.values().stream().mapToInt(List::size).sum();
        }

        private static String senderOf(AgentStateOut.BeliefOut b) {
            for (String a : b.annotations()) {
                if (a.startsWith("source(") && a.endsWith(")")) {
                    return a.substring(7, a.length() - 1);
                }
            }
            return "desconhecido";
        }
    }
}
