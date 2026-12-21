package jason.mind.api.core.ports.out.chatgpt;

import jason.mind.api.core.ports.in.chatgpt.ChatGptModelOut;
import jason.mind.api.core.ports.in.chatgpt.ChatGptStream;

import java.util.List;

/**
 * Output port of the OpenAI API used with the ChatGPT plan.
 *
 * @author Gabriel Lima
 */
public interface ChatGptApiPort {

    /**
     * Lists the models the account can use.
     *
     * @param accessToken access token of the account
     * @return the models meant to be listed
     * @throws ChatGptApiException when OpenAI refuses the call
     */
    List<ChatGptModelOut> models(String accessToken);

    /**
     * Opens a streamed response and returns it once OpenAI accepted it, so a refusal is thrown before any event.
     *
     * @param accessToken access token of the account
     * @param body        JSON body of the request
     * @return the open stream
     * @throws ChatGptApiException when OpenAI refuses the request
     */
    ChatGptStream openResponse(String accessToken, String body);
}
