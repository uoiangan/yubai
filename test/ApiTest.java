package cn.yubai.ledger.community;
import java.net.*;
import java.io.*;
import javax.net.ssl.*;
import java.security.cert.Certificate;
import static java.nio.charset.StandardCharsets.UTF_8;

public final class ApiTest {
    static class Fixture extends HttpsURLConnection {
        int status = 200;
        long contentLength = -1L;
        byte[] response = "收支".getBytes(UTF_8);
        InputStream customStream;
        boolean closed;
        boolean streamOpened;
        final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        Fixture() throws Exception { super(URI.create("https://example.invalid/mock").toURL()); }
        public Certificate[] getLocalCertificates() { throw new UnsupportedOperationException(); }
        public Certificate[] getServerCertificates() { throw new UnsupportedOperationException(); }
        public String getCipherSuite() { throw new UnsupportedOperationException(); }
        public boolean usingProxy() { return false; }
        public void connect() { throw new AssertionError("no network"); }
        public void disconnect() { closed = true; }
        public OutputStream getOutputStream() { return bytes; }
        public long getContentLengthLong() { return contentLength; }
        public InputStream getInputStream() {
            streamOpened = true;
            return customStream != null ? customStream : new ByteArrayInputStream(response);
        }
        public int getResponseCode() { return status; }
    }

    static void verify(boolean b) { if (!b) throw new AssertionError(); }

