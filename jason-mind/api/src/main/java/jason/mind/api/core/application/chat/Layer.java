package jason.mind.api.core.application.chat;

import jason.mind.api.core.ports.in.chat.ChatContextOut;

/**
 * Text of one layer of the chat context and its size.
 *
 * @param text  Markdown of the layer
 * @param stats size of the layer
 * @author Gabriel Lima
 */
record Layer(String text, ChatContextOut.LayerOut stats) {

}
