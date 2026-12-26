package cn.yubai.ledger.community;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.text.Normalizer;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import static java.nio.charset.StandardCharsets.UTF_8;

/** One device-local provider. Never expose the decrypted credential to the WebView. */
final class ProviderStore {
    private static final String STORE = "AndroidKeyStore";
    private static final String ALIAS = "yubai.provider.v1";
    private static final int IV_BYTES = 12;
    private final File record;

    ProviderStore(File noBackupDirectory) {
        record = new File(noBackupDirectory, "provider-v1.bin");
    }

    private static KeyStore keyStore() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance(STORE);
        store.load(null);
        return store;
    }

    private static SecretKey wrappingKey(boolean create) throws GeneralSecurityException, IOException {
        KeyStore store = keyStore();
        SecretKey found = (SecretKey) store.getKey(ALIAS, null);
        if (found != null) return found;
        if (!create) throw new GeneralSecurityException();
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE);
        generator.init(new KeyGenParameterSpec.Builder(ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }

    private JSONObject read() throws IOException, GeneralSecurityException, JSONException {
        if (!record.isFile() || record.length() < IV_BYTES + 16 || record.length() > 8192)
            throw new GeneralSecurityException();
        byte[] sealed = Files.readAllBytes(record.toPath());
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, wrappingKey(false), new GCMParameterSpec(128, sealed, 0, IV_BYTES));
        cipher.updateAAD(ALIAS.getBytes(UTF_8));
        byte[] plain = cipher.doFinal(sealed, IV_BYTES, sealed.length - IV_BYTES);
        try {
            return new JSONObject(new String(plain, UTF_8));
        } finally {
            Arrays.fill(plain, (byte) 0);
        }
    }

    synchronized String metadata() throws IOException, GeneralSecurityException, JSONException {
        if (!record.exists()) return "";
        JSONObject data = read();
        data.remove("secret");
        return data.toString();
    }

    private static void match(JSONObject data, String id, String url, String format)
            throws JSONException, GeneralSecurityException {
        if (!data.getString("id").equals(id) || !data.getString("url").equals(url)
                || !data.getString("format").equals(format)) throw new GeneralSecurityException();
    }

    synchronized void save(String id, String url, String format, String model, String secret)
            throws IOException, GeneralSecurityException, JSONException {
        if (id == null || !id.matches("[a-z]{1,24}") || model == null || model.trim().isEmpty()
                || model.length() > 100 || secret == null) throw new IllegalArgumentException();
        if (secret.isEmpty()) {
            JSONObject prior = read();
            match(prior, id, url, format);
            secret = prior.getString("secret");
        }
        Api.validateRoute(url, format, secret);
        JSONObject data = new JSONObject().put("id", id).put("url", url)
                .put("format", format).put("model", model).put("secret", secret);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, wrappingKey(true));
        cipher.updateAAD(ALIAS.getBytes(UTF_8));
        byte[] iv = cipher.getIV();
        if (iv.length != IV_BYTES) throw new GeneralSecurityException();
        byte[] plain = data.toString().getBytes(UTF_8);
        byte[] sealed;
        try {
            sealed = cipher.doFinal(plain);
        } finally {
            Arrays.fill(plain, (byte) 0);
        }
        // Commit only a complete authenticated record. An interrupted replacement
        // leaves the last working configuration intact, never a partial key.
        File temp = new File(record.getParentFile(), "provider-v1.tmp");
        try {
            try (FileOutputStream out = new FileOutputStream(temp)) {
                out.write(iv);
                out.write(sealed);
                out.getFD().sync();
            }
            Files.move(temp.toPath(), record.toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } finally {
            Files.deleteIfExists(temp.toPath());
        }
    }

    synchronized String keyFor(String id, String url, String format, String body)
            throws IOException, GeneralSecurityException, JSONException {
        JSONObject data = read();
        match(data, id, url, format);
        if (body == null || body.length() > Api.MAX_BODY_UTF8_BYTES) throw new IllegalArgumentException();
        JSONObject request = new JSONObject(body);
        if (!"gemini".equals(format) && !data.getString("model").equals(request.getString("model")))
            throw new GeneralSecurityException();
        String key = data.getString("secret");
        // The browser can check common token shapes. Only Android knows the
        // exact saved key, so guard against pasting it into either input here.
        if ("gemini".equals(format)) {
            JSONArray contents = request.getJSONArray("contents");
            for (int i = 0; i < contents.length(); i++) {
                JSONArray parts = contents.getJSONObject(i).getJSONArray("parts");
                for (int j = 0; j < parts.length(); j++) {
                    checkText(parts.getJSONObject(j).getString("text"), key);
                }
            }
        } else {
            JSONArray messages = request.getJSONArray("messages");
            for (int i = 0; i < messages.length(); i++) {
                JSONObject message = messages.getJSONObject(i);
                if ("user".equals(message.getString("role"))) checkText(message.getString("content"), key);
            }
        }
        return key;
    }

    private static void checkText(String text, String key) throws GeneralSecurityException {
        String normalized = Normalizer.normalize(text, Normalizer.Form.NFKC).replaceAll("[\\u200B-\\u200D\\uFEFF]", "");
        if (text.contains(key) || normalized.contains(key)) throw new GeneralSecurityException();
    }

    synchronized void clear() throws IOException, GeneralSecurityException {
        KeyStore store = keyStore();
        if (store.containsAlias(ALIAS)) store.deleteEntry(ALIAS);
        Files.deleteIfExists(record.toPath());
        Files.deleteIfExists(new File(record.getParentFile(), "provider-v1.tmp").toPath());
    }
}
