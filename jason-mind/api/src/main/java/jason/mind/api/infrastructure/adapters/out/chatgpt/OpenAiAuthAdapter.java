package jason.mind.api.infrastructure.adapters.out.chatgpt;

import jason.mind.api.core.ports.out.chatgpt.ChatGptAuthException;
import jason.mind.api.core.ports.out.chatgpt.ChatGptAuthPort;
import jason.mind.api.core.ports.out.chatgpt.ChatGptIdentity;
import jason.mind.api.core.ports.out.chatgpt.ChatGptTokens;
import jason.mind.api.core.ports.out.clock.ClockProviderPort;

import javax.json.Json;
import javax.json.JsonArray;
import javax.json.JsonException;
import javax.json.JsonObject;
import javax.json.JsonReader;
import javax.json.JsonString;
import javax.json.JsonValue;
import java.io.IOException;
import java.io.StringReader;
import java.math.BigInteger;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.util.Arrays;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * OpenAI authorization server over HTTP, as the Sign in with ChatGPT guide for open-source apps describes it: the
 * authorize page, the form-encoded token endpoint, the revocation endpoint and the signing keys of the discovery
 * document.
 *
 * @author Gabriel Lima
 */
public class OpenAiAuthAdapter implements ChatGptAuthPort {

    public static final String ISSUER = "https://auth.openai.com";

    public static final String RESOURCE = "https://api.openai.com/v1";

    static final String SCOPES = "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";

    static final String AGENT_NAME = "Jason Mind Inspector";

    private static final Set<String> TERMINAL_GRANT_ERRORS = Set.of("invalid_grant", "invalid_refresh_token",
            "token_expired", "refresh_token_expired", "refresh_token_invalidated", "refresh_token_reused");

    private static final long CLOCK_SKEW_SECONDS = 60L;

    private static final long KEYS_MAX_AGE_MILLIS = 60 * 60_000L;

    private final HttpClient http;

    private final String base;

    private final ClockProviderPort clock;

    private final Object discoveryLock = new Object();

    private JsonObject discovery;

    private Map<String, PublicKey> keys = Map.of();

    private long keysLoadedAt;

