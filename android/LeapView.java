package cn.yubai.ledger.community;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Choreographer;
import android.view.Gravity;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.widget.FrameLayout;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.BufferUnderflowException;
import java.nio.ByteBuffer;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;

// Native first paint, independent of WebView. All outlines and easing come from the supplied Canvas animation.
final class LeapView extends FrameLayout implements SurfaceHolder.Callback {
    // The supplied 1080 x 2400 timeline stays in its original coordinates. The
    // bounds test samples every frame, including the leap and the lettering.
    private static final int PLANE_W=648, PLANE_H=696;
    private static final int PAPER = 0xfffffbf5;
    private static final int FPS = 120, DURATION = 1500, LAST = DURATION * FPS / 1000;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Runnable prepareLanding, done;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final SurfaceView plane;
    private final Object surfaceLock = new Object();
    private final HandlerThread video;
    private final Handler drawing;
    private volatile Draw[][] frames;
    private volatile boolean skip, disposed;
    private boolean reported, valid;
    private volatile float fit;
    private long start = -1, lastCommit;
    private int count, maxGap;
    private boolean queued, complete, requestedLanding;

    private static final class Draw {
        final int color;
        final Path fill, clip;
        Draw(int color, Path fill, Path clip) {
            this.color = color;
            this.fill = fill;
            this.clip = clip;
        }
    }

    LeapView(Context context, Executor executor, Runnable prepareLanding, Runnable done) {
        super(context);
        this.prepareLanding = prepareLanding;
        this.done = done;
        setBackgroundColor(PAPER);
        setContentDescription("鱼白，给生活留点余。点按跳过开屏");
        setOnClickListener(v -> skip());
        skip = !android.animation.ValueAnimator.areAnimatorsEnabled();
        if (skip) {
            // Short-circuit when system animations are disabled: avoid spawning a thread or parsing leap.bin.
            plane = null;
            video = null;
            drawing = null;
            ui.post(this::finish);
            return;
        }
        plane = new SurfaceView(context);
        plane.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
        // Composite only the artwork over the single full-window paper layer.
        // An opaque RGBX plane can be color-converted separately by the device.
        plane.getHolder().setFormat(android.graphics.PixelFormat.TRANSLUCENT);
        plane.setZOrderOnTop(true);
        plane.getHolder().addCallback(this);
        addView(plane, new LayoutParams(1, 1, Gravity.CENTER));
        video = new HandlerThread("YubaiLeap");
        video.start();
        drawing = new Handler(video.getLooper());
        final Context appContext = context.getApplicationContext();
        try {
            executor.execute(() -> {
                if (disposed || skip) return;
                try {
                    Draw[][] loaded = readArtwork(appContext);
                    if (loaded == null || disposed) return;
                    frames = loaded;
                    requestFrame();
                } catch (IOException | RuntimeException e) {
                    Log.e("YuBai", "Cannot load bundled Leap animation", e);
                    ui.post(() -> {
                        if (disposed) return;
                        android.widget.Toast.makeText(appContext, "开屏资源异常，请重新安装完整更新包", android.widget.Toast.LENGTH_LONG).show();
                        skip();
                    });
                }
            });
        } catch (RejectedExecutionException e) {
            ui.post(this::skip);
        }
    }

    @Override protected void onMeasure(int width, int height) {
        super.onMeasure(width, height);
        if (plane == null) return;
        int w = getMeasuredWidth(), h = getMeasuredHeight();
        fit = Math.min(w / 1080f, h / 2400f);
        // Keep both centers on the same half pixel, also in odd-sized windows.
        int pw = (Math.round(PLANE_W * fit) & ~1) + (w & 1);
        int ph = (Math.round(PLANE_H * fit) & ~1) + (h & 1);
        plane.measure(MeasureSpec.makeMeasureSpec(pw, MeasureSpec.EXACTLY),
                      MeasureSpec.makeMeasureSpec(ph, MeasureSpec.EXACTLY));
    }

