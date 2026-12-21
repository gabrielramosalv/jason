package jason.mind.api.core.ports.in.chatgpt;

/**
 * State of the connection with ChatGPT. It never carries a credential.
 *
 * @param connected        whether there is a signed in account
 * @param planUsage        whether the user allowed the app to use the ChatGPT plan
 * @param email            email of the connected or last used account, or {@code null}
 * @param expiresInSeconds seconds until the access token expires, or {@code null} when not signed in
 * @param pending          whether a sign-in is waiting for the browser to return
 * @param storageAvailable whether the credentials can be stored in a protected way on this machine
 * @author Gabriel Lima
 */
public record ChatGptStatusOut(boolean connected, boolean planUsage, String email, Long expiresInSeconds, boolean pending,
                               boolean storageAvailable) {
}
