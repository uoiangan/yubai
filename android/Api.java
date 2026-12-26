package cn.yubai.ledger.community;

import java.io.*;
import java.net.*;
import java.util.Locale;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.logging.Level;
import java.util.logging.Logger;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLSocketFactory;
import static java.nio.charset.StandardCharsets.UTF_8;

final class Api {
    static final int MAX_ENDPOINT_CHARS = 512;
    static final int MAX_BODY_UTF8_BYTES = 8192;
    static final int MAX_RESPONSE_BYTES = 256 * 1024;
    static final long QUOTE_DEADLINE_MS = 16000L;
    static final long POST_DEADLINE_MS = 31000L;

    private static final Logger LOG = Logger.getLogger("YuBai");
    private static final Pattern KEY_PATTERN = Pattern.compile("[!-~]{1,512}");
    private static final Pattern GEMINI_PATTERN = Pattern.compile("https://generativelanguage\\.googleapis\\.com/v1beta/models/[a-z0-9.\\-]+:generateContent");
    private static final Pattern NUMERIC_LABEL = Pattern.compile("^(?:0x[0-9a-f]+|[0-9]+)$");
    private static final Pattern CANONICAL_IPV4 = Pattern.compile("^(?:0|[1-9][0-9]{0,2})(?:\\.(?:0|[1-9][0-9]{0,2})){3}$");
    private static final Pattern IPV6_LITERAL_CHARS = Pattern.compile("^[0-9a-f:.]+$");
    private static final String DEEPSEEK_HOST = "api.deepseek.com";
    private static final String DEEPSEEK_URL = "https://" + DEEPSEEK_HOST + "/chat/completions";

    private static final ScheduledThreadPoolExecutor DEADLINE_TIMER = createDeadlineTimer();
    private static final ThreadPoolExecutor CLOSE_POOL = createClosePool();

    private static ScheduledThreadPoolExecutor createDeadlineTimer() {
        ScheduledThreadPoolExecutor exec = new ScheduledThreadPoolExecutor(1, r -> {
            Thread t = new Thread(r, "YubaiDeadline");
            t.setDaemon(true);
            return t;
        });
        exec.setRemoveOnCancelPolicy(true);
        return exec;
    }

