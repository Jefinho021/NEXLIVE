const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const javaDir = path.join(root, 'android/app/src/main/java/com/nexlive/app');
fs.mkdirSync(javaDir, { recursive: true });
fs.writeFileSync(path.join(javaDir, 'MainActivity.java'), `package com.nexlive.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(NexCapturePlugin.class);
    super.onCreate(savedInstanceState);
  }
}
`);
fs.writeFileSync(path.join(javaDir, 'NexCapturePlugin.java'), `package com.nexlive.app;

import android.app.Activity;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import androidx.activity.result.ActivityResult;

@CapacitorPlugin(name = "NexCapture", permissions = {
  @Permission(alias = "camera", strings = { android.Manifest.permission.CAMERA }),
  @Permission(alias = "microphone", strings = { android.Manifest.permission.RECORD_AUDIO }),
  @Permission(alias = "notifications", strings = { android.Manifest.permission.POST_NOTIFICATIONS })
})
public class NexCapturePlugin extends Plugin {
  private int projectionResultCode = Activity.RESULT_CANCELED;
  private Intent projectionData;

  @PluginMethod
  public void requestCapturePermission(PluginCall call) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) {
      call.reject("Captura nativa exige Android 5.0 ou superior."); return;
    }
    MediaProjectionManager manager = (MediaProjectionManager) getContext().getSystemService(Activity.MEDIA_PROJECTION_SERVICE);
    startActivityForResult(call, manager.createScreenCaptureIntent(), "handleProjectionPermission");
  }

  @ActivityCallback
  private void handleProjectionPermission(PluginCall call, ActivityResult result) {
    if (result == null || result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
      call.reject("Permissão de captura de tela não concedida."); return;
    }
    projectionResultCode = result.getResultCode();
    projectionData = result.getData();
    JSObject response = new JSObject();
    response.put("granted", true);
    call.resolve(response);
  }

  @PluginMethod
  public void startCapture(PluginCall call) {
    if (projectionData == null || projectionResultCode != Activity.RESULT_OK) {
      call.reject("Primeiro solicite a permissão de captura."); return;
    }
    Intent service = new Intent(getContext(), NexCaptureService.class);
    service.setAction(NexCaptureService.ACTION_START);
    service.putExtra(NexCaptureService.EXTRA_RESULT_CODE, projectionResultCode);
    service.putExtra(NexCaptureService.EXTRA_RESULT_DATA, projectionData);
    service.putExtra(NexCaptureService.EXTRA_AUDIO, call.getBoolean("audioEnabled", false));
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) getContext().startForegroundService(service);
      else getContext().startService(service);
      JSObject response = new JSObject();
      response.put("started", true);
      response.put("message", "Captura nativa iniciada. O vídeo será salvo na pasta privada do NEXLIVE.");
      call.resolve(response);
    } catch (Exception e) { call.reject("Não foi possível iniciar a captura nativa: " + e.getMessage()); }
  }

  @PluginMethod
  public void stopCapture(PluginCall call) {
    String path = NexCaptureService.stopActiveCapture();
    projectionData = null;
    projectionResultCode = Activity.RESULT_CANCELED;
    JSObject response = new JSObject();
    response.put("stopped", path != null);
    if (path != null) {
      response.put("filePath", path);
      String galleryUri = NexCaptureService.copyToGallery(getContext(), path);
      if (galleryUri != null) response.put("galleryUri", galleryUri);
    }
    call.resolve(response);
  }
}
`);
fs.writeFileSync(path.join(javaDir, 'NexCaptureService.java'), `package com.nexlive.app;

import android.app.*;
import android.content.*;
import android.content.ContentValues;
import android.provider.MediaStore;
import java.io.*;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.MediaRecorder;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.*;
import android.util.DisplayMetrics;
import android.view.WindowManager;
import java.io.File;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class NexCaptureService extends Service {
  public static final String ACTION_START = "com.nexlive.app.NEX_CAPTURE_START";
  public static final String EXTRA_RESULT_CODE = "resultCode";
  public static final String EXTRA_RESULT_DATA = "resultData";
  public static final String EXTRA_AUDIO = "audioEnabled";
  private static volatile NexCaptureService active;
  private MediaProjection projection;
  private VirtualDisplay virtualDisplay;
  private MediaRecorder recorder;
  private String outputPath;
  private boolean audioEnabled;

  @Override public void onCreate() { super.onCreate(); active = this; }

  @Override public int onStartCommand(Intent intent, int flags, int startId) {
    if (intent == null || !ACTION_START.equals(intent.getAction())) return START_NOT_STICKY;
    createNotificationChannel();
    Notification notification = new Notification.Builder(this, "nexlive_capture")
      .setContentTitle("NEXLIVE está capturando a tela")
      .setContentText("A captura continua enquanto esta notificação estiver ativa.")
      .setSmallIcon(android.R.drawable.presence_video_online)
      .setOngoing(true).build();
    audioEnabled = intent.getBooleanExtra(EXTRA_AUDIO, false);
    if (Build.VERSION.SDK_INT >= 29) {
      int foregroundTypes = android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
      if (audioEnabled && Build.VERSION.SDK_INT >= 30) foregroundTypes |= android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
      startForeground(4102, notification, foregroundTypes);
    } else { startForeground(4102, notification); }
    try {
      int resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED);
      Intent data = intent.getParcelableExtra(EXTRA_RESULT_DATA);
      MediaProjectionManager manager = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
      projection = manager.getMediaProjection(resultCode, data);
      startRecorder();
    } catch (Exception e) {
      android.util.Log.e("NEXLIVE", "Falha ao iniciar captura", e);
      stopSelf();
    }
    return START_NOT_STICKY;
  }

  private void startRecorder() throws Exception {
    DisplayMetrics metrics = new DisplayMetrics();
    WindowManager wm = (WindowManager) getSystemService(WINDOW_SERVICE);
    if (Build.VERSION.SDK_INT >= 30) {
      android.view.Display display = getDisplay();
      if (display != null) display.getRealMetrics(metrics);
      else wm.getDefaultDisplay().getRealMetrics(metrics);
    } else { wm.getDefaultDisplay().getRealMetrics(metrics); }
    int width = Math.max(2, metrics.widthPixels & ~1);
    int height = Math.max(2, metrics.heightPixels & ~1);
    int density = metrics.densityDpi;
    File dir = new File(getExternalFilesDir(android.os.Environment.DIRECTORY_MOVIES), "NEXLIVE");
    if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("Não foi possível criar a pasta de gravações.");
    String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date());
    File file = new File(dir, "NEXLIVE-" + stamp + ".mp4");
    outputPath = file.getAbsolutePath();

    recorder = new MediaRecorder();
    recorder.setVideoSource(MediaRecorder.VideoSource.SURFACE);
    if (audioEnabled) recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
    recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
    recorder.setOutputFile(outputPath);
    recorder.setVideoEncoder(MediaRecorder.VideoEncoder.H264);
    recorder.setVideoSize(width, height);
    recorder.setVideoFrameRate(30);
    recorder.setVideoEncodingBitRate(5_000_000);
    if (audioEnabled) {
      recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
      recorder.setAudioChannels(1);
      recorder.setAudioSamplingRate(44100);
      recorder.setAudioEncodingBitRate(128000);
    }
    recorder.prepare();
    virtualDisplay = projection.createVirtualDisplay("NEXLIVE-Capture", width, height, density,
      DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, recorder.getSurface(), null, null);
    recorder.start();
  }

  private void createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= 26) {
      NotificationChannel channel = new NotificationChannel("nexlive_capture", "Captura NEXLIVE", NotificationManager.IMPORTANCE_LOW);
      ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(channel);
    }
  }

  public static String stopActiveCapture() {
    NexCaptureService service = active;
    if (service == null) return null;
    String path = service.outputPath;
    service.stopRecording();
    return path;
  }

  private void stopRecording() {
    try { if (recorder != null) { recorder.stop(); } } catch (Exception e) { android.util.Log.w("NEXLIVE", "Gravação encerrada sem frames suficientes", e); }
    try { if (recorder != null) recorder.reset(); } catch (Exception ignored) {}
    try { if (recorder != null) recorder.release(); } catch (Exception ignored) {}
    recorder = null;
    try { if (virtualDisplay != null) virtualDisplay.release(); } catch (Exception ignored) {}
    virtualDisplay = null;
    try { if (projection != null) projection.stop(); } catch (Exception ignored) {}
    projection = null;
    stopForeground(true);
    stopSelf();
  }

  public static String copyToGallery(Context context, String sourcePath) {
    if (sourcePath == null || Build.VERSION.SDK_INT < 29) return null;
    File source = new File(sourcePath);
    if (!source.exists() || source.length() == 0) return null;
    ContentValues values = new ContentValues();
    values.put(MediaStore.Video.Media.DISPLAY_NAME, source.getName());
    values.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
    values.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/NEXLIVE");
    values.put(MediaStore.Video.Media.IS_PENDING, 1);
    android.net.Uri uri = context.getContentResolver().insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values);
    if (uri == null) return null;
    try (InputStream in = new FileInputStream(source);
         OutputStream out = context.getContentResolver().openOutputStream(uri)) {
      if (out == null) throw new IOException("Não foi possível abrir o arquivo da galeria.");
      byte[] buffer = new byte[8192]; int count;
      while ((count = in.read(buffer)) > 0) out.write(buffer, 0, count);
      ContentValues ready = new ContentValues(); ready.put(MediaStore.Video.Media.IS_PENDING, 0);
      context.getContentResolver().update(uri, ready, null, null);
      return uri.toString();
    } catch (Exception error) {
      context.getContentResolver().delete(uri, null, null);
      android.util.Log.e("NEXLIVE", "Falha ao copiar vídeo para a galeria", error);
      return null;
    }
  }

  @Override public void onDestroy() {
    if (recorder != null || projection != null) stopRecording();
    active = null;
    super.onDestroy();
  }
  @Override public android.os.IBinder onBind(Intent intent) { return null; }
}
`);

