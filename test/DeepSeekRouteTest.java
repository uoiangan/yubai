package cn.yubai.ledger.community;

import java.io.IOException;
import java.net.InetAddress;
import java.net.Socket;
import java.net.UnknownHostException;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLSocketFactory;

// All resolutions and sockets in this test are local stand-ins. No request is sent.
public final class DeepSeekRouteTest {
    private static final String HOST = "api.deepseek.com";
    private static final String URL = "https://" + HOST + "/chat/completions";

    private static HttpsURLConnection open(String preset, String url, InetAddress... answers) throws IOException {
        return Api.openProvider(preset, url, "chat", "dummy", "{}", host -> answers);
    }
    private static void reject(String preset, String url, InetAddress... answers) throws IOException {
        try {
            open(preset, url, answers).disconnect();
            throw new AssertionError("Unexpected route allowed for " + preset + " " + url);
        } catch (IllegalArgumentException expected) {
            // Invalid route or blocked resolution, before opening the connection.
        }
    }
    private static void verifySocketRejected(SSLSocketFactory factory, InetAddress ip, String name, int port) {
        Socket s = new Socket() {
            @Override public InetAddress getInetAddress() { return ip; }
        };
        try {
            factory.createSocket(s, name, port, true);
            throw new AssertionError("Unexpected TLS upgrade");
        } catch (IOException expected) {
            if (!s.isClosed() || !"Blocked destination address".equals(expected.getMessage()))
                throw new AssertionError("Did not reject before TLS", expected);
        }
    }
    public static void main(String[] args) throws Exception {
        InetAddress v4 = InetAddress.getByName("198.18.2.33");
        InetAddress v6 = InetAddress.getByName("2001:2::39");
        InetAddress pub = InetAddress.getByName("93.184.216.34");
        HttpsURLConnection c = open("deepseek", URL, v4, v6, pub);
        SSLSocketFactory factory = c.getSSLSocketFactory();
        if (!(factory instanceof Api.ValidatedSSLSocketFactory)
            || c.getHostnameVerifier() != HttpsURLConnection.getDefaultHostnameVerifier())
            throw new AssertionError("Expected validated TLS");
        for (InetAddress addr : new InetAddress[]{v4, v6, InetAddress.getByName("198.19.255.254")}) {
            if (!Api.isBlockedAddress(addr) || !Api.permitted(addr, true, HOST, 443)
                || Api.permitted(addr, false, HOST, 443) || Api.permitted(addr, true, null, 443))
                throw new AssertionError("Preset rule not confined");
            reject(null, URL, addr);
            reject("custom", URL, addr);
            reject("custom", "https://example.com/chat/completions", pub, addr);
            verifySocketRejected(factory, addr, "example.com", 443);
            verifySocketRejected(factory, addr, HOST, 8443);
        }
        for (String bad : new String[]{"127.0.0.1","192.168.1.8","169.254.169.254","10.0.0.9",
                                      "100.64.0.1","::1","fe80::a","fd01::100","64:ff9b::10.0.0.1"}) {
            InetAddress addr = InetAddress.getByName(bad);
            reject("deepseek", URL, v4, pub, addr);
            verifySocketRejected(factory, addr, HOST, 443);
        }
        for (String bad : new String[]{URL.replace(HOST, HOST + ".example.org"), URL.replace("https:", "http:"),
                URL.replace(HOST, HOST + ":8443"), URL.replace(HOST, "other.example.org"),
                URL.replace(HOST, HOST + "/v1"), URL + "?extra=1", URL + "#fragment"}) {
            reject("deepseek", bad, pub);
        }
        try {
            open("deepseek", URL);
            throw new AssertionError("Empty DNS result allowed");
        } catch (UnknownHostException expected) {
            // Explicit DNS error instead of invalid settings.
        }
        c.disconnect();
        open("custom", URL, pub).disconnect();
        open("deepseek", URL, pub).disconnect();
        System.out.println("DeepSeek route checks passed: preset scope, IPv4, IPv6, mixed DNS and TLS destination");
    }
}