    private static ThreadPoolExecutor createClosePool() {
        final AtomicInteger seq = new AtomicInteger(1);
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
            2, 2, 15, TimeUnit.SECONDS,
            new LinkedBlockingQueue<>(32),
            r -> {
                Thread t = new Thread(r, "YubaiClose-" + seq.getAndIncrement());
                t.setDaemon(true);
                return t;
            },
            (r, e) -> LOG.warning("Dropped excess async close task")
        );
        pool.allowCoreThreadTimeOut(true);
        return pool;
    }

    static void closeAsync(Runnable task) {
        if (task == null) return;
        try {
            CLOSE_POOL.execute(task);
        } catch (RejectedExecutionException e) {
            LOG.log(Level.WARNING, "Async close rejected", e);
        }
    }

    static ScheduledFuture<?> scheduleTimeout(Runnable task, long delayMs) {
        return DEADLINE_TIMER.schedule(task, Math.max(1L, delayMs), TimeUnit.MILLISECONDS);
    }

    interface Resolver {
        InetAddress[] resolve(String host) throws UnknownHostException;
    }

    static final Resolver SYSTEM_RESOLVER = InetAddress::getAllByName;

    static final class HttpError extends IOException {
        private static final long serialVersionUID = 1L;
        final int code;
        HttpError(int status) {
            super("HTTP " + status);
            code = status;
        }
    }

    static final class BlockedRoute extends IllegalArgumentException {
        private static final long serialVersionUID = 1L;
        BlockedRoute() { super("Blocked resolved address"); }
    }

    // Some VPNs synthesize these DNS answers, with the original hostname
    // carried by TLS. Only an exact, saved DeepSeek preset may use them.
    private static boolean virtualDns(InetAddress address) {
        if (address == null) return false;
        byte[] raw = address.getAddress();
        if (raw.length == 4)
            return (raw[0] & 255) == 198 && (raw[1] & 254) == 18;
        return raw.length == 16 && raw[0] == 0x20 && raw[1] == 0x01
            && raw[2] == 0 && raw[3] == 2 && raw[4] == 0 && raw[5] == 0;
    }

    static boolean permitted(InetAddress address, boolean official, String host, int port) {
        return !isBlockedAddress(address)
            || (official && DEEPSEEK_HOST.equals(host) && port == 443 && virtualDns(address));
    }

    // Validates the resolved destination IP before any TLS handshake or request data is sent,
    // protecting custom HTTPS endpoints against DNS rebinding while preserving SNI and hostname verification.
    static final class ValidatedSSLSocketFactory extends SSLSocketFactory {
        private final SSLSocketFactory delegate;
        private final Resolver resolver;
        private final boolean official;

        ValidatedSSLSocketFactory(SSLSocketFactory delegate, Resolver resolver, boolean official) {
            this.delegate = delegate;
            this.resolver = resolver;
            this.official = official;
        }

        private void verifyAddress(InetAddress addr, String host, int port) throws IOException {
            if (!permitted(addr, official, host, port)) {
                throw new IOException("Blocked destination address");
            }
        }

        private InetAddress resolveSafe(String host, int port) throws IOException {
            InetAddress[] addrs = resolver.resolve(host);
            if (addrs == null || addrs.length == 0) throw new UnknownHostException(host);
            for (InetAddress addr : addrs) verifyAddress(addr, host, port);
            return addrs[0];
        }

        @Override public String[] getDefaultCipherSuites() { return delegate.getDefaultCipherSuites(); }
        @Override public String[] getSupportedCipherSuites() { return delegate.getSupportedCipherSuites(); }

        @Override public Socket createSocket(Socket s, String host, int port, boolean autoClose) throws IOException {
            if (s == null || !permitted(s.getInetAddress(), official, host, port)) {
                if (s != null) {
                    try { s.close(); } catch (IOException e) { LOG.log(Level.FINE, "Failed closing blocked socket", e); }
                }
                throw new IOException("Blocked destination address");
            }
            return delegate.createSocket(s, host, port, autoClose);
        }

        @Override public Socket createSocket(String host, int port) throws IOException {
            InetAddress addr = resolveSafe(host, port);
            Socket tcp = new Socket(addr, port);
            return delegate.createSocket(tcp, host, port, true);
        }

        @Override public Socket createSocket(String host, int port, InetAddress localHost, int localPort) throws IOException {
            InetAddress addr = resolveSafe(host, port);
            Socket tcp = new Socket(addr, port, localHost, localPort);
            return delegate.createSocket(tcp, host, port, true);
        }

        @Override public Socket createSocket(InetAddress host, int port) throws IOException {
            verifyAddress(host, null, port);
            return delegate.createSocket(host, port);
        }

        @Override public Socket createSocket(InetAddress address, int port, InetAddress localAddress, int localPort) throws IOException {
            verifyAddress(address, null, port);
            return delegate.createSocket(address, port, localAddress, localPort);
        }
    }

    // One transport per request. Cancelled lookups cannot block the next account draft
    // behind a full read timeout. Closing a socket never runs on the UI thread.
    static final class Call {
        final int token;
        private volatile boolean cancelled;
        private volatile boolean timedOut;
        private volatile HttpsURLConnection connection;

        Call(int token) { this.token = token; }

        boolean isCancelled() { return cancelled; }
        boolean isTimedOut() { return timedOut; }

        void cancel(Executor executor) {
            cancelled = true;
            disconnectActive(executor);
        }

        void cancelAsync() {
            cancel(Api::closeAsync);
        }

        void expire() {
            timedOut = true;
            cancelled = true;
            disconnectActive(Api::closeAsync);
        }

        private void disconnectActive(Executor executor) {
            HttpsURLConnection active = connection;
            if (active != null && executor != null) {
                try {
                    executor.execute(() -> {
                        try {
                            active.disconnect();
                        } catch (RuntimeException e) {
                            LOG.log(Level.FINE, "Disconnect error during cancel", e);
                        }
                    });
                } catch (RejectedExecutionException e) {
                    LOG.log(Level.WARNING, "Could not schedule disconnect", e);
                }
            }
        }

        String send(String endpoint, String format, String key, String body) throws IOException {
            return sendSaved(null, endpoint, format, key, body);
        }

        String sendSaved(String providerId, String endpoint, String format, String key, String body) throws IOException {
            if (cancelled) throw new InterruptedIOException("Cancelled");
            return post(openProvider(providerId, endpoint, format, key, body, SYSTEM_RESOLVER), format, key, body);
        }

        String quotes() throws IOException {
            if (cancelled) throw new InterruptedIOException("Cancelled");
            return quoteTable((HttpsURLConnection) URI.create("https://www.boc.cn/sourcedb/whpj/").toURL().openConnection());
        }

        String quoteTable(HttpsURLConnection c) throws IOException {
            return quoteTable(c, QUOTE_DEADLINE_MS);
        }

        String quoteTable(HttpsURLConnection c, long deadlineMs) throws IOException {
            if (c == null) throw new IllegalArgumentException();
            connection = c;
            ScheduledFuture<?> watchdog = scheduleTimeout(this::expire, deadlineMs);
            try {
                if (timedOut) {
                    c.disconnect();
                    throw new SocketTimeoutException("Response deadline exceeded");
                }
                if (cancelled) {
                    c.disconnect();
                    throw new InterruptedIOException("Cancelled");
                }
                String result = Api.quoteTable(c, this, deadlineMs);
                if (timedOut) throw new SocketTimeoutException("Response deadline exceeded");
                if (cancelled) throw new InterruptedIOException("Cancelled");
                return result;
            } catch (IOException e) {
                if (timedOut && !(e instanceof SocketTimeoutException)) {
                    throw new SocketTimeoutException("Response deadline exceeded");
                }
                throw e;
            } finally {
                watchdog.cancel(false);
                connection = null;
            }
        }

        String post(HttpsURLConnection c, String format, String key, String body) throws IOException {
            return post(c, format, key, body, POST_DEADLINE_MS);
        }

        String post(HttpsURLConnection c, String format, String key, String body, long deadlineMs) throws IOException {
            if (c == null) throw new IllegalArgumentException();
            connection = c;
            ScheduledFuture<?> watchdog = scheduleTimeout(this::expire, deadlineMs);
            try {
                if (timedOut) {
                    c.disconnect();
                    throw new SocketTimeoutException("Response deadline exceeded");
                }
                if (cancelled) {
                    c.disconnect();
                    throw new InterruptedIOException("Cancelled");
                }
                String result = Api.post(c, format, key, body, this, deadlineMs);
                if (timedOut) throw new SocketTimeoutException("Response deadline exceeded");
                if (cancelled) throw new InterruptedIOException("Cancelled");
                return result;
            } catch (IOException e) {
                if (timedOut && !(e instanceof SocketTimeoutException)) {
                    throw new SocketTimeoutException("Response deadline exceeded");
                }
                throw e;
            } finally {
                watchdog.cancel(false);
                connection = null;
            }
        }
    }

    static String send(String endpoint, String format, String key, String body) throws IOException {
        return new Call(0).send(endpoint, format, key, body);
    }

    private static void validateFormatAndKey(String format, String key) {
        if (format == null || key == null) throw new IllegalArgumentException();
        if (!"chat".equals(format) && !"claude".equals(format) && !"gemini".equals(format))
            throw new IllegalArgumentException();
        if (!KEY_PATTERN.matcher(key).matches()) throw new IllegalArgumentException();
    }

    private static byte[] validateBody(String body) {
        if (body == null) throw new IllegalArgumentException();
        byte[] bytes = body.getBytes(UTF_8);
        if (bytes.length > MAX_BODY_UTF8_BYTES) throw new IllegalArgumentException();
        return bytes;
    }

    private static boolean isNumericHost(String host) {
        String[] parts = host.split("\\.", -1);
        if (parts.length == 0) return false;
        for (String part : parts) {
            if (part.isEmpty() || !NUMERIC_LABEL.matcher(part).matches()) return false;
        }
        return true;
    }

    private static boolean isBlockedIpv4Bytes(int b0, int b1, int b2, int b3) {
        if (b0 == 0) return true; // 0.0.0.0/8 ("this" network)
        if (b0 == 10) return true; // 10.0.0.0/8 RFC1918
        if (b0 == 100 && (b1 & 0xC0) == 64) return true; // 100.64.0.0/10 CGNAT
        if (b0 == 127) return true; // 127.0.0.0/8 loopback
        if (b0 == 169 && b1 == 254) return true; // 169.254.0.0/16 link-local
        if (b0 == 172 && b1 >= 16 && b1 <= 31) return true; // 172.16.0.0/12 RFC1918
        if (b0 == 192 && b1 == 0 && (b2 == 0 || b2 == 2)) return true; // 192.0.0.0/24, TEST-NET-1
        if (b0 == 192 && b1 == 168) return true; // 192.168.0.0/16 RFC1918
        if (b0 == 198 && (b1 == 18 || b1 == 19)) return true; // 198.18.0.0/15 benchmark
        if (b0 == 198 && b1 == 51 && b2 == 100) return true; // TEST-NET-2
        if (b0 == 203 && b1 == 0 && b2 == 113) return true; // TEST-NET-3
        if (b0 >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved/broadcast
        return false;
    }

    static boolean isBlockedAddress(InetAddress addr) {
        if (addr == null) return true;
        if (addr.isLoopbackAddress()
            || addr.isLinkLocalAddress()
            || addr.isAnyLocalAddress()
            || addr.isMulticastAddress()
            || addr.isSiteLocalAddress()) {
            return true;
        }
        byte[] raw = addr.getAddress();
        if (raw == null) return true;
        if (raw.length == 4) {
            return isBlockedIpv4Bytes(raw[0] & 0xFF, raw[1] & 0xFF, raw[2] & 0xFF, raw[3] & 0xFF);
        }
        if (raw.length == 16) {
            int b0 = raw[0] & 0xFF;
            int b1 = raw[1] & 0xFF;
            if (virtualDns(addr)) return true; // 2001:2::/48 benchmark network
            if ((b0 & 0xFE) == 0xFC) return true; // fc00::/7 IPv6 ULA
            if (b0 == 0xFE && (b1 & 0xC0) == 0x80) return true; // fe80::/10 link-local
            if (b0 == 0xFF) return true; // ff00::/8 multicast
            // Check IPv4-mapped (::ffff:0:0/96) and IPv4-compatible (::/96)
            boolean zeroPrefix10 = true;
            for (int i = 0; i < 10; i++) {
                if (raw[i] != 0) { zeroPrefix10 = false; break; }
            }
            if (zeroPrefix10) {
                int b10 = raw[10] & 0xFF;
                int b11 = raw[11] & 0xFF;
                if ((b10 == 0xFF && b11 == 0xFF) || (b10 == 0 && b11 == 0)) {
                    return isBlockedIpv4Bytes(raw[12] & 0xFF, raw[13] & 0xFF, raw[14] & 0xFF, raw[15] & 0xFF);
                }
            }
            // Check NAT64 well-known prefix 64:ff9b::/96 (RFC 6052) and local-use 64:ff9b:1::/48
            if (b0 == 0x00 && b1 == 0x64 && (raw[2] & 0xFF) == 0xFF && (raw[3] & 0xFF) == 0x9B) {
                boolean wellKnown = true;
                for (int i = 4; i < 12; i++) {
                    if (raw[i] != 0) { wellKnown = false; break; }
                }
                if (wellKnown) {
                    return isBlockedIpv4Bytes(raw[12] & 0xFF, raw[13] & 0xFF, raw[14] & 0xFF, raw[15] & 0xFF);
                }
                if (raw[4] == 0 && (raw[5] & 0xFF) == 1) return true; // 64:ff9b:1::/48 private NAT64
            }
            // 2001:db8::/32 documentation
            if (b0 == 0x20 && b1 == 0x01 && (raw[2] & 0xFF) == 0x0D && (raw[3] & 0xFF) == 0xB8) return true;
            return false;
        }
        return true;
    }

    private static byte[] parseCanonicalIpv4(String h) {
        if (!CANONICAL_IPV4.matcher(h).matches()) return null;
        String[] parts = h.split("\\.", -1);
        byte[] out = new byte[4];
        for (int i = 0; i < 4; i++) {
            int v = Integer.parseInt(parts[i]);
            if (v < 0 || v > 255) return null;
            out[i] = (byte) v;
        }
        return out;
    }

    private static boolean isBlockedIpLiteral(String ip) {
        if (ip.isEmpty() || !IPV6_LITERAL_CHARS.matcher(ip).matches()) return true;
        try {
            InetAddress addr = InetAddress.getByName(ip);
            return isBlockedAddress(addr);
        } catch (UnknownHostException e) {
            return true;
        }
    }

    static boolean isBlockedHost(String rawHost) {
        if (rawHost == null || rawHost.isEmpty()) return true;
        String h = rawHost.toLowerCase(Locale.ROOT);
        while (h.endsWith(".")) h = h.substring(0, h.length() - 1);
        if (h.isEmpty()) return true;
        if ("localhost".equals(h) || h.endsWith(".localhost")) return true;
        if (h.startsWith("[") && h.endsWith("]")) {
            String inner = h.substring(1, h.length() - 1);
            int zone = inner.indexOf('%');
            if (zone >= 0) inner = inner.substring(0, zone);
            return isBlockedIpLiteral(inner);
        }
        if (isNumericHost(h)) {
            byte[] ipv4 = parseCanonicalIpv4(h);
            if (ipv4 == null) return true;
            try {
                return isBlockedAddress(InetAddress.getByAddress(ipv4));
            } catch (UnknownHostException e) {
                return true;
            }
        }
        return false;
    }

    static HttpsURLConnection open(String endpoint, String format, String key, String body) throws IOException {
        return open(endpoint, format, key, body, SYSTEM_RESOLVER);
    }

    // The same offline checks run when saving a provider and before connecting.
    // DNS resolution belongs exclusively to the user-initiated request.
    static URI validateRoute(String endpoint, String format, String key) {
        if (endpoint == null || endpoint.length() > MAX_ENDPOINT_CHARS) throw new IllegalArgumentException();
        validateFormatAndKey(format, key);
        URI uri = URI.create(endpoint);
        String host = uri.getHost();
        String path = uri.getPath();
        if (!"https".equals(uri.getScheme())
            || host == null || host.isEmpty()
            || path == null
            || uri.getRawUserInfo() != null
            || uri.getQuery() != null
            || uri.getFragment() != null) {
            throw new IllegalArgumentException();
        }
        if ("claude".equals(format)) {
            if (!endpoint.equals("https://api.anthropic.com/v1/messages")) throw new IllegalArgumentException();
        } else if ("gemini".equals(format)) {
            if (!GEMINI_PATTERN.matcher(endpoint).matches()) throw new IllegalArgumentException();
        } else {
            if (path.contains("/../") || path.contains("/./") || path.endsWith("/..") || path.endsWith("/."))
                throw new IllegalArgumentException();
            if (!path.endsWith("/chat/completions") || isBlockedHost(host))
                throw new IllegalArgumentException();
        }
        return uri;
    }

    static HttpsURLConnection open(String endpoint, String format, String key, String body, Resolver resolver) throws IOException {
        return openProvider(null, endpoint, format, key, body, resolver);
    }

    static HttpsURLConnection openProvider(String providerId, String endpoint, String format,
                                           String key, String body, Resolver resolver) throws IOException {
        URI uri = validateRoute(endpoint, format, key);
        validateBody(body);
        boolean chat = "chat".equals(format);
        boolean official = "deepseek".equals(providerId);
        if (official && (!chat || !DEEPSEEK_URL.equals(endpoint))) throw new IllegalArgumentException();
        if (chat) {
            String host = uri.getHost();
            // Resolve and verify all DNS answers before connecting.
            String lookupHost = (host.startsWith("[") && host.endsWith("]"))
                ? host.substring(1, host.length() - 1) : host;
            if (!isNumericHost(lookupHost) && !(host.startsWith("[") && host.endsWith("]"))) {
                InetAddress[] resolved = (resolver == null ? SYSTEM_RESOLVER : resolver).resolve(lookupHost);
                if (resolved == null || resolved.length == 0) throw new UnknownHostException(lookupHost);
                for (InetAddress addr : resolved) {
                    if (!permitted(addr, official, lookupHost, uri.getPort() < 0 ? 443 : uri.getPort()))
                        throw new BlockedRoute();
                }
            }
        }
        HttpsURLConnection conn = (HttpsURLConnection) uri.toURL().openConnection();
        if (chat) {
            conn.setSSLSocketFactory(new ValidatedSSLSocketFactory(
                HttpsURLConnection.getDefaultSSLSocketFactory(),
                resolver == null ? SYSTEM_RESOLVER : resolver,
                official
            ));
        }
        return conn;
    }

    static String bankQuotes() throws IOException {
        return new Call(0).quotes();
    }

    static String quoteTable(HttpsURLConnection c) throws IOException {
        return quoteTable(c, null, QUOTE_DEADLINE_MS);
    }

    private static String quoteTable(HttpsURLConnection c, Call owner, long deadlineMs) throws IOException {
        if (c == null) throw new IllegalArgumentException();
        long deadline = System.nanoTime() + deadlineMs * 1_000_000L;
        try {
            c.setConnectTimeout((int) Math.min(6500L, Math.max(1L, deadlineMs)));
            c.setReadTimeout((int) Math.min(8000L, Math.max(1L, deadlineMs)));
            c.setUseCaches(false);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("GET");
            c.setRequestProperty("Accept", "text/html");
            c.setRequestProperty("Cache-Control", "no-cache");
            return read(c, owner, deadline);
        } finally {
            c.disconnect();
        }
    }

    static String read(HttpsURLConnection c) throws IOException {
        return read(c, null, 0L);
    }

    private static void checkState(Call owner, long deadlineNanos) throws IOException {
        if (owner != null && owner.isTimedOut()) throw new SocketTimeoutException("Response deadline exceeded");
        if (deadlineNanos > 0L && System.nanoTime() - deadlineNanos > 0L)
            throw new SocketTimeoutException("Response deadline exceeded");
        if (owner != null && owner.isCancelled()) throw new InterruptedIOException("Cancelled");
    }

    private static String read(HttpsURLConnection c, Call owner, long deadlineNanos) throws IOException {
        checkState(owner, deadlineNanos);
        int status = c.getResponseCode();
        checkState(owner, deadlineNanos);
        if (status < 200 || status >= 300) throw new HttpError(status);
        long declared = c.getContentLengthLong();
        if (declared > MAX_RESPONSE_BYTES) throw new IOException("Response too large");
        int initCap = (declared > 0 && declared <= MAX_RESPONSE_BYTES) ? (int) declared : 4096;
        ByteArrayOutputStream received = new ByteArrayOutputStream(initCap);
        try (InputStream in = c.getInputStream()) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) != -1) {
                checkState(owner, deadlineNanos);
                if (received.size() + n > MAX_RESPONSE_BYTES) throw new IOException("Response too large");
                received.write(buf, 0, n);
            }
        }
        checkState(owner, deadlineNanos);
        return received.toString(UTF_8.name());
    }

    static String post(HttpsURLConnection c, String format, String key, String body) throws IOException {
        return post(c, format, key, body, null, POST_DEADLINE_MS);
    }

    private static String post(HttpsURLConnection c, String format, String key, String body, Call owner, long deadlineMs) throws IOException {
        if (c == null) throw new IllegalArgumentException();
        validateFormatAndKey(format, key);
        byte[] bytes = validateBody(body);
        long deadline = System.nanoTime() + deadlineMs * 1_000_000L;
        try {
            c.setConnectTimeout((int) Math.min(9000L, Math.max(1L, deadlineMs)));
            c.setReadTimeout((int) Math.min(22000L, Math.max(1L, deadlineMs)));
            c.setUseCaches(false);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            if ("claude".equals(format)) {
                c.setRequestProperty("x-api-key", key);
                c.setRequestProperty("anthropic-version", "2023-06-01");
            } else if ("gemini".equals(format)) {
                c.setRequestProperty("x-goog-api-key", key);
            } else {
                c.setRequestProperty("Authorization", "Bearer " + key);
            }
            checkState(owner, deadline);
            c.setFixedLengthStreamingMode(bytes.length);
            try (OutputStream out = c.getOutputStream()) {
                out.write(bytes);
            }
            checkState(owner, deadline);
            return read(c, owner, deadline);
        } finally {
            c.disconnect();
        }
    }
}