    private Draw[][] readArtwork(Context appContext) throws IOException {
        byte[] raw;
        try (InputStream in = appContext.getAssets().open("leap.bin")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream(300 * 1024);
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) {
                if (disposed) return null;
                out.write(buf, 0, n);
            }
            raw = out.toByteArray();
        }
        try {
            ByteBuffer in = ByteBuffer.wrap(raw); // Big-endian by default, matching YBL1 format.
            if (in.getInt() != 0x59424c31
                || (in.getShort() & 0xffff) != FPS
                || (in.getShort() & 0xffff) != DURATION
                || (in.getShort() & 0xffff) != LAST + 1) {
                throw new IOException("Unexpected Leap timeline");
            }
            Path[] paths = new Path[in.getShort() & 0xffff];
            for (int i = 0; i < paths.length; i++) {
                if (disposed) return null;
                Path path = new Path();
                for (int n = in.getShort() & 0xffff; n > 0; n--) {
                    switch (in.get() & 0xff) {
                        case 0: path.moveTo(in.getFloat(), in.getFloat()); break;
                        case 1: path.lineTo(in.getFloat(), in.getFloat()); break;
                        case 2: path.quadTo(in.getFloat(), in.getFloat(), in.getFloat(), in.getFloat()); break;
                        case 3: path.cubicTo(in.getFloat(), in.getFloat(), in.getFloat(), in.getFloat(), in.getFloat(), in.getFloat()); break;
                        case 4: path.close(); break;
                        case 5: path.addCircle(in.getFloat(), in.getFloat(), in.getFloat(), Path.Direction.CW); break;
                        default: throw new IOException("Invalid Leap path");
                    }
                }
                paths[i] = path;
            }
            Draw[][] art = new Draw[LAST + 1][];
            for (int i = 0; i < art.length; i++) {
                if (disposed) return null;
                Draw[] frame = new Draw[in.get() & 0xff];
                for (int j = 0; j < frame.length; j++) {
                    int color = in.getInt();
                    int p = in.getShort() & 0xffff;
                    int c = in.getShort() & 0xffff;
                    if (p >= paths.length || (c != 65535 && c >= paths.length))
                        throw new IOException("Invalid Leap outline index");
                    frame[j] = new Draw(color, paths[p], c == 65535 ? null : paths[c]);
                }
                art[i] = frame;
            }
            if (in.hasRemaining()) throw new IOException("Unexpected Leap data");
            return art;
        } catch (BufferUnderflowException e) {
            throw new IOException("Truncated Leap data", e);
        }
    }

    private void finish() {
        if (disposed || reported) return;
        reported = true;
        done.run();
    }

    void skip() {
        if (disposed || skip) return;
        skip = true;
        // The final frame can outlive playback while the WebView loads.
        if (reported) done.run();
        else finish();
    }

    boolean skipped() { return skip; }

    void release() {
        if (disposed) return;
        disposed = true;
        synchronized (surfaceLock) { valid = false; }
        ui.removeCallbacksAndMessages(null);
        if (drawing != null) drawing.removeCallbacksAndMessages(null);
        if (video != null) video.quitSafely();
    }

    @Override public void surfaceCreated(SurfaceHolder holder) {
        synchronized (surfaceLock) {
            if (disposed) return;
            valid = true;
            final Canvas first = holder.lockCanvas();
            if (first != null) {
                try { first.drawColor(android.graphics.Color.TRANSPARENT, android.graphics.PorterDuff.Mode.CLEAR); } finally { holder.unlockCanvasAndPost(first); }
            }
        }
        requestFrame();
    }

    @Override public void surfaceChanged(SurfaceHolder holder, int format, int w, int h) {
        requestFrame();
    }

    @Override public void surfaceDestroyed(SurfaceHolder holder) {
        // Wait for the current buffer (if any) and never acquire another one
        // until the holder explicitly reports the next valid surface.
        synchronized (surfaceLock) { valid = false; }
    }

    @Override protected void onDetachedFromWindow() {
        release();
        super.onDetachedFromWindow();
    }

    private void requestFrame() {
        if (disposed || frames == null || drawing == null) return;
        drawing.post(this::enqueue);
    }

    private void enqueue() {
        if (queued || disposed || complete || frames == null) return;
        queued = true;
        Choreographer.getInstance().postFrameCallback(this::drawFrame);
    }

    // Software rasterization of a small independent plane does not queue
    // behind Chromium's first OpenGL shader and texture submissions.
    private void drawFrame(long nanos) {
        queued = false;
        if (disposed || complete || plane == null) return;
        final long now = nanos / 1000000L;
        long elapsed;
        synchronized (surfaceLock) {
            if (!valid || disposed) return;
            final SurfaceHolder holder = plane.getHolder();
            final Canvas canvas = holder.lockCanvas();
            if (canvas == null) { enqueue(); return; }
            try {
                if (start < 0) start = now;
                elapsed = skip ? DURATION : Math.min(DURATION, Math.max(0, now - start));
                canvas.drawColor(android.graphics.Color.TRANSPARENT, android.graphics.PorterDuff.Mode.CLEAR);
                drawArt(canvas, (int) ((elapsed * FPS + 500) / 1000), fit);
            } finally {
                holder.unlockCanvasAndPost(canvas);
            }
        }
        final long stamp = SystemClock.uptimeMillis();
        if (count++ > 0) maxGap = Math.max(maxGap, (int) (stamp - lastCommit));
        // Launch the document immediately, but don't let its first visible
        // draw monopolize the UI thread when a skip is most likely. Tie
        // handoff to actual playback, leaving its last fifth for composition.
        if (!requestedLanding && elapsed >= DURATION * 4 / 5) {
            requestedLanding = true;
            ui.post(() -> { if (!disposed) prepareLanding.run(); });
        }
        lastCommit = stamp;
        if (elapsed < DURATION) { enqueue(); return; }
        complete = true;
        if (Log.isLoggable("YuBaiLeap", Log.DEBUG))
            Log.d("YuBaiLeap", "buffers=" + count + " spanMs=" + (stamp - start) + " maxGapMs=" + maxGap + " skipped=" + skip);
        ui.post(this::finish);
    }

    private void drawArt(Canvas canvas, int index, float scale) {
        canvas.save();
        canvas.translate((canvas.getWidth() - 1080 * scale) / 2f, (canvas.getHeight() - 2400 * scale) / 2f);
        canvas.scale(scale, scale);
        for (Draw draw : frames[index]) {
            paint.setColor(draw.color);
            if (draw.clip != null) { canvas.save(); canvas.clipPath(draw.clip); }
            canvas.drawPath(draw.fill, paint);
            if (draw.clip != null) canvas.restore();
        }
        canvas.restore();
    }
}