    /**
     * Creates the adapter against the OpenAI authorization server.
     *
     * @param clock wall clock used for the expiry checks
     */
    public OpenAiAuthAdapter(ClockProviderPort clock) {
        this(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).followRedirects(HttpClient.Redirect.NEVER).build(),
                ISSUER, clock);
    }

    OpenAiAuthAdapter(HttpClient http, String base, ClockProviderPort clock) {
        this.http = http;
        this.base = base;
        this.clock = clock;
    }

    @Override
    public String authorizationUrl(AuthorizationRequest request) {
        Map<String, String> query = new LinkedHashMap<>();
        query.put("response_type", "code");
        query.put("client_id", request.clientId());
        query.put("redirect_uri", request.redirectUri());
        query.put("scope", SCOPES);
        query.put("resource", RESOURCE);
        query.put("state", request.state());
        query.put("nonce", request.nonce());
        query.put("code_challenge", request.challenge());
        query.put("code_challenge_method", "S256");
        query.put("ext_agent_host_id", request.hostId());
        if (request.firstSignIn()) {
            query.put("agent_name_hint", AGENT_NAME);
        }
        if (request.idTokenHint() != null) {
            query.put("id_token_hint", request.idTokenHint());
        }
        if (request.loginHint() != null) {
            query.put("login_hint", request.loginHint());
        }
        return this.base + "/api/accounts/authorize?" + form(query);
    }

    @Override
    public ChatGptTokens exchangeCode(String clientId, String code, String redirectUri, String verifier) {
        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("grant_type", "authorization_code");
        fields.put("client_id", clientId);
        fields.put("code", code);
        fields.put("code_verifier", verifier);
        fields.put("redirect_uri", redirectUri);
        fields.put("resource", RESOURCE);
        return this.tokens(fields);
    }

    @Override
    public ChatGptTokens refresh(String clientId, String refreshToken) {
        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("grant_type", "refresh_token");
        fields.put("client_id", clientId);
        fields.put("refresh_token", refreshToken);
        fields.put("resource", RESOURCE);
        return this.tokens(fields);
    }

    @Override
    public ChatGptIdentity validateIdToken(String idToken, String clientId, String nonce) {
        String[] parts = idToken == null ? new String[0] : idToken.split("\\.", -1);
        if (parts.length != 3) {
            throw invalid("malformed ID token");
        }
        JsonObject header = json(decode(parts[0]));
        JsonObject claims = json(decode(parts[1]));
        if (!"RS256".equals(header.getString("alg", ""))) {
            throw invalid("unexpected ID token algorithm");
        }
        PublicKey key = this.key(header.getString("kid", ""));
        if (!verify(key, (parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII), decode(parts[2]))) {
            throw invalid("ID token signature does not match");
        }
        if (!ISSUER.equals(claims.getString("iss", ""))) {
            throw invalid("unexpected ID token issuer");
        }
        if (!audience(claims).contains(clientId)) {
            throw invalid("ID token audience is not this client");
        }
        long now = this.clock.nowMilliseconds() / 1000L;
        if (!claims.containsKey("exp") || claims.getJsonNumber("exp").longValue() + CLOCK_SKEW_SECONDS < now) {
            throw invalid("ID token expired");
        }
        if (nonce != null && !nonce.equals(claims.getString("nonce", null))) {
            throw invalid("ID token nonce does not match");
        }
        String subject = claims.getString("sub", "");
        if (subject.isBlank()) {
            throw invalid("ID token has no subject");
        }
        return new ChatGptIdentity(subject, claims.getString("email", null));
    }

    @Override
    public boolean revoke(String clientId, String refreshToken) {
        String endpoint = this.discovery().getString("revocation_endpoint", null);
        if (endpoint == null) {
            return false;
        }
        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("token", refreshToken);
        fields.put("token_type_hint", "refresh_token");
        fields.put("client_id", clientId);
        HttpResponse<String> response = this.send(formPost(endpoint, fields));
        return response.statusCode() == 200;
    }

    private ChatGptTokens tokens(Map<String, String> fields) {
        HttpResponse<String> response = this.send(formPost(this.base + "/api/accounts/oauth/token", fields));
        JsonObject body = safeJson(response.body());
        if (response.statusCode() != 200) {
            String code = body.getString("error", "http_" + response.statusCode());
            throw new ChatGptAuthException("token endpoint refused: " + code, code, TERMINAL_GRANT_ERRORS.contains(code));
        }
        String access = body.getString("access_token", null);
        if (access == null || !body.containsKey("expires_in")) {
            throw new ChatGptAuthException("token endpoint answered without an access token", "invalid_response", false);
        }
        String scope = body.getString("scope", "");
        List<String> scopes = scope.isBlank() ? List.of() : Arrays.stream(scope.trim().split("\\s+")).toList();
        return new ChatGptTokens(body.getString("id_token", null), access, body.getString("refresh_token", null),
                scopes, body.getJsonNumber("expires_in").longValue());
    }

    private JsonObject discovery() {
        synchronized (this.discoveryLock) {
            if (this.discovery == null) {
                HttpResponse<String> response = this.send(HttpRequest.newBuilder(
                        URI.create(this.base + "/.well-known/openid-configuration")).timeout(Duration.ofSeconds(15)).GET().build());
                if (response.statusCode() != 200) {
                    throw new ChatGptAuthException("discovery document unavailable", "discovery_unavailable", false);
                }
                this.discovery = safeJson(response.body());
            }
            return this.discovery;
        }
    }

    private PublicKey key(String kid) {
        synchronized (this.discoveryLock) {
            long now = this.clock.nowMilliseconds();
            if (!this.keys.containsKey(kid) || now - this.keysLoadedAt > KEYS_MAX_AGE_MILLIS) {
                String uri = this.discovery().getString("jwks_uri", null);
                if (uri == null) {
                    throw invalid("discovery document has no jwks_uri");
                }
                HttpResponse<String> response = this.send(HttpRequest.newBuilder(URI.create(uri))
                        .timeout(Duration.ofSeconds(15)).GET().build());
                if (response.statusCode() != 200) {
                    throw invalid("signing keys unavailable");
                }
                this.keys = rsaKeys(safeJson(response.body()));
                this.keysLoadedAt = now;
            }
            PublicKey key = this.keys.get(kid);
            if (key == null) {
                throw invalid("unknown ID token signing key");
            }
            return key;
        }
    }

    static Map<String, PublicKey> rsaKeys(JsonObject jwks) {
        Map<String, PublicKey> keys = new LinkedHashMap<>();
        JsonArray list = jwks.containsKey("keys") ? jwks.getJsonArray("keys") : JsonValue.EMPTY_JSON_ARRAY;
        for (JsonValue value : list) {
            if (value instanceof JsonObject jwk && "RSA".equals(jwk.getString("kty", "")) && jwk.containsKey("n")
                    && jwk.containsKey("e")) {
                try {
                    RSAPublicKeySpec spec = new RSAPublicKeySpec(new BigInteger(1, decode(jwk.getString("n"))),
                            new BigInteger(1, decode(jwk.getString("e"))));
                    keys.put(jwk.getString("kid", ""), KeyFactory.getInstance("RSA").generatePublic(spec));
                } catch (GeneralSecurityException | IllegalArgumentException e) {
                    continue;
                }
            }
        }
        return keys;
    }

    private static boolean verify(PublicKey key, byte[] content, byte[] signature) {
        try {
            Signature verifier = Signature.getInstance("SHA256withRSA");
            verifier.initVerify(key);
            verifier.update(content);
            return verifier.verify(signature);
        } catch (GeneralSecurityException e) {
            return false;
        }
    }

    private static Set<String> audience(JsonObject claims) {
        JsonValue aud = claims.get("aud");
        if (aud instanceof JsonString single) {
            return Set.of(single.getString());
        }
        if (aud instanceof JsonArray many) {
            return many.stream().filter(JsonString.class::isInstance).map(v -> ((JsonString) v).getString())
                    .collect(Collectors.toSet());
        }
        return Set.of();
    }

    private HttpResponse<String> send(HttpRequest request) {
        try {
            return this.http.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new ChatGptAuthException("authorization server unreachable: " + e.getClass().getSimpleName(),
                    "network_error", false);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ChatGptAuthException("interrupted", "interrupted", false);
        }
    }

    private static HttpRequest formPost(String uri, Map<String, String> fields) {
        return HttpRequest.newBuilder(URI.create(uri)).timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/x-www-form-urlencoded").header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(form(fields))).build();
    }

    static String form(Map<String, String> fields) {
        return fields.entrySet().stream()
                .map(e -> URLEncoder.encode(e.getKey(), StandardCharsets.UTF_8) + "="
                        + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8))
                .collect(Collectors.joining("&"));
    }

    private static byte[] decode(String part) {
        try {
            return Base64.getUrlDecoder().decode(part);
        } catch (IllegalArgumentException e) {
            throw invalid("malformed ID token");
        }
    }

    private static JsonObject json(byte[] content) {
        try (JsonReader reader = Json.createReader(new StringReader(new String(content, StandardCharsets.UTF_8)))) {
            return reader.readObject();
        } catch (JsonException | IllegalStateException e) {
            throw invalid("malformed ID token");
        }
    }

    private static JsonObject safeJson(String body) {
        try (JsonReader reader = Json.createReader(new StringReader(body == null ? "" : body))) {
            return reader.readObject();
        } catch (JsonException | IllegalStateException e) {
            return JsonValue.EMPTY_JSON_OBJECT;
        }
    }

    private static ChatGptAuthException invalid(String message) {
        return new ChatGptAuthException(message, "invalid_id_token", false);
    }
}
