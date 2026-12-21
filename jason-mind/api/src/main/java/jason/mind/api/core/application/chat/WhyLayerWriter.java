package jason.mind.api.core.application.chat;

import jason.mind.api.core.ports.in.cycle.CycleReasoningOut;
import jason.mind.api.core.ports.in.plan.PlansOut;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Writes the "why" layer of the chat context: what the agent did in the cycle and the reason for each choice.
 *
 * @author Gabriel Lima
 */
final class WhyLayerWriter {

    /** Largest number of inputs of a step that are listed. */
    private static final int MAX_INPUTS = 6;

    /** Largest number of entities listed in each group of a step. */
    private static final int MAX_ENTITIES = 6;

    /** Names of the steps as the interface shows them. */
    private static final Map<String, String> STEPS = Map.ofEntries(
            Map.entry("PERCEIVE", "Perceive environment"), Map.entry("PROCESS_MESSAGES", "Read message"),
            Map.entry("CYCLE_START_TASKS", "Start-of-cycle tasks"), Map.entry("SELECT_EVENT", "Select event"),
            Map.entry("FIND_OPTION", "Select plan"), Map.entry("ADD_INTENDED_MEANS", "Push goal"),
            Map.entry("PROCESS_ACTIONS", "Handle action result"), Map.entry("SELECT_INTENTION", "Select intention"),
            Map.entry("EXECUTE_INTENTION", "Advance goal"), Map.entry("CLEAR_INTENTION", "Clear intention"),
            Map.entry("INITIAL_LOAD", "Load program"), Map.entry("OUT_OF_CYCLE", "Outside the cycle"));

    private WhyLayerWriter() {
    }

    /**
     * Builds the layer.
     *
     * @param reasoning reasoning steps of the cycle
     * @param plans     plans of the agent, by id
     * @param budget    maximum number of characters for items
     * @return the text of the layer and its size
     */
    static Layer write(CycleReasoningOut reasoning, Map<String, PlansOut.PlanOut> plans, int budget) {
        TextBudget out = new TextBudget(budget);
        out.heading("## Por quê deste ciclo (ciclo " + reasoning.cycle() + ")");
        out.heading("Passos do raciocínio na ordem em que rodaram; passos sem entrada nem efeito foram omitidos.");
        int n = 0;
        for (CycleReasoningOut.StepOut s : reasoning.steps()) {
            boolean idle = s.inputs().isEmpty() && s.created().isEmpty() && s.changed().isEmpty() && s.removed().isEmpty()
                    && s.effects().isEmpty();
            if (idle) {
                continue;
            }
            n++;
            out.item(step(n, s, plans));
        }
        if (n == 0) {
            out.heading("Nenhum passo com efeito neste ciclo.");
        }
        return out.finish("why");
    }

    private static String step(int n, CycleReasoningOut.StepOut s, Map<String, PlansOut.PlanOut> plans) {
        List<String> l = new ArrayList<>();
        l.add(n + ". " + STEPS.getOrDefault(s.step(), s.step()) + " (" + s.phase() + ")");
        int shown = 0;
        for (CycleReasoningOut.InputOut in : s.inputs()) {
            if (shown++ == MAX_INPUTS) {
                l.add("   - … e mais " + (s.inputs().size() - MAX_INPUTS) + " opções");
                break;
            }
            l.add("   - " + input(in, plans));
        }
        group(l, "gerou", s.created());
        for (CycleReasoningOut.ChangeOut c : s.changed().stream().limit(MAX_ENTITIES).toList()) {
            l.add("   - mudou " + c.type() + " `" + c.id() + "` `" + c.label() + "`: " + c.timeline() + " = " + c.value()
                    + (c.deed() == null ? "" : " (deed " + (c.deed().index() + 1) + " `" + c.deed().content() + "`)"));
        }
        group(l, "removeu", s.removed());
        for (CycleReasoningOut.EffectOut e : s.effects().stream().limit(MAX_ENTITIES).toList()) {
            l.add("   - efeito de `" + e.by() + "`: " + switch (e.kind()) {
                case "GENERATES" -> "gera";
                case "MODIFIES" -> "modifica";
                default -> "remove";
            } + " " + e.entity().type() + " `" + e.entity().id() + "` `" + e.entity().label() + "`");
        }
        return String.join("\n", l);
    }

    private static void group(List<String> l, String verb, List<CycleReasoningOut.OccurrenceOut> list) {
        for (CycleReasoningOut.OccurrenceOut o : list.stream().limit(MAX_ENTITIES).toList()) {
            l.add("   - " + verb + " " + o.type() + " `" + o.id() + "` `" + o.label() + "`");
        }
        if (list.size() > MAX_ENTITIES) {
            l.add("   - … e mais " + (list.size() - MAX_ENTITIES) + " que " + verb);
        }
    }

    private static String input(CycleReasoningOut.InputOut in, Map<String, PlansOut.PlanOut> plans) {
        StringBuilder s = new StringBuilder(in.type()).append(" `").append(in.id()).append("` `").append(in.label()).append('`');
        if (Boolean.TRUE.equals(in.chosen())) {
            s.append(" ← ESCOLHIDO").append(in.rule() == null ? "" : " (regra " + in.rule() + ")");
        } else if (Boolean.FALSE.equals(in.chosen())) {
            s.append(" (não escolhido)");
        }
        if (in.terms() != null && !in.terms().isEmpty()) {
            PlansOut.PlanOut plan = plans.get(in.id());
            List<String> verdicts = new ArrayList<>();
            Integer failed = null;
            for (CycleReasoningOut.TermOut t : in.terms()) {
                verdicts.add((t.index() + 1) + ":" + t.verdict());
                if (failed == null && "FALSE".equals(t.verdict())) {
                    failed = t.index();
                }
            }
            s.append("; contexto ").append(String.join(" ", verdicts));
            if (failed != null) {
                String term = plan != null && failed < plan.context().size() ? " `" + plan.context().get(failed) + "`" : "";
                s.append("; falhou no termo ").append(failed + 1).append(term);
            }
        }
        return s.toString();
    }
}
