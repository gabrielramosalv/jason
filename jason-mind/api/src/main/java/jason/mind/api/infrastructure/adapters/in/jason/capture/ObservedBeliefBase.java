package jason.mind.api.infrastructure.adapters.in.jason.capture;

import jason.JasonException;
import jason.asSemantics.Agent;
import jason.asSemantics.Unifier;
import jason.asSyntax.Atom;
import jason.asSyntax.Literal;
import jason.asSyntax.PredicateIndicator;
import jason.asSyntax.Term;
import jason.bb.BeliefBase;
import jason.bb.ChainBBAdapter;
import org.w3c.dom.Document;
import org.w3c.dom.Element;

import java.util.Iterator;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.locks.Lock;

/**
 * Belief base that wraps the belief base of a captured agent and remembers which predicates were written.
 * <p>
 * Every call that can change a belief marks the predicate indicator of the belief: {@code add}, {@code remove},
 * {@code abolish} and the {@code remove} of the iterators handed out by the base. {@code clear} marks the whole base.
 * The capture compares only the marked predicates at the end of a step instead of copying the whole base. Reads are
 * delegated without marking.
 *
 * @author Gabriel Lima
 */
final class ObservedBeliefBase extends ChainBBAdapter {

    /** Predicate indicators written since the last drain. */
    private final Set<PredicateIndicator> touched = ConcurrentHashMap.newKeySet();

    /** Whether the whole base must be compared at the next drain. */
    private final AtomicBoolean everything = new AtomicBoolean(true);

    /**
     * Wraps a belief base.
     *
     * @param next belief base of the agent
     */
    ObservedBeliefBase(BeliefBase next) {
        super(next);
    }

    /**
     * Returns the wrapped belief base.
     *
     * @return the belief base of the agent before the capture started
     */
    BeliefBase next() {
        return this.nextBB;
    }

    /**
     * Asks for the comparison of the whole base at the next drain.
     */
    void markEverything() {
        this.everything.set(true);
    }

    /**
     * Returns the predicates written since the last call and forgets them.
     *
     * @return the written predicate indicators, or {@code null} when the whole base must be compared
     */
    Set<PredicateIndicator> drain() {
        if (this.everything.getAndSet(false)) {
            this.touched.clear();
            return null;
        }
        Set<PredicateIndicator> r = Set.copyOf(this.touched);
        this.touched.removeAll(r);
        return r;
    }

    private void mark(Literal l) {
        if (l != null) {
            this.touched.add(l.getPredicateIndicator());
        }
    }

    private Iterator<Literal> observed(Iterator<Literal> it) {
        if (it == null) {
            return null;
        }
        return new Iterator<>() {
            private Literal last;

            @Override
            public boolean hasNext() {
                return it.hasNext();
            }

            @Override
            public Literal next() {
                this.last = it.next();
                return this.last;
            }

            @Override
            public void remove() {
                it.remove();
                ObservedBeliefBase.this.mark(this.last);
            }
        };
    }

    @Override
    public void init(Agent ag, String[] args) {
        this.nextBB.init(ag, args);
    }

    @Override
    public void clear() {
        this.nextBB.clear();
        this.markEverything();
    }

    @Override
    public boolean add(Literal l) throws JasonException {
        boolean r = this.nextBB.add(l);
        this.mark(l);
        return r;
    }

    @Override
    public boolean add(int index, Literal l) throws JasonException {
        boolean r = this.nextBB.add(index, l);
        this.mark(l);
        return r;
    }

    @Override
    public boolean remove(Literal l) {
        boolean r = this.nextBB.remove(l);
        this.mark(l);
        return r;
    }

    @Override
    public boolean abolish(PredicateIndicator pi) {
        boolean r = this.nextBB.abolish(pi);
        this.touched.add(pi);
        return r;
    }

    @Override
    public boolean abolish(Atom namespace, PredicateIndicator pi) {
        boolean r = this.nextBB.abolish(namespace, pi);
        this.markEverything();
        return r;
    }

    @Override
    public Iterator<Literal> iterator() {
        return this.observed(this.nextBB.iterator());
    }

    @Override
    public Iterator<Literal> getCandidateBeliefs(PredicateIndicator pi) {
        return this.observed(this.nextBB.getCandidateBeliefs(pi));
    }

    @Override
    public Iterator<Literal> getCandidateBeliefs(Literal l, Unifier u) {
        return this.observed(this.nextBB.getCandidateBeliefs(l, u));
    }

    @Override
    public Iterator<Literal> getPercepts() {
        return this.observed(this.nextBB.getPercepts());
    }

    @Override
    public void setNameSpaceProp(Atom ns, Atom key, Term value) {
        this.nextBB.setNameSpaceProp(ns, key, value);
    }

    @Override
    public Term getNameSpaceProp(Atom ns, Atom key) {
        return this.nextBB.getNameSpaceProp(ns, key);
    }

    @Override
    public Set<Atom> getNameSpaceProps(Atom ns) {
        return this.nextBB.getNameSpaceProps(ns);
    }

    @Override
    public boolean hasSelectOption() {
        return this.nextBB.hasSelectOption();
    }

    @Override
    public Lock getLock() {
        return this.nextBB.getLock();
    }

    @Override
    public Element getAsDOM(Document document) {
        return this.nextBB.getAsDOM(document);
    }

    @Override
    public BeliefBase clone() {
        return this.nextBB.clone();
    }
}
