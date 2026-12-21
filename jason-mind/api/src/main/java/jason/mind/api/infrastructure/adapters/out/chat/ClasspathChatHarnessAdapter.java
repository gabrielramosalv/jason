package jason.mind.api.infrastructure.adapters.out.chat;

import jason.mind.api.core.domain.model.chat.HarnessPart;
import jason.mind.api.core.ports.out.chat.ChatHarnessPort;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Adapter that reads the harness from the resources of the Mind API. The file {@code files} lists the Markdown files
 * in the order they enter the prompt. The files are read once.
 *
 * @author Gabriel Lima
 */
public class ClasspathChatHarnessAdapter implements ChatHarnessPort {

    /** Folder of the harness in the resources. */
    private static final String FOLDER = "/jason/mind/api/chat/harness/";

    /** Files of the harness, read on the first use. */
    private volatile List<HarnessPart> parts;

    @Override
    public List<HarnessPart> parts() {
        List<HarnessPart> read = this.parts;
        if (read == null) {
            read = this.read();
            this.parts = read;
        }
        return read;
    }

    /**
     * Reads the list of files and each file of the harness.
     *
     * @return the files, in order
     */
    private List<HarnessPart> read() {
        List<HarnessPart> out = new ArrayList<>();
        for (String name : this.resource("files").lines().map(String::strip).toList()) {
            if (!name.isEmpty()) {
                out.add(new HarnessPart(name, this.resource(name)));
            }
        }
        return List.copyOf(out);
    }

    /**
     * Reads one resource of the harness folder.
     *
     * @param name name of the file
     * @return text of the file
     */
    private String resource(String name) {
        try (InputStream in = ClasspathChatHarnessAdapter.class.getResourceAsStream(FOLDER + name)) {
            if (in == null) {
                throw new IllegalStateException("Harness file not found: " + name);
            }
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not read the harness file " + name, e);
        }
    }
}