    public static void main(String[] args) throws Exception {
        // 1. All 3 native request formats, UTF-8, POST, no redirects/cache.
        for (String format : new String[]{"chat", "claude", "gemini"}) {
            Fixture f = new Fixture();
            String data = "微信午餐 15.6";
            verify(Api.post(f, format, "dummy", data).equals("收支"));
            verify("POST".equals(f.getRequestMethod()) && !f.getInstanceFollowRedirects() && !f.getUseCaches());
            verify(f.bytes.toString("UTF-8").equals(data) && f.closed);
            if (format.equals("chat")) verify("Bearer dummy".equals(f.getRequestProperty("Authorization")));
            if (format.equals("claude")) verify("dummy".equals(f.getRequestProperty("x-api-key")) && "2023-06-01".equals(f.getRequestProperty("anthropic-version")));
            if (format.equals("gemini")) verify("dummy".equals(f.getRequestProperty("x-goog-api-key")));
        }
        System.out.println("PASS 3 native request formats, UTF-8, POST, no redirects/cache");

        // 2. Reject HTTP redirects & errors (3xx/4xx/5xx) and close transport.
        for (int code : new int[]{301, 302, 307, 308, 401, 429, 500}) {
            Fixture f = new Fixture();
            f.status = code;
            try { Api.post(f, "chat", "dummy", "data"); throw new AssertionError(); }
            catch (Api.HttpError e) { verify(f.closed && e.code == code); }
        }

        // 3. Oversize response body (streamed & Content-Length fast-fail).
        Fixture big = new Fixture();
        big.response = new byte[280000];
        try { Api.post(big, "chat", "dummy", "data"); throw new AssertionError(); }
        catch (IOException e) { verify(big.closed); }

        Fixture declaredBig = new Fixture();
        declaredBig.contentLength = Api.MAX_RESPONSE_BYTES + 1L;
        try { Api.post(declaredBig, "chat", "dummy", "data"); throw new AssertionError(); }
        catch (IOException e) { verify(declaredBig.closed && !declaredBig.streamOpened); }

        // 4. Invalid endpoints, SSRF loopback/link-local/private/CGNAT/ULA/unspecified/multicast/non-canonical IP, traversal, overlong URL.
        String longUrl = "https://api.example.com/" + "a".repeat(520) + "/chat/completions";
        for (String url : new String[]{
            "http://a/chat/completions",
            "https://a/chat/completions?key=mock",
            "https://a/chat/completions#frag",
            "https://user:pass@a/chat/completions",
            "https://a/nope",
            "https://api.example.com/secret/../chat/completions",
            "https://localhost/v1/chat/completions",
            "https://localhost./v1/chat/completions",
            "https://sub.localhost/v1/chat/completions",
            "https://127.0.0.1/v1/chat/completions",
            "https://127.0.0.1:8443/v1/chat/completions",
            "https://127.1/v1/chat/completions",
            "https://0177.0.0.1/v1/chat/completions",
            "https://2130706433/v1/chat/completions",
            "https://0x7f000001/v1/chat/completions",
            "https://0.0.0.0/v1/chat/completions",
            "https://0.1.2.3/v1/chat/completions",
            "https://10.0.0.1/v1/chat/completions",
            "https://100.64.0.1/v1/chat/completions",
            "https://172.16.0.1/v1/chat/completions",
            "https://192.168.1.1/v1/chat/completions",
            "https://169.254.169.254/v1/chat/completions",
            "https://224.0.0.1/v1/chat/completions",
            "https://240.0.0.1/v1/chat/completions",
            "https://255.255.255.255/v1/chat/completions",
            "https://999.999.999.999/v1/chat/completions",
            "https://[::1]/v1/chat/completions",
            "https://[::]/v1/chat/completions",
            "https://[fe80::1]/v1/chat/completions",
            "https://[fc00::1]/v1/chat/completions",
            "https://[fd12:3456::1]/v1/chat/completions",
            "https://[ff02::1]/v1/chat/completions",
            "https://[::ffff:127.0.0.1]/v1/chat/completions",
            "https://[::ffff:10.0.0.1]/v1/chat/completions",
            "https://[::ffff:192.168.1.1]/v1/chat/completions",
            "https://[::ffff:169.254.169.254]/v1/chat/completions",
            "https://[64:ff9b::127.0.0.1]/v1/chat/completions",
            longUrl
        }) {
            try { Api.send(url, "chat", "dummy", "data"); throw new AssertionError("Should reject: " + url); }
            catch (IllegalArgumentException ok) {}
        }

        // 4b. DNS-resolved SSRF & rebinding checks using offline mock Resolver (zero network).
        final int[] dnsCalls = {0};
        Api.Resolver failIfCalled = h -> { dnsCalls[0]++; throw new AssertionError("DNS should not be called for literal: " + h); };
        try {
            Api.open("https://999.999.999.999/v1/chat/completions", "chat", "dummy", "data", failIfCalled);
            throw new AssertionError("Invalid IPv4 literal must fail before DNS");
        } catch (IllegalArgumentException ok) { verify(dnsCalls[0] == 0); }

        InetAddress pub4 = InetAddress.getByAddress("api.public.example", new byte[]{(byte) 93, (byte) 184, (byte) 216, 34});
        InetAddress pub6 = InetAddress.getByAddress("api.public.example", new byte[]{0x26, 0x06, 0x28, 0x00, 0x02, 0x20, 0x00, 0x01, 0, 0, 0, 0, 0, 0, 0, 1});
        InetAddress[] blockedAddrs = new InetAddress[]{
            InetAddress.getByAddress("evil.example", new byte[]{127, 0, 0, 1}),
            InetAddress.getByAddress("evil.example", new byte[]{10, 0, 0, 5}),
            InetAddress.getByAddress("evil.example", new byte[]{(byte) 172, 16, 0, 9}),
            InetAddress.getByAddress("evil.example", new byte[]{(byte) 192, (byte) 168, 1, 2}),
            InetAddress.getByAddress("evil.example", new byte[]{100, 64, 0, 1}),
            InetAddress.getByAddress("evil.example", new byte[]{(byte) 169, (byte) 254, (byte) 169, (byte) 254}),
            InetAddress.getByAddress("evil.example", new byte[]{(byte) 0xfc, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1}),
            InetAddress.getByAddress("evil.example", new byte[]{(byte) 0xfe, (byte) 0x80, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1}),
            InetAddress.getByAddress("evil.example", new byte[]{0, 0x64, (byte) 0xff, (byte) 0x9b, 0, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 1})
        };
        for (InetAddress bad : blockedAddrs) {
            // Single blocked A/AAAA record
            try {
                Api.open("https://api.evil.example/v1/chat/completions", "chat", "dummy", "data", h -> new InetAddress[]{bad});
                throw new AssertionError("Should reject DNS -> " + bad.getHostAddress());
            } catch (IllegalArgumentException ok) {}
            // Mixed public + blocked record must also be rejected
            try {
                Api.open("https://api.evil.example/v1/chat/completions", "chat", "dummy", "data", h -> new InetAddress[]{pub4, bad});
                throw new AssertionError("Should reject mixed DNS -> " + bad.getHostAddress());
            } catch (IllegalArgumentException ok) {}
        }
        // Public IPv4 and IPv6 resolutions succeed and install validating SSLSocketFactory
        HttpsURLConnection pubConn4 = Api.open("https://api.public.example/v1/chat/completions", "chat", "dummy", "data", h -> new InetAddress[]{pub4});
        verify(pubConn4.getSSLSocketFactory() instanceof Api.ValidatedSSLSocketFactory);
        HttpsURLConnection pubConn6 = Api.open("https://api.public.example/v1/chat/completions", "chat", "dummy", "data", h -> new InetAddress[]{pub6});
        verify(pubConn6.getSSLSocketFactory() instanceof Api.ValidatedSSLSocketFactory);

        // Socket-layer anti-rebinding check: reject a socket connected to a blocked IP before TLS handshake and close it
        final boolean[] socketClosed = {false};
        Socket reboundSocket = new Socket() {
            @Override public InetAddress getInetAddress() { return blockedAddrs[0]; }
            @Override public void close() { socketClosed[0] = true; }
        };
        try {
            pubConn4.getSSLSocketFactory().createSocket(reboundSocket, "api.public.example", 443, true);
            throw new AssertionError("Should block rebound socket before TLS");
        } catch (IOException expected) {
            verify(socketClosed[0]);
        }

        // 5. Claude & Gemini strict endpoint whitelists.
        for (String badClaude : new String[]{"https://evil.example/v1/messages", "https://api.anthropic.com/v1/chat/completions"}) {
            try { Api.send(badClaude, "claude", "dummy", "data"); throw new AssertionError(); }
            catch (IllegalArgumentException ok) {}
        }
        for (String badGemini : new String[]{
            "https://evil.example/v1beta/models/gemini-3.8-flash:generateContent",
            "https://generativelanguage.googleapis.com/v1beta/models/bad_model!:generateContent"
        }) {
            try { Api.send(badGemini, "gemini", "dummy", "data"); throw new AssertionError(); }
            catch (IllegalArgumentException ok) {}
        }

        // 6. Unknown format, invalid keys (spaces/CRLF/empty/>512), and UTF-8 body > 8192 bytes (even when UTF-16 length < 8192).
        for (String badFormat : new String[]{"", "unknown", "openai"}) {
            try { Api.send("https://api.openai.com/v1/chat/completions", badFormat, "dummy", "data"); throw new AssertionError(); }
            catch (IllegalArgumentException ok) {}
            Fixture f = new Fixture();
            try { Api.post(f, badFormat, "dummy", "data"); throw new AssertionError(); }
            catch (IllegalArgumentException ok) { verify(f.bytes.size() == 0); }
        }
        for (String badKey : new String[]{"", "bad key", "line1\r\nX-Inject: 1", "k".repeat(513)}) {
            try { Api.send("https://api.openai.com/v1/chat/completions", "chat", badKey, "data"); throw new AssertionError(); }
            catch (IllegalArgumentException ok) {}
            Fixture f = new Fixture();
            try { Api.post(f, "chat", badKey, "data"); throw new AssertionError(); }
            catch (IllegalArgumentException ok) { verify(f.bytes.size() == 0); }
        }
        String bigUtf8Chinese = "账".repeat(3000); // 3000 UTF-16 chars (< 8192), but 9000 UTF-8 bytes (> 8192)!
        verify(bigUtf8Chinese.length() < Api.MAX_BODY_UTF8_BYTES);
        verify(bigUtf8Chinese.getBytes(UTF_8).length > Api.MAX_BODY_UTF8_BYTES);
        try { Api.send("https://api.openai.com/v1/chat/completions", "chat", "dummy", bigUtf8Chinese); throw new AssertionError(); }
        catch (IllegalArgumentException ok) {}
        Fixture utf8Fix = new Fixture();
        try { Api.post(utf8Fix, "chat", "dummy", bigUtf8Chinese); throw new AssertionError(); }
        catch (IllegalArgumentException ok) { verify(utf8Fix.bytes.size() == 0); }
        System.out.println("PASS rejected redirects, errors, oversize responses, SSRF/invalid endpoints, bad keys/formats, and >8KB UTF-8 bodies");

        // 7. Cancellation before send, during response code, mid-stream read, and isolated retry.
        Api.Call early = new Api.Call(1);
        early.cancel(Runnable::run);
        Fixture unopened = new Fixture();
        try { early.post(unopened, "chat", "dummy", "lookup"); throw new AssertionError(); }
        catch (InterruptedIOException expected) { verify(unopened.closed && unopened.bytes.size() == 0); }

        Api.Call active = new Api.Call(2);
        Fixture during = new Fixture() {
            public int getResponseCode() { active.cancel(Runnable::run); verify(closed); return 200; }
        };
        try { active.post(during, "chat", "dummy", "lookup"); throw new AssertionError(); }
        catch (InterruptedIOException expected) { verify(during.closed); }

        Api.Call streaming = new Api.Call(3);
        Fixture midStream = new Fixture();
        midStream.customStream = new InputStream() {
            int calls = 0;
            public int read() { return -1; }
            public int read(byte[] b, int off, int len) {
                if (calls++ == 0) {
                    b[off] = 'a';
                    streaming.cancel(Runnable::run);
                    return 1;
                }
                return -1;
            }
        };
        try { streaming.post(midStream, "chat", "dummy", "lookup"); throw new AssertionError(); }
        catch (InterruptedIOException expected) { verify(midStream.closed); }

        Api.Call subsequent = new Api.Call(4);
        verify(subsequent.post(new Fixture(), "chat", "dummy", "lookup").equals("收支"));
        System.out.println("PASS cancellation before send, active disconnect, mid-stream abort, and isolated retry");

        // 8. Active wall-clock deadline enforcement during header wait and immediate EOF.
        Api.Call slowHeaderCall = new Api.Call(5);
        final boolean[] disconnectedOnTimeout = {false};
        Fixture slowHeader = new Fixture() {
            @Override public void disconnect() {
                super.disconnect();
                disconnectedOnTimeout[0] = true;
            }
            @Override public int getResponseCode() {
                long end = System.nanoTime() + 180_000_000L;
                while (!disconnectedOnTimeout[0] && System.nanoTime() < end) {
                    try { Thread.sleep(10); } catch (InterruptedException e) { break; }
                }
                return 200;
            }
        };
        try {
            slowHeaderCall.post(slowHeader, "chat", "dummy", "lookup", 50L);
            throw new AssertionError("Slow header should hit active wall-clock deadline");
        } catch (SocketTimeoutException expected) {
            verify(slowHeader.closed && disconnectedOnTimeout[0]);
        }

        // Immediate EOF after deadline elapsed must still fail with SocketTimeoutException.
        Api.Call eofAfterDeadline = new Api.Call(6);
        Fixture emptySlow = new Fixture() {
            @Override public int getResponseCode() {
                try { Thread.sleep(70); } catch (InterruptedException ignored) {}
                return 200;
            }
        };
        emptySlow.response = new byte[0];
        try {
            eofAfterDeadline.post(emptySlow, "chat", "dummy", "lookup", 40L);
            throw new AssertionError("Immediate EOF after deadline should fail with SocketTimeoutException");
        } catch (SocketTimeoutException expected) {
            verify(emptySlow.closed);
        }
        System.out.println("PASS active wall-clock deadline enforcement (header stall & EOF)");
    }
}
