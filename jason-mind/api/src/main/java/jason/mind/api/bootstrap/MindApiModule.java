package jason.mind.api.bootstrap;

import jason.mind.api.core.application.chatgpt.ChatGptSessionService;
import jason.mind.api.core.application.chatgpt.CancelChatGptSignInUseCase;
import jason.mind.api.core.application.chatgpt.CompleteChatGptSignInUseCase;
import jason.mind.api.core.application.chatgpt.ConnectChatGptUseCase;
import jason.mind.api.core.application.chatgpt.DeleteChatConversationUseCase;
import jason.mind.api.core.application.chatgpt.DisconnectChatGptUseCase;
import jason.mind.api.core.application.chatgpt.FindChatConversationUseCase;
import jason.mind.api.core.application.chatgpt.FindChatGptUsageUseCase;
import jason.mind.api.core.application.chatgpt.GenerateChatSuggestionsUseCase;
import jason.mind.api.core.application.chatgpt.MeteredChatGptApi;
import jason.mind.api.core.application.chatgpt.GenerateChatTitleUseCase;
import jason.mind.api.core.application.chatgpt.ListChatConversationsUseCase;
import jason.mind.api.core.application.chatgpt.FindChatGptStatusUseCase;
import jason.mind.api.core.application.chatgpt.ListChatGptModelsUseCase;
import jason.mind.api.core.application.chatgpt.StreamChatGptResponseUseCase;
import jason.mind.api.core.domain.service.chat.ChatPromptDomainService;
import jason.mind.api.core.ports.out.chat.ChatConversationPort;
import jason.mind.api.core.ports.out.chat.ChatToolsPort;
import jason.mind.api.infrastructure.adapters.out.chat.MindApiToolsAdapter;
import jason.mind.api.infrastructure.adapters.out.chat.ChatConversationMemoryAdapter;
import jason.mind.api.infrastructure.adapters.out.chat.ChatSuggestionsMemoryAdapter;
import jason.mind.api.infrastructure.adapters.out.chatgpt.ChatGptUsageFileAdapter;
import jason.mind.api.infrastructure.adapters.out.chat.ClasspathChatHarnessAdapter;
import jason.mind.api.core.ports.out.chatgpt.ChatGptApiPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptUsagePort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptAuthPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptCredentialStorePort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptPendingSignInPort;
import jason.mind.api.infrastructure.adapters.in.web.chatgpt.ChatGptCallbackController;
import jason.mind.api.infrastructure.adapters.in.web.chatgpt.ChatGptController;
import jason.mind.api.infrastructure.adapters.out.chatgpt.BrowserLauncherAdapter;
import jason.mind.api.infrastructure.adapters.out.chatgpt.OpenAiApiAdapter;
import jason.mind.api.infrastructure.adapters.out.chatgpt.OpenAiAuthAdapter;
import jason.mind.api.infrastructure.adapters.out.chatgpt.PendingSignInMemoryAdapter;
import jason.mind.api.infrastructure.adapters.out.chatgpt.ProtectedFileCredentialStoreAdapter;
import jason.mind.api.infrastructure.adapters.out.chatgpt.SecretGeneratorAdapter;
import java.util.function.IntSupplier;
import jason.mind.api.core.application.metrics.FindMetricsUseCase;
import jason.mind.api.core.application.prune.RequestPruneUseCase;
import jason.mind.api.core.application.settings.UpdateAgentSettingsUseCase;
import jason.mind.api.infrastructure.adapters.in.web.settings.AgentSettingsController;
import jason.mind.api.core.ports.in.prune.RequestPrunePort;
import jason.mind.api.core.ports.out.metrics.CaptureTimeRepositoryPort;
import jason.mind.api.core.ports.out.metrics.RuntimeMemoryPort;
import jason.mind.api.infrastructure.adapters.in.web.metrics.MetricsController;
import jason.mind.api.infrastructure.adapters.in.web.prune.AgentPruneController;
import jason.mind.api.infrastructure.adapters.in.web.prune.PruneController;
import jason.mind.api.infrastructure.adapters.out.metrics.CaptureTimeRepositoryAdapter;
import jason.mind.api.infrastructure.adapters.out.metrics.RuntimeMemoryAdapter;
import jason.mind.api.core.application.activity.ListActivityUseCase;
import jason.mind.api.core.application.agent.FindAgentStateUseCase;
import jason.mind.api.core.application.chat.FindChatContextUseCase;
import jason.mind.api.infrastructure.adapters.in.web.chat.ChatContextController;
import jason.mind.api.infrastructure.adapters.in.web.activity.ActivityController;
import jason.mind.api.core.application.capture.EndAgentUseCase;
import jason.mind.api.core.application.capture.FinishCycleUseCase;
import jason.mind.api.core.application.capture.LoadSourcesUseCase;
import jason.mind.api.core.application.capture.RecordConsoleLineUseCase;
import jason.mind.api.core.application.capture.RecordOccurrenceUseCase;
import jason.mind.api.core.application.capture.RecordPlanSelectionUseCase;
import jason.mind.api.core.application.capture.StartAgentUseCase;
import jason.mind.api.core.application.capture.StartMasUseCase;
import jason.mind.api.core.application.console.ListConsoleLinesUseCase;
import jason.mind.api.core.application.cycle.FindCycleReasoningUseCase;
import jason.mind.api.core.application.cycle.ListCyclesUseCase;
import jason.mind.api.core.application.lifecycle.FindEntityLifecycleUseCase;
import jason.mind.api.core.application.mas.FindMasUseCase;
import jason.mind.api.core.application.message.ListMessagesUseCase;
import jason.mind.api.core.application.plan.FindPlansUseCase;
import jason.mind.api.core.application.search.SearchDeedExecutionsUseCase;
import jason.mind.api.core.application.search.SearchEntitiesUseCase;
import jason.mind.api.core.application.settings.FindSettingsUseCase;
import jason.mind.api.core.application.settings.UpdateSettingsUseCase;
import jason.mind.api.core.application.source.FindSourcesUseCase;
import jason.mind.api.core.domain.service.history.EffectsDomainService;
import jason.mind.api.core.domain.service.history.HistoryRecorderDomainService;
import jason.mind.api.core.domain.service.reasoning.CandidatesDomainService;
import jason.mind.api.core.domain.service.reasoning.QueueDomainService;
import jason.mind.api.core.ports.out.clock.ClockProviderPort;
import jason.mind.api.core.ports.out.console.ConsoleRepositoryPort;
import jason.mind.api.core.ports.out.history.HistoryQueryRepositoryPort;
import jason.mind.api.core.ports.out.history.HistoryRepositoryPort;
import jason.mind.api.core.ports.out.mas.MasRepositoryPort;
import jason.mind.api.core.ports.out.sequence.EntityIdProviderPort;
import jason.mind.api.core.ports.out.sequence.SequenceProviderPort;
import jason.mind.api.core.ports.out.settings.SettingsRepositoryPort;
import jason.mind.api.core.ports.out.source.SourceRepositoryPort;
import jason.mind.api.infrastructure.adapters.in.jason.capture.CapturePorts;
import jason.mind.api.infrastructure.adapters.in.jason.capture.TimedCapturePorts;
import jason.mind.api.infrastructure.adapters.in.jason.capture.JasonCaptureRegistry;
import jason.mind.api.infrastructure.adapters.in.web.agent.AgentStateController;
import jason.mind.api.infrastructure.adapters.in.web.console.ConsoleController;
import jason.mind.api.infrastructure.adapters.in.web.cycle.CycleController;
import jason.mind.api.infrastructure.adapters.in.web.lifecycle.LifecycleController;
import jason.mind.api.infrastructure.adapters.in.web.mas.MasController;
import jason.mind.api.infrastructure.adapters.in.web.message.MessageController;
import jason.mind.api.infrastructure.adapters.in.web.plan.PlanController;
import jason.mind.api.infrastructure.adapters.in.web.search.SearchController;
import jason.mind.api.infrastructure.adapters.in.web.settings.SettingsController;
import jason.mind.api.infrastructure.adapters.in.web.source.SourceController;
import jason.mind.api.infrastructure.adapters.out.persistence.memory.console.ConsoleRepositoryAdapter;
import jason.mind.api.infrastructure.adapters.out.persistence.memory.history.HistoryMemory;
import jason.mind.api.infrastructure.adapters.out.persistence.memory.history.HistoryQueryRepositoryAdapter;
import jason.mind.api.infrastructure.adapters.out.persistence.memory.history.HistoryRepositoryAdapter;
import jason.mind.api.infrastructure.adapters.out.persistence.memory.mas.MasRepositoryAdapter;
import jason.mind.api.infrastructure.adapters.out.persistence.memory.settings.SettingsRepositoryAdapter;
import jason.mind.api.infrastructure.adapters.out.persistence.memory.source.SourceRepositoryAdapter;
import jason.mind.api.infrastructure.adapters.out.provider.memory.sequence.EntityIdProviderAdapter;
import jason.mind.api.infrastructure.adapters.out.provider.memory.sequence.SequenceProviderAdapter;
import jason.mind.api.infrastructure.adapters.out.provider.system.clock.ClockProviderAdapter;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Properties;
import java.util.function.Supplier;

