package jason.mind.api.core.application.chatgpt;

import jason.mind.api.core.ports.in.chatgpt.GenerateChatTitlePort;
import jason.mind.api.core.ports.out.chat.ChatHarnessPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;

import java.util.Locale;

/**
 * Use case that asks the model for a short title of a conversation, in one call with no tools.
 *
 * @author Gabriel Lima
 */
public class GenerateChatTitleUseCase implements GenerateChatTitlePort {

    /** Longest part of the question sent to the model, in characters. */
    private static final int MAX_QUESTION = 1000;

    /** Longest title kept, in characters. */
    private static final int MAX_TITLE = 60;

    /** Runs the call to the model. */
    private final ChatGptOneShot oneShot;

    /** Files of the harness. */
    private final ChatHarnessPort harness;

    /**
     * Creates the use case.
     *
     * @param session account session that gives the access token
     * @param api     OpenAI API
     * @param harness files of the harness
     */
    public GenerateChatTitleUseCase(ChatGptSessionService session, ChatGptApiPort api, ChatHarnessPort harness) {
        this.oneShot = new ChatGptOneShot(session, api);
        this.harness = harness;
    }

    @Override
    public String execute(String model, String question) {
        String text = question.length() > MAX_QUESTION ? question.substring(0, MAX_QUESTION) : question;
        return this.clean(this.oneShot.complete(model, this.harness.titleInstructions(), text));
    }

    /**
     * Keeps the first line of the title, without quotes or a final period, within the limit.
     *
     * @param raw text the model wrote
     * @return the title, or an empty text
     */
    private String clean(String raw) {
        String line = raw.strip().lines().findFirst().orElse("").strip();
        line = line.replaceAll("^[\"'“”‘’`*#\\s]+|[\"'“”‘’`*\\s.]+$", "");
        if (line.length() > MAX_TITLE) {
            line = line.substring(0, MAX_TITLE - 1).stripTrailing() + "…";
        }
        return line.toLowerCase(Locale.ROOT).startsWith("title:") ? line.substring(6).strip() : line;
    }
}
