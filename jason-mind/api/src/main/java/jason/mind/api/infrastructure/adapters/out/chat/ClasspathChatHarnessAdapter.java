package jason.mind.api.infrastructure.adapters.out.chat;

import jason.mind.api.core.domain.model.chat.HarnessPart;
import jason.mind.api.core.domain.model.chat.ToolCatalog;
import jason.mind.api.core.domain.model.chat.ToolDefinition;
import jason.mind.api.core.ports.out.chat.ChatHarnessPort;

import javax.json.Json;
import javax.json.JsonException;
import javax.json.JsonObject;
import javax.json.JsonReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.StringReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Adapter that reads the harness from the resources of the Mind API. The file {@code files} lists the Markdown files
 * in the order they enter the prompt, and {@code tools.json} describes the tools offered to the model. The files are
 * read once.
 *
 * @author Gabriel Lima
 */
public class ClasspathChatHarnessAdapter implements ChatHarnessPort {

    /** Folder of the harness in the resources. */
    private static final String FOLDER = "/jason/mind/api/chat/harness/";

    /** Files of the harness, read on the first use. */
    private volatile List<HarnessPart> parts;

    /** Tools of the harness, read on the first use. */
    private volatile ToolCatalog tools;

    @Override
    public ToolCatalog tools() {
        ToolCatalog read = this.tools;
        if (read == null) {
            read = this.readTools();
            this.tools = read;
        }
        return read;
    }

    /**
     * Reads the description of the tools.
     *
     * @return the tools and their namespace
     */
    private ToolCatalog readTools() {
        JsonObject json;
        try (JsonReader reader = Json.createReader(new StringReader(this.resource("tools.json")))) {
            json = reader.readObject();
        } catch (JsonException | IllegalStateException e) {
            throw new IllegalStateException("The harness file tools.json is not a JSON object", e);
        }
        List<ToolDefinition> tools = new ArrayList<>();
        for (JsonObject tool : json.getJsonArray("tools").getValuesAs(JsonObject.class)) {
            tools.add(new ToolDefinition(tool.getString("name"), tool.getString("description"),
                    tool.getJsonObject("parameters").toString()));
        }
        return new ToolCatalog(json.getString("namespace"), json.getString("description"), tools);
    }

    @Override
    public String titleInstructions() {
        return this.resource("title.md").strip();
    }

    @Override
    public String suggestionInstructions() {
        return this.resource("suggestions.md").strip();
    }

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