const manifestPath = path.join(root, 'android/app/src/main/AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf8');
const permissions = [
  '<uses-permission android:name="android.permission.INTERNET" />',
  '<uses-permission android:name="android.permission.CAMERA" />',
  '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
  '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />'
];
for (const p of permissions) if (!manifest.includes(p)) manifest = manifest.replace('</manifest>', '    ' + p + '\n</manifest>');
const service = '<service android:name=".NexCaptureService" android:exported="false" android:foregroundServiceType="mediaProjection|microphone" />';
if (!manifest.includes('NexCaptureService')) manifest = manifest.replace('</application>', '        ' + service + '\n    </application>');
fs.writeFileSync(manifestPath, manifest);

// RootEncoder: dependência nativa para transmissão RTMP/RTMPS (primeira etapa de integração).
const rootGradlePath = path.join(root, 'android/build.gradle');
let rootGradle = fs.readFileSync(rootGradlePath, 'utf8');
if (!rootGradle.includes('https://jitpack.io')) {
  const updatedRootGradle = rootGradle.replace(
    /allprojects\s*\{\s*repositories\s*\{/,
    match => match + "\n        maven { url 'https://jitpack.io' }"
  );
  if (updatedRootGradle === rootGradle) throw new Error('Bloco allprojects.repositories não encontrado em android/build.gradle');
  rootGradle = updatedRootGradle;
  fs.writeFileSync(rootGradlePath, rootGradle);
}
const appGradlePath = path.join(root, 'android/app/build.gradle');
let appGradle = fs.readFileSync(appGradlePath, 'utf8');
if (!appGradle.includes('com.github.pedroSG94.RootEncoder:library')) {
  const updatedAppGradle = appGradle.replace(
    /dependencies\s*\{/,
    match => match + "\n    implementation 'com.github.pedroSG94.RootEncoder:library:2.8.2'"
  );
  if (updatedAppGradle === appGradle) throw new Error('Bloco dependencies não encontrado em android/app/build.gradle');
  appGradle = updatedAppGradle;
  fs.writeFileSync(appGradlePath, appGradle);
}

console.log('NEXLIVE native MediaProjection plugin and RootEncoder dependency configured.');
