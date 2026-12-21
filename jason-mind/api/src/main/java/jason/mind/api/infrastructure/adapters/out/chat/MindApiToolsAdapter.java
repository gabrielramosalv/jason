package jason.mind.api.infrastructure.adapters.out.chat;

import jason.mind.api.core.ports.in.chat.FindChatContextIn;
import jason.mind.api.core.ports.in.chat.FindChatContextPort;
import jason.mind.api.core.ports.in.console.ListConsoleLinesIn;
import jason.mind.api.core.ports.in.console.ListConsoleLinesPort;
import jason.mind.api.core.ports.in.cycle.FindCycleReasoningIn;
import jason.mind.api.core.ports.in.cycle.FindCycleReasoningPort;
import jason.mind.api.core.ports.in.cycle.ListCyclesIn;
import jason.mind.api.core.ports.in.cycle.ListCyclesPort;
import jason.mind.api.core.ports.in.lifecycle.FindEntityLifecycleIn;
import jason.mind.api.core.ports.in.lifecycle.FindEntityLifecyclePort;
import jason.mind.api.core.ports.in.mas.FindMasPort;
import jason.mind.api.core.ports.in.message.ListMessagesIn;
import jason.mind.api.core.ports.in.message.ListMessagesPort;
import jason.mind.api.core.ports.in.plan.FindPlansIn;
import jason.mind.api.core.ports.in.plan.FindPlansPort;
import jason.mind.api.core.ports.in.search.SearchEntitiesIn;
import jason.mind.api.core.ports.in.search.SearchEntitiesPort;
import jason.mind.api.core.ports.in.source.FindSourcesIn;
import jason.mind.api.core.ports.in.source.FindSourcesPort;
import jason.mind.api.core.ports.out.chat.ChatToolsPort;
import lombok.RequiredArgsConstructor;
import net.peelweb.json.JsonConverterManager;

import javax.json.Json;
import javax.json.JsonArray;
import javax.json.JsonException;
import javax.json.JsonNumber;
import javax.json.JsonObject;
import javax.json.JsonReader;
import javax.json.JsonString;
import javax.json.JsonValue;
import java.io.StringReader;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Adapter that answers the tools called by the language model with the read-only queries of the Mind API. The results
 * are the same JSON the routes return, except the state of an agent, which is the Markdown sent in the instructions.
 * Long results are cut.
 *
 * @author Gabriel Lima
 */
@RequiredArgsConstructor
public class MindApiToolsAdapter implements ChatToolsPort {

    /** Longest result returned to the model, in characters. */
    private static final int MAX_RESULT = 24000;

    /** Default number of messages and console lines. */
    private static final int DEFAULT_LINES = 50;

    private final FindMasPort mas;

    private final FindChatContextPort context;

    private final ListCyclesPort cycles;

    private final FindCycleReasoningPort reasoning;

    private final SearchEntitiesPort search;

    private final FindEntityLifecyclePort lifecycle;

    private final FindPlansPort plans;

    private final FindSourcesPort sources;

    private final ListMessagesPort messages;

    private final ListConsoleLinesPort console;

    @Override
    public String call(String name, String arguments) {
        try {
            JsonObject args = this.arguments(arguments);
            return this.cut(switch (name) {
                case "list_agents" -> json(this.mas.execute());
                case "get_agent_state" -> this.context.execute(new FindChatContextIn(text(args, "agent"),
                        integer(args, "cycle"), null, null)).text();
                case "list_cycles" -> json(this.cycles.execute(new ListCyclesIn(text(args, "agent"),
                        integer(args, "from"), integer(args, "to"))));
                case "get_cycle_reasoning" -> json(this.reasoning.execute(new FindCycleReasoningIn(text(args, "agent"),
                        required(integer(args, "cycle"), "cycle"))));
                case "search_history" -> json(this.search.execute(new SearchEntitiesIn(text(args, "agent"),
                        text(args, "text"), texts(args, "types"), integer(args, "from"), integer(args, "to"),
                        integer(args, "limit"))));
                case "get_entity_lifecycle" -> json(this.lifecycle.execute(new FindEntityLifecycleIn(text(args, "agent"),
                        text(args, "id"), null, null, integer(args, "limit"), text(args, "order"))));
                case "get_plans" -> json(this.plans.execute(new FindPlansIn(text(args, "agent"))));
                case "get_source" -> json(this.sources.execute(new FindSourcesIn(text(args, "agent"))));
                case "get_messages" -> json(this.messages.execute(new ListMessagesIn(agents(args), null, null, null,
                        null, null, lines(args))));
                case "get_console" -> json(this.console.execute(new ListConsoleLinesIn(agents(args), null, null, null,
                        lines(args))));
                default -> "Falha: a ferramenta " + name + " não existe.";
            });
        } catch (RuntimeException e) {
            return "Falha: " + (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage());
        }
    }

    private JsonObject arguments(String arguments) {
        if (arguments == null || arguments.isBlank()) {
            return JsonValue.EMPTY_JSON_OBJECT;
        }
        try (JsonReader reader = Json.createReader(new StringReader(arguments))) {
            return reader.readObject();
        } catch (JsonException | IllegalStateException e) {
            throw new IllegalArgumentException("the arguments are not a JSON object");
        }
    }

    private String cut(String result) {
        if (result == null) {
            return "";
        }
        return result.length() <= MAX_RESULT ? result
                : result.substring(0, MAX_RESULT) + "\n[resultado cortado em " + MAX_RESULT + " caracteres]";
    }

    private static String json(Object value) {
        return JsonConverterManager.getInstance().getConverter().toJson(value);
    }

    private static String text(JsonObject args, String field) {
        JsonValue value = args.get(field);
        return value instanceof JsonString json ? json.getString() : null;
    }

    private static Integer integer(JsonObject args, String field) {
        JsonValue value = args.get(field);
        return value instanceof JsonNumber json ? json.intValue() : null;
    }

    private static int required(Integer value, String field) {
        if (value == null) {
            throw new IllegalArgumentException(field + " is required");
        }
        return value;
    }

    private static Set<String> texts(JsonObject args, String field) {
        JsonValue value = args.get(field);
        if (!(value instanceof JsonArray array) || array.isEmpty()) {
            return null;
        }
        Set<String> out = new LinkedHashSet<>();
        for (JsonValue item : array) {
            if (item instanceof JsonString json) {
                out.add(json.getString());
            }
        }
        return out;
    }

    private static Set<String> agents(JsonObject args) {
        String agent = text(args, "agent");
        return agent == null || agent.isBlank() ? null : Set.of(agent);
    }

    private static int lines(JsonObject args) {
        Integer limit = integer(args, "limit");
        return limit == null || limit <= 0 ? DEFAULT_LINES : limit;
    }
}
