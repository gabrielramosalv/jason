package jason.mind.api.core.domain.model.chat;

import java.util.Locale;

/**
 * Language the interface is shown in, which the chat uses for the answers and for the suggested questions.
 *
 * @author Gabriel Lima
 */
public enum ChatLanguage {

    /** Brazilian Portuguese. */
    PT("pt", "Brazilian Portuguese"),

    /** English. */
    EN("en", "English");

    /** Code the interface sends. */
    private final String code;

    /** Name of the language, as written in the instruction to the model. */
    private final String englishName;

    ChatLanguage(String code, String englishName) {
        this.code = code;
        this.englishName = englishName;
    }

    /**
     * Code the interface sends.
     *
     * @return the code
     */
    public String code() {
        return this.code;
    }

    /**
     * Name of the language, in English.
     *
     * @return the name
     */
    public String englishName() {
        return this.englishName;
    }

    /**
     * Reads the code of a language.
     *
     * @param code code sent by the interface, such as {@code pt}, {@code pt-BR} or {@code en}
     * @return the language, or {@code null} when the code is empty or unknown
     */
    public static ChatLanguage of(String code) {
        if (code == null || code.isBlank()) {
            return null;
        }
        String lower = code.strip().toLowerCase(Locale.ROOT);
        for (ChatLanguage language : values()) {
            if (lower.equals(language.code) || lower.startsWith(language.code + "-")) {
                return language;
            }
        }
        return null;
    }

    /**
     * Instruction that fixes the language of the answers.
     *
     * @return the text added to the instructions of the model
     */
    public String answerInstruction() {
        return "# Language of the answers\n\nThe interface is set to " + this.englishName + ". Write the answer in "
                + this.englishName + ", unless the question is clearly written in another language: then answer in the"
                + " language of the question. Names of agents, goals, beliefs, plans and code stay as they are.";
    }
}
