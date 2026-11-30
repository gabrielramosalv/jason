package jason.mind.api.core.domain;

import jason.mind.api.core.domain.model.program.Annotation;
import jason.mind.api.core.domain.model.program.Trigger;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class TriggerTextTest {

    @Test
    void aTriggerWithoutAnnotationsKeepsItsPlainText() {
        Trigger t = new Trigger(Trigger.Operator.ADD, Trigger.Type.BELIEF, "choice(3)", List.of());
        assertEquals("+choice(3)", t.textWithAnnotations());
    }

    @Test
    void theAnnotationsComeBetweenBracketsAsJasonWritesThem() {
        Trigger t = new Trigger(Trigger.Operator.ADD, Trigger.Type.BELIEF, "choice(3)",
                List.of(new Annotation("source", "source(clientBob)"), new Annotation("t", "t(2)")));
        assertEquals("+choice(3)[source(clientBob),t(2)]", t.textWithAnnotations());
    }

    @Test
    void thePlainTextNeverCarriesTheAnnotations() {
        Trigger t = new Trigger(Trigger.Operator.ADD, Trigger.Type.BELIEF, "choice(3)", List.of(new Annotation("source", "source(clientBob)")));
        assertEquals("+choice(3)", t.text());
    }
}
