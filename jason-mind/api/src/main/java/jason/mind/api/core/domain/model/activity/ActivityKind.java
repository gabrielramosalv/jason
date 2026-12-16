package jason.mind.api.core.domain.model.activity;

/**
 * Kind of an activity of an agent that the multi-agent system view shows.
 *
 * @author Gabriel Lima
 */
public enum ActivityKind {
    /** The agent started to perceive something in the environment. */
    PERCEPT_ADDED,
    /** The agent stopped perceiving something. */
    PERCEPT_REMOVED,
    /** The agent started to pursue a goal that opened an intention. */
    GOAL_STARTED,
    /** The plan of the goal finished without failure. */
    GOAL_ACHIEVED,
    /** The goal failed. */
    GOAL_FAILED,
    /** The goal was dropped before finishing. */
    GOAL_DROPPED,
    SUBGOAL_STARTED,
    SUBGOAL_ACHIEVED,
    /** A message arrived; the content is the id of the message. */
    MESSAGE,
    /** A belief was born. */
    BELIEF,
    /** An event was born. */
    EVENT,
    /** A plan was added. */
    PLAN,
    /** An intention was born. */
    INTENTION,
    /** An intended means was born. */
    INTENDED_MEANS,
    /** An action was born. */
    ACTION,
    /** An action finished with success. */
    ACTION_DONE,
    /** An action finished with failure. */
    ACTION_FAILED
}
