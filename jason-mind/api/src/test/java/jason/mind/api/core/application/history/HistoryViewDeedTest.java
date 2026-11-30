package jason.mind.api.core.application.history;

import jason.mind.api.core.domain.model.entities.IntendedMeans;
import jason.mind.api.core.domain.model.entities.Plan;
import jason.mind.api.core.domain.model.program.Deed;
import jason.mind.api.core.domain.model.program.Trigger;
import jason.mind.api.core.domain.model.timeline.Moment;
import jason.mind.api.core.domain.model.timeline.Occurrence;
import jason.mind.api.core.domain.model.timeline.ReasoningStep;
import jason.mind.api.core.ports.in.history.DeedOut;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class HistoryViewDeedTest {

    private static IntendedMeans meansWith(Plan plan) {
        Moment m = Moment.of("bob", 1, 0, ReasoningStep.ADD_INTENDED_MEANS, 1);
        return new IntendedMeans(2, new Occurrence(m, 5, null), plan);
    }

    private static Plan planWithTwoDeeds() {
        Moment m = Moment.of("bob", 1, 0, ReasoningStep.ADD_INTENDED_MEANS, 1);
        Trigger trigger = new Trigger(Trigger.Operator.ADD, Trigger.Type.ACHIEVE, "go", List.of());
        List<Deed> body = List.of(new Deed(Deed.Type.ACTION, "walk", 10, 0), new Deed(Deed.Type.ACTION, "sit", 11, 0));
        return new Plan(1, new Occurrence(m, 5, null), "p1", 1, trigger, List.of(), body, List.of(), null);
    }

    @Test
    void theChangeOfTheCurrentDeedBecomesTheDeedOfThePlanBody() {
        IntendedMeans im = meansWith(planWithTwoDeeds());
        DeedOut deed = HistoryView.deedOf(im, "currentDeed", 1);
        assertEquals(1, deed.index());
        assertEquals("sit", deed.content());
        assertEquals(11, deed.line());
    }

    @Test
    void anotherTimelineIsNotADeedExecution() {
        assertNull(HistoryView.deedOf(meansWith(planWithTwoDeeds()), "bindings", 1));
    }

    @Test
    void anIndexOutsideTheBodyIsNotADeedExecution() {
        IntendedMeans im = meansWith(planWithTwoDeeds());
        assertNull(HistoryView.deedOf(im, "currentDeed", -1));
        assertNull(HistoryView.deedOf(im, "currentDeed", 2));
    }

    @Test
    void aMeansWithoutAPlanHasNoDeed() {
        assertNull(HistoryView.deedOf(meansWith(null), "currentDeed", 0));
    }
}
