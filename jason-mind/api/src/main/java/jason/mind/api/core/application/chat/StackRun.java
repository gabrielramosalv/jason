package jason.mind.api.core.application.chat;

import jason.mind.api.core.ports.in.agent.AgentStateOut;

import java.util.ArrayList;
import java.util.List;

/**
 * Stretch of the stack of an intention, with a block of levels that may repeat.
 *
 * @param from  first level of the stretch, zero-based
 * @param to    last level of the stretch, zero-based
 * @param block levels of the block that repeats, or the single level
 * @param times how many times the block appears in a row
 * @author Gabriel Lima
 */
record StackRun(int from, int to, List<AgentStateOut.LevelOut> block, int times) {

    /** Largest block that is searched for repetition. */
    private static final int MAX_BLOCK = 3;

    /** Smallest number of repetitions that is collapsed. */
    private static final int MIN_TIMES = 3;

    /**
     * Collapses blocks of one to three levels that repeat three times or more in a row, such as the loop of failure and retry.
     *
     * @param levels levels of the stack, from the root
     * @return the stretches that cover the stack
     */
    static List<StackRun> collapse(List<AgentStateOut.LevelOut> levels) {
        List<String> shapes = new ArrayList<>();
        for (AgentStateOut.LevelOut l : levels) {
            shapes.add(l.kind() + "|" + TriggerText.shape(l.trigger()));
        }
        List<StackRun> runs = new ArrayList<>();
        int i = 0;
        while (i < levels.size()) {
            int bestP = 0;
            int bestTimes = 0;
            for (int p = 1; p <= MAX_BLOCK && i + p <= levels.size(); p++) {
                int times = 1;
                while (i + (times + 1) * p <= levels.size()
                        && shapes.subList(i + times * p, i + (times + 1) * p).equals(shapes.subList(i, i + p))) {
                    times++;
                }
                if (times >= MIN_TIMES && times * p > bestTimes * bestP) {
                    bestP = p;
                    bestTimes = times;
                }
            }
            if (bestTimes > 0) {
                runs.add(new StackRun(i, i + bestP * bestTimes - 1, levels.subList(i, i + bestP), bestTimes));
                i += bestP * bestTimes;
            } else {
                runs.add(new StackRun(i, i, List.of(levels.get(i)), 1));
                i++;
            }
        }
        return runs;
    }
}