/**
 * Module that wires the components of the Mind API.
 * Creates the adapters, domain services and use cases, and exposes the capture registry and the web controllers.
 *
 * @param controllers     web controllers of the Mind API
 * @param captureRegistry registry that captures the reasoning of the agents
 * @author Gabriel Lima
 */
public record MindApiModule(List<Object> controllers, JasonCaptureRegistry captureRegistry) {

    /** Version of the Mind API, read from the resource generated by the build. */
    public static final String MIND_VERSION = readMindVersion();

    /**
     * Creates the module with the given controllers and capture registry, keeping an immutable copy of the controllers.
     *
     * @param controllers     web controllers of the Mind API
     * @param captureRegistry registry that captures the reasoning of the agents
     */
    public MindApiModule {
        controllers = List.copyOf(controllers);
    }

    /**
     * Creates the module with all its components wired.
     *
     * @param jasonVersion version of Jason reported by the API
     * @param masName      supplier of the name of the running multi-agent system
     * @param serverPort   supplier of the port the server listens on, used by the ChatGPT sign-in callback
     * @return module with its adapters, use cases and controllers wired
     */
    public static MindApiModule create(String jasonVersion, Supplier<String> masName, IntSupplier serverPort) {
        HistoryMemory memory = new HistoryMemory();
        HistoryRepositoryPort history = new HistoryRepositoryAdapter(memory);
        HistoryQueryRepositoryPort historyQuery = new HistoryQueryRepositoryAdapter(memory);
        ConsoleRepositoryPort console = new ConsoleRepositoryAdapter();
        MasRepositoryPort mas = new MasRepositoryAdapter();
        SettingsRepositoryPort settings = new SettingsRepositoryAdapter();
        CaptureTimeRepositoryPort captureTime = new CaptureTimeRepositoryAdapter();
        RuntimeMemoryPort runtimeMemory = new RuntimeMemoryAdapter();
        SourceRepositoryPort sources = new SourceRepositoryAdapter();
        ClockProviderPort clock = new ClockProviderAdapter();
        SequenceProviderPort sequence = new SequenceProviderAdapter();
        EntityIdProviderPort entityIds = new EntityIdProviderAdapter();
        QueueDomainService queue = new QueueDomainService();
        RequestPrunePort prune = new RequestPruneUseCase(history, historyQuery);

        CapturePorts capture = TimedCapturePorts.wrap(new CapturePorts(new StartMasUseCase(mas), new StartAgentUseCase(history, sequence),
                new EndAgentUseCase(history, sequence), new LoadSourcesUseCase(sources),
                new RecordOccurrenceUseCase(history, sequence, entityIds, new HistoryRecorderDomainService()),
                new RecordPlanSelectionUseCase(history, sequence),
                new FinishCycleUseCase(history, clock, sequence, console, settings, captureTime),
                new RecordConsoleLineUseCase(console, clock, sequence)));
        JasonCaptureRegistry captureRegistry = new JasonCaptureRegistry(capture, masName);
        memory.onMessagePruned(captureRegistry::forgetMessage);

        ChatGptCredentialStorePort chatGptStore = new ProtectedFileCredentialStoreAdapter();
        ChatGptAuthPort chatGptAuth = new OpenAiAuthAdapter(clock);
        ChatGptUsagePort chatGptUsage = new ChatGptUsageFileAdapter();
        ChatGptApiPort chatGptApi = new MeteredChatGptApi(new OpenAiApiAdapter(), chatGptUsage, clock);
        ChatGptPendingSignInPort chatGptPending = new PendingSignInMemoryAdapter(clock);
        ChatGptSessionService chatGptSession = new ChatGptSessionService(chatGptStore, chatGptAuth, clock);
        FindChatGptStatusUseCase chatGptStatus = new FindChatGptStatusUseCase(chatGptStore, chatGptPending, clock);
        FindChatContextUseCase chatContext = new FindChatContextUseCase(new FindAgentStateUseCase(historyQuery, queue),
                new FindCycleReasoningUseCase(historyQuery, new CandidatesDomainService(), queue, new EffectsDomainService()),
                new FindEntityLifecycleUseCase(historyQuery, new EffectsDomainService()), new FindPlansUseCase(historyQuery));
        ChatConversationPort chatConversations = new ChatConversationMemoryAdapter();
        ClasspathChatHarnessAdapter harness = new ClasspathChatHarnessAdapter();
        ChatToolsPort chatTools = new MindApiToolsAdapter(new FindMasUseCase(historyQuery, mas, MIND_VERSION, jasonVersion),
                chatContext, new ListCyclesUseCase(historyQuery),
                new FindCycleReasoningUseCase(historyQuery, new CandidatesDomainService(), queue, new EffectsDomainService()),
                new SearchEntitiesUseCase(historyQuery), new FindEntityLifecycleUseCase(historyQuery, new EffectsDomainService()),
                new FindPlansUseCase(historyQuery), new FindSourcesUseCase(sources, historyQuery),
                new ListMessagesUseCase(historyQuery), new ListConsoleLinesUseCase(console, historyQuery));
        List<Object> controllers = List.of(new MasController(new FindMasUseCase(historyQuery, mas, MIND_VERSION, jasonVersion)),
                new AgentStateController(new FindAgentStateUseCase(historyQuery, queue)),
                new ChatContextController(chatContext),
                new CycleController(new ListCyclesUseCase(historyQuery),
                        new FindCycleReasoningUseCase(historyQuery, new CandidatesDomainService(), queue, new EffectsDomainService())),
                new LifecycleController(new FindEntityLifecycleUseCase(historyQuery, new EffectsDomainService())),
                new MessageController(new ListMessagesUseCase(historyQuery)),
                new ConsoleController(new ListConsoleLinesUseCase(console, historyQuery)),
                new ActivityController(new ListActivityUseCase(historyQuery, clock)),
                new SourceController(new FindSourcesUseCase(sources, historyQuery)),
                new PlanController(new FindPlansUseCase(historyQuery)),
                new SearchController(new SearchEntitiesUseCase(historyQuery),
                        new SearchDeedExecutionsUseCase(historyQuery)),
                new SettingsController(new FindSettingsUseCase(settings, historyQuery),
                        new UpdateSettingsUseCase(settings, historyQuery)),
                new MetricsController(new FindMetricsUseCase(historyQuery, captureTime, runtimeMemory)),
                new PruneController(prune), new AgentPruneController(prune),
                new AgentSettingsController(new UpdateAgentSettingsUseCase(settings, historyQuery)),
                new ChatGptController(new ConnectChatGptUseCase(chatGptStore, chatGptAuth, chatGptPending,
                        new SecretGeneratorAdapter(), new BrowserLauncherAdapter(), clock), chatGptStatus,
                        new FindChatGptUsageUseCase(chatGptUsage, clock),
                        new ListChatGptModelsUseCase(chatGptSession, chatGptApi),
                        new StreamChatGptResponseUseCase(chatGptSession, chatGptApi, chatContext,
                                harness, new ChatPromptDomainService(), chatConversations, chatTools,
                                new FindMasUseCase(historyQuery, mas, MIND_VERSION, jasonVersion),
                                new GenerateChatTitleUseCase(chatGptSession, chatGptApi, harness)),
                        new DisconnectChatGptUseCase(chatGptSession, chatGptPending, chatConversations, chatGptStatus),
                        new CancelChatGptSignInUseCase(chatGptPending, chatGptStatus),
                        new ListChatConversationsUseCase(chatConversations), new FindChatConversationUseCase(chatConversations),
                        new DeleteChatConversationUseCase(chatConversations),
                        new GenerateChatSuggestionsUseCase(chatGptSession, chatGptApi, harness, chatTools,
                                new FindMasUseCase(historyQuery, mas, MIND_VERSION, jasonVersion), new ChatSuggestionsMemoryAdapter()),
                        serverPort),
                new ChatGptCallbackController(new CompleteChatGptSignInUseCase(chatGptStore, chatGptAuth, chatGptPending, clock)));
        return new MindApiModule(controllers, captureRegistry);
    }

    /**
     * Reads the version of the Mind API from the {@code mind-api.properties} resource filled in by the build.
     *
     * @return version of the Mind API, or {@code "unknown"} when the resource is missing or was not filled in
     */
    private static String readMindVersion() {
        try (InputStream in = MindApiModule.class.getResourceAsStream("/jason/mind/api/mind-api.properties")) {
            if (in == null) {
                return "unknown";
            }
            Properties properties = new Properties();
            properties.load(in);
            String version = properties.getProperty("version");
            return version == null || version.isBlank() || version.startsWith("${") ? "unknown" : version;
        } catch (IOException e) {
            return "unknown";
        }
    }
}
