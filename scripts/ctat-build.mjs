#!/usr/bin/env node
/**
 * CTAT - Cubio to Android Translation
 * Translates the Cubio web codebase (dist/) into a native Android APK or AAB
 * via Capacitor + Gradle. Can be invoked directly from the terminal, via the
 * Express backend (/api/ctat/build), or as a standalone loopback bridge (--serve).
 *
 * Usage:
 *   node scripts/ctat-build.mjs --check
 *   node scripts/ctat-build.mjs --format=apk --mode=debug
 *   node scripts/ctat-build.mjs --format=aab --mode=release
 *   node scripts/ctat-build.mjs --format=both --mode=release
 *   node scripts/ctat-build.mjs --sync-only
 *   node scripts/ctat-build.mjs --serve   (loopback bridge on 127.0.0.1:4177)
 *
 * Optional release signing via local environment variables (never store secrets in files):
 *   CTAT_KEYSTORE_PATH
 *   CTAT_KEYSTORE_PASSWORD
 *   CTAT_KEY_ALIAS
 *   CTAT_KEY_PASSWORD
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';

const CWD = process.cwd();
const WORKSPACE_DIR = path.join(CWD, 'ctat-workspace');
const DEFAULT_CONFIG_PATH = path.join(CWD, 'ctat.config.json');
const REPORT_PATH = path.join(CWD, 'ctat-build-report.json');
const BRIDGE_HOST = '127.0.0.1';
const BRIDGE_PORT = Number(process.env.CTAT_PORT || 4177);

const DEFAULT_CONFIG = {
  appName: 'Cubio',
  appId: 'com.cubio.play',
  versionName: '7.0.0',
  versionCode: 70,
  targetFormat: 'apk', // 'apk' | 'aab' | 'both'
  buildMode: 'debug', // 'debug' | 'release'
  orientation: 'sensorLandscape', // 'sensorLandscape' | 'portrait' | 'unspecified'
  hardwareAccelerated: true,
  keepScreenOn: true,
  allowCleartext: true,
  webDir: 'dist',
  outputDir: 'public/downloads',
  copyRootDebugApk: true,
  backgroundColor: '#0f172a',
};

const VERSION_RE = /^[0-9]+(\.[0-9]+){0,3}(-[a-zA-Z0-9._-]+)?$/;

function parseArgs(argv) {
  const opts = {
    check: false,
    serve: false,
    syncOnly: false,
    configPath: DEFAULT_CONFIG_PATH,
    format: undefined,
    mode: undefined,
    outputDir: undefined,
    skipWebBuild: false,
  };
  for (const arg of argv) {
    if (arg === '--check') opts.check = true;
    else if (arg === '--serve') opts.serve = true;
    else if (arg === '--sync-only') opts.syncOnly = true;
    else if (arg === '--skip-web-build') opts.skipWebBuild = true;
    else if (arg.startsWith('--config=')) opts.configPath = path.resolve(CWD, arg.slice('--config='.length));
    else if (arg.startsWith('--format=')) opts.format = arg.slice('--format='.length).toLowerCase();
    else if (arg.startsWith('--mode=')) opts.mode = arg.slice('--mode='.length).toLowerCase();
    else if (arg.startsWith('--output-dir=')) opts.outputDir = arg.slice('--output-dir='.length);
  }
  return opts;
}

function sanitizeConfig(raw, overrides = {}) {
  const merged = { ...DEFAULT_CONFIG, ...(raw || {}) };
  if (overrides.format) merged.targetFormat = overrides.format;
  if (overrides.mode) merged.buildMode = overrides.mode;
  if (overrides.outputDir) merged.outputDir = overrides.outputDir;

  const appName = String(merged.appName || 'Cubio').replace(/[\r\n<>"]/g, '').trim().slice(0, 48) || 'Cubio';
  const appId = 'com.cubio.play';
  const versionName = VERSION_RE.test(String(merged.versionName || '')) ? String(merged.versionName) : '7.0.0';
  const parsedCode = Math.floor(Number(merged.versionCode));
  const versionCode = Number.isFinite(parsedCode) && parsedCode >= 1 ? parsedCode : 70;
  const targetFormat = ['apk', 'aab', 'both'].includes(merged.targetFormat) ? merged.targetFormat : 'apk';
  const buildMode = merged.buildMode === 'release' ? 'release' : 'debug';
  const orientation = ['sensorLandscape', 'portrait', 'unspecified'].includes(merged.orientation)
    ? merged.orientation
    : 'sensorLandscape';

  const rawOut = String(merged.outputDir || 'public/downloads').trim();
  const resolvedOut = path.resolve(CWD, rawOut);
  const outputDir = resolvedOut.startsWith(CWD) ? rawOut : 'public/downloads';

  return {
    appName,
    appId,
    versionName,
    versionCode,
    targetFormat,
    buildMode,
    orientation,
    hardwareAccelerated: Boolean(merged.hardwareAccelerated),
    keepScreenOn: Boolean(merged.keepScreenOn),
    allowCleartext: Boolean(merged.allowCleartext),
    webDir: 'dist',
    outputDir,
    copyRootDebugApk: Boolean(merged.copyRootDebugApk),
    backgroundColor: /^#[0-9a-fA-F]{6}$/.test(String(merged.backgroundColor || ''))
      ? String(merged.backgroundColor)
      : '#0f172a',
  };
}

function loadConfig(configPath, overrides) {
  if (fs.existsSync(configPath)) {
    try {
      const text = fs.readFileSync(configPath, 'utf8');
      return sanitizeConfig(JSON.parse(text), overrides);
    } catch (err) {
      throw new Error(`Could not parse ${configPath}: ${err.message}`);
    }
  }
  return sanitizeConfig({}, overrides);
}

function findCommand(cmd, args = ['--version']) {
  const res = spawnSync(cmd, args, {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    timeout: 8000,
  });
  if (res.error || res.status !== 0) return { ok: false, version: '' };
  const out = `${res.stdout || ''}\n${res.stderr || ''}`.trim().split('\n')[0] || 'found';
  return { ok: true, version: out.trim() };
}

function detectAndroidSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.platform === 'win32'
      ? path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk')
      : null,
    process.platform === 'darwin'
      ? path.join(os.homedir(), 'Library', 'Android', 'sdk')
      : null,
    path.join(os.homedir(), 'Android', 'Sdk'),
    '/usr/lib/android-sdk',
  ].filter(Boolean);

  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return null;
}

function detectJavaHome() {
  const candidates = [
    process.env.JAVA_HOME,
    '/usr/lib/jvm/java-21-openjdk-amd64',
    '/usr/lib/jvm/java-21-openjdk-arm64',
    '/usr/lib/jvm/java-17-openjdk-amd64',
    '/usr/lib/jvm/java-17-openjdk-arm64',
    '/usr/lib/jvm/default-java',
  ].filter(Boolean);

  for (const dir of candidates) {
    const binJava = path.join(dir, 'bin', process.platform === 'win32' ? 'java.exe' : 'java');
    if (fs.existsSync(binJava)) return dir;
  }

  if (process.platform !== 'win32') {
    const res = spawnSync('sh', ['-c', 'command -v java'], { encoding: 'utf8', timeout: 4000 });
    const javaBin = (res.stdout || '').trim();
    if (javaBin) {
      try {
        const real = fs.realpathSync(javaBin);
        return path.dirname(path.dirname(real));
      } catch {
        return path.dirname(path.dirname(javaBin));
      }
    }
  }

  return null;
}

function inspectEnvironment() {
  const nodeOk = Number(process.versions.node.split('.')[0]) >= 18;
  const npm = findCommand('npm', ['-v']);
  const java = findCommand('java', ['-version']);
  const sdkPath = detectAndroidSdk();
  const adbPath = sdkPath
    ? path.join(sdkPath, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb')
    : null;
  const adbOk = Boolean(adbPath && fs.existsSync(adbPath)) || findCommand('adb', ['version']).ok;
  const hasKeystore = Boolean(
    process.env.CTAT_KEYSTORE_PATH &&
      process.env.CTAT_KEYSTORE_PASSWORD &&
      process.env.CTAT_KEY_ALIAS &&
      fs.existsSync(process.env.CTAT_KEYSTORE_PATH)
  );
  const hasDist = fs.existsSync(path.join(CWD, 'dist', 'index.html'));
  const hasWorkspace = fs.existsSync(path.join(WORKSPACE_DIR, 'android'));

  return {
    platform: `${process.platform} (${os.arch()})`,
    node: { ok: nodeOk, version: process.version },
    npm,
    java,
    androidSdk: { ok: Boolean(sdkPath), path: sdkPath || '' },
    adb: { ok: adbOk },
    releaseSigningConfigured: hasKeystore,
    hasDist,
    hasWorkspace,
    readyForBuild: nodeOk && npm.ok && java.ok && Boolean(sdkPath),
  };
}

function runStep(cmd, args, cwd, log, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    log(`> ${cmd} ${args.join(' ')}`);
    const child = spawn(cmd, args, {
      cwd,
      env: { ...process.env, ...extraEnv },
      shell: process.platform === 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const makeLineFlusher = () => {
      let buf = '';
      return {
        push(chunk) {
          buf += String(chunk);
          const parts = buf.split(/\r?\n/);
          buf = parts.pop() || '';
          for (const line of parts) {
            if (line.trim()) log(line);
          }
        },
        flush() {
          if (buf.trim()) log(buf);
          buf = '';
        },
      };
    };
    const outBuf = makeLineFlusher();
    const errBuf = makeLineFlusher();
    child.stdout.on('data', (chunk) => outBuf.push(chunk));
    child.stderr.on('data', (chunk) => errBuf.push(chunk));
    let killedBySignal = false;
    const onStop = () => {
      killedBySignal = true;
      try {
        child.kill('SIGTERM');
      } catch {}
    };
    process.once('SIGTERM', onStop);
    process.once('SIGINT', onStop);
    child.on('error', (err) => {
      process.removeListener('SIGTERM', onStop);
      process.removeListener('SIGINT', onStop);
      reject(err);
    });
    child.on('close', (code) => {
      process.removeListener('SIGTERM', onStop);
      process.removeListener('SIGINT', onStop);
      outBuf.flush();
      errBuf.flush();
      if (code === 0) resolve();
      else if (killedBySignal) reject(new Error('Build cancelled.'));
      else reject(new Error(`Command exited with code ${code}: ${cmd} ${args.join(' ')}`));
    });
  });
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function isValidZipFile(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(4);
    const bytesRead = fs.readSync(fd, buf, 0, 4, 0);
    fs.closeSync(fd);
    return bytesRead === 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05) && (buf[3] === 0x04 || buf[3] === 0x06);
  } catch {
    return false;
  }
}

function resolveNextVersionCode(requestedCode) {
  const counterPath = path.join(WORKSPACE_DIR, 'ctat-version.json');
  let lastCode = 70;
  try {
    if (fs.existsSync(counterPath)) {
      const parsed = JSON.parse(fs.readFileSync(counterPath, 'utf8'));
      const n = Math.floor(Number(parsed?.lastVersionCode));
      if (Number.isFinite(n) && n >= 1) lastCode = n;
    }
  } catch {}
  const nextCode = Math.max(requestedCode, lastCode + 1);
  fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
  fs.writeFileSync(
    counterPath,
    JSON.stringify({ lastVersionCode: nextCode, updatedAt: new Date().toISOString() }, null, 2),
    'utf8'
  );
  return nextCode;
}

function stripPwaCacheAndStampBuild(wsWebDir, cfg, log) {
  // Remove PWA service worker files so Android WebView never serves stale cached JS after an APK update.
  const removed = [];
  for (const name of fs.readdirSync(wsWebDir)) {
    const low = name.toLowerCase();
    if (
      low === 'sw.js' ||
      low === 'registersw.js' ||
      low === 'manifest.webmanifest' ||
      (low.startsWith('workbox-') && low.endsWith('.js'))
    ) {
      fs.rmSync(path.join(wsWebDir, name), { force: true });
      removed.push(name);
    }
  }
  if (removed.length > 0) {
    log(`Stripped PWA cache files from APK bundle: ${removed.join(', ')}`);
  }

  const buildStamp = `v${cfg.versionName}-c${cfg.versionCode}-${Date.now()}`;
  fs.writeFileSync(
    path.join(wsWebDir, 'ctat-build-id.json'),
    JSON.stringify({ appId: cfg.appId, versionName: cfg.versionName, versionCode: cfg.versionCode, buildStamp }, null, 2),
    'utf8'
  );

  const indexPath = path.join(wsWebDir, 'index.html');
  if (fs.existsSync(indexPath)) {
    let html = fs.readFileSync(indexPath, 'utf8');
    const cleanupScript = `
<meta name="ctat-build" content="${buildStamp}" />
<script>
document.documentElement.classList.add('cubio-native-apk');
(function(){
  try {
    var stamp = ${JSON.stringify(buildStamp)};
    var prev = localStorage.getItem('__ctat_build_stamp__');
    var needsReload = false;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function(regs){
        if (regs && regs.length > 0) {
          Promise.all(regs.map(function(r){ return r.unregister(); })).then(function(){
            if ('caches' in window) {
              caches.keys().then(function(keys){ return Promise.all(keys.map(function(k){ return caches.delete(k); })); }).finally(function(){
                if (prev !== stamp) { localStorage.setItem('__ctat_build_stamp__', stamp); location.reload(); }
              });
            } else if (prev !== stamp) {
              localStorage.setItem('__ctat_build_stamp__', stamp);
              location.reload();
            }
          });
        } else if (prev !== stamp) {
          localStorage.setItem('__ctat_build_stamp__', stamp);
        }
      }).catch(function(){});
    } else if (prev !== stamp) {
      localStorage.setItem('__ctat_build_stamp__', stamp);
    }
    if (prev && prev !== stamp && 'caches' in window) {
      caches.keys().then(function(keys){ keys.forEach(function(k){ caches.delete(k); }); }).catch(function(){});
    }
  } catch (e) {}
})();
</script>`;
    if (!html.includes('__ctat_build_stamp__')) {
      html = html.includes('</head>')
        ? html.replace('</head>', `${cleanupScript}\n</head>`)
        : `${cleanupScript}\n${html}`;
      fs.writeFileSync(indexPath, html, 'utf8');
    }
  }
  log(`Stamped APK web bundle with build ID ${buildStamp}.`);
}

function patchMainActivityForCleanUpdates(androidDir, log) {
  const javaRoot = path.join(androidDir, 'app', 'src', 'main', 'java');
  if (!fs.existsSync(javaRoot)) return;
  const findMainActivity = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const hit = findMainActivity(full);
        if (hit) return hit;
      } else if (entry.name === 'MainActivity.java') {
        return full;
      }
    }
    return null;
  };
  const mainActivityPath = findMainActivity(javaRoot);
  if (!mainActivityPath) return;

  const pkgMatch = fs.readFileSync(mainActivityPath, 'utf8').match(/^package\s+([^;]+);/m);
  const pkgName = pkgMatch ? pkgMatch[1].trim() : 'com.cubio.play';
  const javaSrc = `package ${pkgName};

import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private void applyImmersiveFullscreen() {
        try {
            Window window = getWindow();
            if (window == null) return;
            WindowCompat.setDecorFitsSystemWindows(window, false);
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
            window.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
            window.addFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                WindowManager.LayoutParams lp = window.getAttributes();
                lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                window.setAttributes(lp);
            }
            View decor = window.getDecorView();
            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(window, decor);
            if (controller != null) {
                controller.setSystemBarsBehavior(
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
                controller.hide(WindowInsetsCompat.Type.systemBars());
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applyImmersiveFullscreen();
        try {
            if (this.bridge != null && this.bridge.getWebView() != null) {
                WebView webView = this.bridge.getWebView();
                webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
                webView.setVerticalScrollBarEnabled(false);
                webView.setHorizontalScrollBarEnabled(false);
                WebSettings settings = webView.getSettings();
                settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
                settings.setSupportZoom(false);
                settings.setBuiltInZoomControls(false);
                settings.setDisplayZoomControls(false);

                SharedPreferences prefs = getSharedPreferences("ctat_update_prefs", MODE_PRIVATE);
                int lastCode = prefs.getInt("last_version_code", -1);
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                int currentCode = Build.VERSION.SDK_INT >= 28
                    ? (int) info.getLongVersionCode()
                    : info.versionCode;
                if (currentCode != lastCode) {
                    webView.clearCache(true);
                    prefs.edit().putInt("last_version_code", currentCode).apply();
                }
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        applyImmersiveFullscreen();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveFullscreen();
        }
    }
}
`;
  fs.writeFileSync(mainActivityPath, javaSrc, 'utf8');
  log(`Patched ${path.basename(mainActivityPath)} for locked fullscreen + cache clear on updates.`);
}

function patchStylesXmlForFullscreen(androidDir, log) {
  const valuesDir = path.join(androidDir, 'app', 'src', 'main', 'res', 'values');
  if (!fs.existsSync(valuesDir)) return;
  const stylesPath = path.join(valuesDir, 'styles.xml');
  const stylesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.Light.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:windowFullscreen">true</item>
        <item name="android:windowContentOverlay">@null</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
        <item name="colorPrimary">#f97316</item>
        <item name="colorPrimaryDark">#291002</item>
        <item name="colorAccent">#f97316</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:windowFullscreen">true</item>
        <item name="android:windowContentOverlay">@null</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
        <item name="android:background">@null</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:windowFullscreen">true</item>
        <item name="android:windowContentOverlay">@null</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
        <item name="android:background">@drawable/splash</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`;
  fs.writeFileSync(stylesPath, stylesXml, 'utf8');
  log('Patched styles.xml for true NoActionBar fullscreen theme.');
}

function copyDirRecursive(src, dst) {
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'downloads') continue;
      copyDirRecursive(srcPath, dstPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function ensureStableDebugKeystore(log) {
  const stableKeystore = path.join(WORKSPACE_DIR, 'debug.keystore');
  if (fs.existsSync(stableKeystore)) return stableKeystore;

  fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
  const defaultDebugKeystore = path.join(os.homedir(), '.android', 'debug.keystore');
  if (fs.existsSync(defaultDebugKeystore)) {
    try {
      fs.copyFileSync(defaultDebugKeystore, stableKeystore);
      log('Saved existing debug keystore to ctat-workspace/debug.keystore for consistent future updates.');
      return stableKeystore;
    } catch {}
  }

  const keytoolRes = spawnSync(
    'keytool',
    [
      '-genkeypair',
      '-v',
      '-keystore',
      stableKeystore,
      '-storepass',
      'android',
      '-alias',
      'androiddebugkey',
      '-keypass',
      'android',
      '-keyalg',
      'RSA',
      '-keysize',
      '2048',
      '-validity',
      '10000',
      '-dname',
      'CN=Android Debug,O=Android,C=US',
    ],
    { encoding: 'utf8', shell: process.platform === 'win32', timeout: 15000 }
  );
  if (!keytoolRes.error && keytoolRes.status === 0 && fs.existsSync(stableKeystore)) {
    log('Generated persistent ctat-workspace/debug.keystore for consistent future updates.');
    return stableKeystore;
  }
  return null;
}

function patchBuildGradle(androidDir, cfg, log) {
  const gradlePath = path.join(androidDir, 'app', 'build.gradle');
  if (!fs.existsSync(gradlePath)) return;
  let content = fs.readFileSync(gradlePath, 'utf8');
  content = content.replace(/applicationId\s+"[^"]*"/, `applicationId "${cfg.appId}"`);
  content = content.replace(/versionCode\s+\d+/, `versionCode ${cfg.versionCode}`);
  content = content.replace(/versionName\s+"[^"]*"/, `versionName "${cfg.versionName}"`);

  // Skip re-compressing already-compressed media/binary assets so packageDebug finishes fast
  if (!content.includes('androidResources {') && !content.includes('noCompress')) {
    content = content.replace(
      /android\s*\{/,
      `android {\n    androidResources {\n        noCompress += ['mp4', 'webm', 'png', 'jpg', 'jpeg', 'webp', 'woff', 'woff2', 'wasm']\n    }`
    );
  }

  const hasReleaseSigning =
    cfg.buildMode === 'release' &&
    process.env.CTAT_KEYSTORE_PATH &&
    process.env.CTAT_KEYSTORE_PASSWORD &&
    process.env.CTAT_KEY_ALIAS &&
    fs.existsSync(process.env.CTAT_KEYSTORE_PATH);

  const stableDebugKeystore = ensureStableDebugKeystore(log);
  const debugSigningBlock = stableDebugKeystore
    ? `
        debug {
            storeFile file("../../debug.keystore")
            storePassword "android"
            keyAlias "androiddebugkey"
            keyPassword "android"
            enableV1Signing true
            enableV2Signing true
            enableV3Signing true
        }`
    : `
        debug {
            enableV1Signing true
            enableV2Signing true
            enableV3Signing true
        }`;

  const releaseSigningBlock = hasReleaseSigning
    ? `
        release {
            storeFile file(System.getenv("CTAT_KEYSTORE_PATH"))
            storePassword System.getenv("CTAT_KEYSTORE_PASSWORD")
            keyAlias System.getenv("CTAT_KEY_ALIAS")
            keyPassword System.getenv("CTAT_KEY_PASSWORD") ?: System.getenv("CTAT_KEYSTORE_PASSWORD")
            enableV1Signing true
            enableV2Signing true
            enableV3Signing true
        }`
    : '';

  if (!content.includes('signingConfigs {')) {
    const signingBlock = `\n    signingConfigs {${debugSigningBlock}${releaseSigningBlock}\n    }\n`;
    content = content.replace(/buildTypes\s*\{/, `${signingBlock}\n    buildTypes {`);
  }

  if (hasReleaseSigning && !content.includes('signingConfig signingConfigs.release')) {
    content = content.replace(
      /release\s*\{/,
      `release {\n            signingConfig signingConfigs.release`
    );
    log('Applied release signing configuration from local environment variables.');
  }

  if (stableDebugKeystore && !content.includes('signingConfig signingConfigs.debug')) {
    content = content.replace(
      /buildTypes\s*\{/,
      `buildTypes {\n        debug {\n            signingConfig signingConfigs.debug\n        }`
    );
  }

  fs.writeFileSync(gradlePath, content, 'utf8');
  log(`Patched build.gradle (${cfg.appId}, v${cfg.versionName} code ${cfg.versionCode}, v1/v2/v3 signing).`);
}

function patchManifest(androidDir, cfg, log) {
  const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
  if (!fs.existsSync(manifestPath)) return;
  let xml = fs.readFileSync(manifestPath, 'utf8');

  if (!xml.includes('android.permission.INTERNET')) {
    xml = xml.replace(
      '<application',
      '    <uses-permission android:name="android.permission.INTERNET" />\n\n    <application'
    );
  }
  if (cfg.hardwareAccelerated && !xml.includes('android:hardwareAccelerated=')) {
    xml = xml.replace('<application', '<application android:hardwareAccelerated="true"');
  }
  if (cfg.allowCleartext) {
    if (xml.includes('android:usesCleartextTraffic=')) {
      xml = xml.replace(/android:usesCleartextTraffic="[^"]*"/, 'android:usesCleartextTraffic="true"');
    } else {
      xml = xml.replace('<application', '<application android:usesCleartextTraffic="true"');
    }
  }
  if (cfg.orientation !== 'unspecified') {
    if (xml.includes('android:screenOrientation=')) {
      xml = xml.replace(
        /android:screenOrientation="[^"]*"/,
        `android:screenOrientation="${cfg.orientation}"`
      );
    } else {
      xml = xml.replace(
        'android:name=".MainActivity"',
        `android:name=".MainActivity"\n            android:screenOrientation="${cfg.orientation}"`
      );
    }
  }
  fs.writeFileSync(manifestPath, xml, 'utf8');
  log(`Patched AndroidManifest.xml (orientation=${cfg.orientation}, cleartext=${cfg.allowCleartext}).`);
}

function patchLocalProperties(androidDir, sdkPath) {
  if (!sdkPath) return;
  const escaped = sdkPath.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
  fs.writeFileSync(path.join(androidDir, 'local.properties'), `sdk.dir=${escaped}\n`, 'utf8');
}

function patchGradleWrapperToBin(androidDir, log) {
  const wrapperProps = path.join(androidDir, 'gradle', 'wrapper', 'gradle-wrapper.properties');
  if (!fs.existsSync(wrapperProps)) return;
  const text = fs.readFileSync(wrapperProps, 'utf8');
  if (text.includes('-all.zip')) {
    const updated = text.replace(/-all\.zip/g, '-bin.zip');
    fs.writeFileSync(wrapperProps, updated, 'utf8');
    log('Switched Gradle wrapper to -bin.zip for faster download and unpack.');
  }
}

function patchGradleProperties(androidDir, log) {
  const propsPath = path.join(androidDir, 'gradle.properties');
  const totalGb = os.totalmem() / (1024 * 1024 * 1024);
  const lowRam = totalGb <= 5.5;
  const jvmArgs = lowRam
    ? '-Xmx896m -XX:MaxMetaspaceSize=320m -XX:+UseG1GC -XX:TieredStopAtLevel=1 -XX:SoftRefLRUPolicyMSPerMB=50 -Dfile.encoding=UTF-8'
    : '-Xmx2048m -XX:MaxMetaspaceSize=512m -XX:+UseG1GC -Dfile.encoding=UTF-8';

  const overrides = new Map([
    ['org.gradle.jvmargs', jvmArgs],
    ['org.gradle.daemon', lowRam ? 'false' : 'true'],
    ['org.gradle.caching', 'true'],
    ['org.gradle.configureondemand', 'true'],
    ['org.gradle.parallel', lowRam ? 'false' : 'true'],
    ['org.gradle.workers.max', lowRam ? '1' : '4'],
    ['org.gradle.vfs.watch', 'false'],
    ['kotlin.compiler.execution.strategy', 'in-process'],
    ['android.useAndroidX', 'true'],
    ['android.enableR8.fullMode', 'false'],
  ]);

  let lines = [];
  if (fs.existsSync(propsPath)) {
    lines = fs.readFileSync(propsPath, 'utf8').split(/\r?\n/);
  }

  const seen = new Set();
  const nextLines = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return line;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) return line;
    const key = trimmed.slice(0, eqIdx).trim();
    if (overrides.has(key)) {
      seen.add(key);
      return `${key}=${overrides.get(key)}`;
    }
    return line;
  });

  for (const [key, val] of overrides.entries()) {
    if (!seen.has(key)) nextLines.push(`${key}=${val}`);
  }

  fs.writeFileSync(propsPath, `${nextLines.join('\n').trimEnd()}\n`, 'utf8');
  log(
    lowRam
      ? `Tuned gradle.properties for low-RAM host (${totalGb.toFixed(1)} GB): -Xmx896m, 1 worker, build-cache.`
      : `Tuned gradle.properties for host (${totalGb.toFixed(1)} GB): -Xmx2048m, parallel + daemon + build-cache.`
  );
}

function getInstalledCapacitorAndroidMajor() {
  const pkgPath = path.join(WORKSPACE_DIR, 'node_modules', '@capacitor', 'android', 'package.json');
  if (!fs.existsSync(pkgPath)) return null;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const major = Number(String(pkg.version || '').split('.')[0]);
    return Number.isFinite(major) ? major : null;
  } catch {
    return null;
  }
}

function resizePngIcon(srcPath, dstPath, size, tool) {
  if (tool === 'convert') {
    const res = spawnSync(
      'convert',
      [srcPath, '-resize', `${size}x${size}`, '-background', 'none', '-gravity', 'center', '-extent', `${size}x${size}`, `PNG32:${dstPath}`],
      { encoding: 'utf8', shell: process.platform === 'win32', timeout: 10000 }
    );
    if (!res.error && res.status === 0 && fs.existsSync(dstPath)) return true;
  }
  if (tool === 'ffmpeg') {
    const res = spawnSync(
      'ffmpeg',
      ['-y', '-i', srcPath, '-vf', `scale=${size}:${size}:flags=lanczos`, '-frames:v', '1', dstPath],
      { encoding: 'utf8', shell: process.platform === 'win32', timeout: 10000 }
    );
    if (!res.error && res.status === 0 && fs.existsSync(dstPath)) return true;
  }
  fs.copyFileSync(srcPath, dstPath);
  return false;
}

function copyAppIconIfAvailable(androidDir, log) {
  const legacySrc = [
    path.join(CWD, 'public', 'pwa-512x512.png'),
    path.join(CWD, 'public', 'pwa-192x192.png'),
    path.join(CWD, 'public', 'apple-touch-icon.png'),
  ].find((p) => fs.existsSync(p));
  const maskableSrc = [
    path.join(CWD, 'public', 'pwa-maskable-512x512.png'),
    legacySrc,
  ].find((p) => p && fs.existsSync(p));

  if (!legacySrc || !maskableSrc) return;

  const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
  const hasConvert = findCommand('convert', ['-version']).ok;
  const hasFfmpeg = !hasConvert && findCommand('ffmpeg', ['-version']).ok;
  const tool = hasConvert ? 'convert' : hasFfmpeg ? 'ffmpeg' : null;

  const densities = [
    { dir: 'mipmap-mdpi', legacy: 48, fg: 108 },
    { dir: 'mipmap-hdpi', legacy: 72, fg: 162 },
    { dir: 'mipmap-xhdpi', legacy: 96, fg: 216 },
    { dir: 'mipmap-xxhdpi', legacy: 144, fg: 324 },
    { dir: 'mipmap-xxxhdpi', legacy: 192, fg: 432 },
  ];

  // Remove conflicting Capacitor template vector icons so Android renders Cubio's real PNG icon.
  for (const rel of [
    'drawable/ic_launcher_background.xml',
    'drawable/cubio_icon_source.png',
    'drawable-v24/ic_launcher_foreground.xml',
  ]) {
    const target = path.join(resDir, rel);
    if (fs.existsSync(target)) {
      fs.rmSync(target, { force: true });
    }
  }

  for (const d of densities) {
    const outDir = path.join(resDir, d.dir);
    fs.mkdirSync(outDir, { recursive: true });
    resizePngIcon(legacySrc, path.join(outDir, 'ic_launcher.png'), d.legacy, tool);
    resizePngIcon(legacySrc, path.join(outDir, 'ic_launcher_round.png'), d.legacy, tool);
    resizePngIcon(maskableSrc, path.join(outDir, 'ic_launcher_foreground.png'), d.fg, tool);
  }

  const valuesDir = path.join(resDir, 'values');
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.writeFileSync(
    path.join(valuesDir, 'ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0c0615</color>\n</resources>\n`,
    'utf8'
  );

  const anydpiDir = path.join(resDir, 'mipmap-anydpi-v26');
  fs.mkdirSync(anydpiDir, { recursive: true });
  const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n`;
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');

  log(`Generated Cubio Android launcher icons across all mipmap densities (source=${path.basename(legacySrc)}, tool=${tool || 'copy'}).`);
}

async function executeCtatBuild(cfg, opts, log) {
  const env = inspectEnvironment();
  if (!env.node.ok) throw new Error(`Node.js 18+ required (found ${env.node.version}).`);
  if (!env.npm.ok) throw new Error('npm was not found on PATH.');

  if (!opts.syncOnly && !env.java.ok) {
    throw new Error('Java JDK 17+ was not found on this host. Install Android Studio or OpenJDK 17.');
  }
  if (!opts.syncOnly && !env.androidSdk.ok) {
    throw new Error('Android SDK not found on this host. Set ANDROID_HOME or install Android Studio SDK.');
  }

  log(`CTAT starting (${cfg.targetFormat.toUpperCase()} / ${cfg.buildMode}) for ${cfg.appName} v${cfg.versionName}...`);

  const distDir = path.join(CWD, 'dist');
  const distExists = fs.existsSync(path.join(distDir, 'index.html'));

  if (opts.skipWebBuild && distExists) {
    log('Step 1/5: Reusing existing dist/ bundle (fast rebuild).');
  } else if (fs.existsSync(path.join(CWD, 'package.json'))) {
    log('Step 1/5: Building web bundle (npm run build)...');
    await runStep('npm', ['run', 'build'], CWD, log);
  } else {
    throw new Error('Run CTAT from the root of the Cubio repository (package.json not found).');
  }

  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('Build completed without dist/index.html.');
  }

  log('Step 2/5: Staging web assets inside ctat-workspace/...');
  fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
  const wsPkgPath = path.join(WORKSPACE_DIR, 'package.json');
  if (!fs.existsSync(wsPkgPath)) {
    fs.writeFileSync(
      wsPkgPath,
      JSON.stringify(
        {
          name: 'cubio-ctat-workspace',
          private: true,
          version: cfg.versionName,
        },
        null,
        2
      ),
      'utf8'
    );
  }

  const nextVersionCode = resolveNextVersionCode(cfg.versionCode);
  cfg.versionCode = nextVersionCode;
  log(`Using Android versionCode=${cfg.versionCode} (auto-incremented so updates always apply cleanly).`);

  const wsWebDir = path.join(WORKSPACE_DIR, 'www');
  copyDirRecursive(distDir, wsWebDir);
  stripPwaCacheAndStampBuild(wsWebDir, cfg, log);

  const capConfig = {
    appId: cfg.appId,
    appName: cfg.appName,
    webDir: 'www',
    bundledWebRuntime: false,
    backgroundColor: cfg.backgroundColor,
    android: {
      allowMixedContent: cfg.allowCleartext,
      captureInput: false,
      webContentsDebuggingEnabled: cfg.buildMode === 'debug',
    },
    server: {
      androidScheme: 'https',
      cleartext: cfg.allowCleartext,
    },
  };
  fs.writeFileSync(
    path.join(WORKSPACE_DIR, 'capacitor.config.json'),
    JSON.stringify(capConfig, null, 2),
    'utf8'
  );

  const installedCapMajor = getInstalledCapacitorAndroidMajor();
  const needsCapInstall = installedCapMajor !== 7;
  if (installedCapMajor !== null && installedCapMajor !== 7) {
    log(`Detected @capacitor/android v${installedCapMajor} (incompatible with Android SDK 35). Reinstalling Capacitor 7...`);
    fs.rmSync(path.join(WORKSPACE_DIR, 'node_modules'), { recursive: true, force: true });
    fs.rmSync(path.join(WORKSPACE_DIR, 'package-lock.json'), { force: true });
    fs.rmSync(path.join(WORKSPACE_DIR, 'android'), { recursive: true, force: true });
  }

  if (needsCapInstall) {
    log('Step 3/5: Installing Capacitor 7 Android bridge in ctat-workspace/...');
    await runStep(
      'npm',
      [
        'install',
        '--no-audit',
        '--no-fund',
        '--prefer-offline',
        '@capacitor/core@^7.6.0',
        '@capacitor/cli@^7.6.0',
        '@capacitor/android@^7.6.0',
      ],
      WORKSPACE_DIR,
      log
    );
  } else {
    log('Step 3/5: Capacitor 7 bridge already installed.');
  }

  const androidDir = path.join(WORKSPACE_DIR, 'android');
  const isNewAndroidProject = !fs.existsSync(androidDir);
  if (isNewAndroidProject) {
    log('Initializing Android project via Capacitor...');
    await runStep('npx', ['--yes', 'cap', 'add', 'android'], WORKSPACE_DIR, log);
    await runStep('npx', ['--yes', 'cap', 'sync', 'android'], WORKSPACE_DIR, log);
  } else {
    // Wipe previous web assets inside Android so zero old JS chunks survive an update.
    const androidPublicDir = path.join(androidDir, 'app', 'src', 'main', 'assets', 'public');
    fs.rmSync(androidPublicDir, { recursive: true, force: true });
    log('Copying fresh web assets into Android project (old assets cleared)...');
    await runStep('npx', ['--yes', 'cap', 'copy', 'android'], WORKSPACE_DIR, log);
  }

  log('Step 4/5: Applying CTAT Android config...');
  patchBuildGradle(androidDir, cfg, log);
  patchManifest(androidDir, cfg, log);
  patchMainActivityForCleanUpdates(androidDir, log);
  patchStylesXmlForFullscreen(androidDir, log);
  patchLocalProperties(androidDir, env.androidSdk.path);
  patchGradleWrapperToBin(androidDir, log);
  patchGradleProperties(androidDir, log);
  copyAppIconIfAvailable(androidDir, log);

  if (opts.syncOnly) {
    log('Sync-only complete. Open ctat-workspace/android in Android Studio to inspect or build.');
    return { ok: true, artifacts: [], reportPath: null };
  }

  log('Step 5/5: Compiling Android artifacts with Gradle (--no-daemon --build-cache --console=plain)...');
  const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
  if (process.platform !== 'win32') {
    const gradlewPath = path.join(androidDir, 'gradlew');
    if (fs.existsSync(gradlewPath)) {
      try {
        fs.chmodSync(gradlewPath, 0o755);
      } catch {}
    }
  }
  const tasks = [];
  if (cfg.targetFormat === 'apk' || cfg.targetFormat === 'both') {
    tasks.push(cfg.buildMode === 'release' ? 'assembleRelease' : 'assembleDebug');
  }
  if (cfg.targetFormat === 'aab' || cfg.targetFormat === 'both') {
    tasks.push(cfg.buildMode === 'release' ? 'bundleRelease' : 'bundleDebug');
  }

  const javaHome = detectJavaHome();
  const extraEnv = {
    GRADLE_OPTS: '-Dorg.gradle.daemon=false -Xmx128m',
  };
  if (env.androidSdk.path) {
    extraEnv.ANDROID_HOME = env.androidSdk.path;
    extraEnv.ANDROID_SDK_ROOT = env.androidSdk.path;
  }
  if (javaHome) {
    extraEnv.JAVA_HOME = javaHome;
    log(`Using JAVA_HOME=${javaHome}`);
  }
  const lowRam = os.totalmem() / (1024 * 1024 * 1024) <= 5.5;
  const gradleArgs = [
    ...tasks,
    ...(lowRam ? ['--no-daemon', '--no-watch-fs'] : []),
    '--build-cache',
    '--console=plain',
  ];
  await runStep(gradlew, gradleArgs, androidDir, log, extraEnv);

  const outDirAbs = path.join(CWD, cfg.outputDir);
  fs.mkdirSync(outDirAbs, { recursive: true });
  const artifacts = [];

  const apkDebug = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  const apkReleaseSigned = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  const apkReleaseUnsigned = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk');
  const aabRelease = path.join(androidDir, 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');
  const aabDebug = path.join(androidDir, 'app', 'build', 'outputs', 'bundle', 'debug', 'app-debug.aab');

  const recordArtifact = (srcPath, targetName, format) => {
    if (!fs.existsSync(srcPath)) return;
    if (!isValidZipFile(srcPath)) {
      throw new Error(`Built artifact ${targetName} failed ZIP/APK integrity verification.`);
    }
    const dstPath = path.join(outDirAbs, targetName);
    fs.copyFileSync(srcPath, dstPath);
    const stat = fs.statSync(dstPath);
    const sha256 = sha256File(dstPath);
    artifacts.push({
      format,
      mode: cfg.buildMode,
      fileName: targetName,
      outputPath: path.relative(CWD, dstPath),
      sizeBytes: stat.size,
      sha256,
      builtAt: new Date().toISOString(),
    });
    log(`Output ready: ${path.relative(CWD, dstPath)} (${(stat.size / (1024 * 1024)).toFixed(2)} MB, versionCode ${cfg.versionCode})`);
  };

  if (cfg.targetFormat === 'apk' || cfg.targetFormat === 'both') {
    if (cfg.buildMode === 'debug') {
      recordArtifact(apkDebug, 'Cubio-debug.apk', 'apk');
      if (cfg.copyRootDebugApk && fs.existsSync(apkDebug)) {
        fs.copyFileSync(apkDebug, path.join(CWD, 'Cubio-debug.apk'));
        log('Updated root Cubio-debug.apk copy.');
      }
    } else if (fs.existsSync(apkReleaseSigned)) {
      recordArtifact(apkReleaseSigned, `Cubio-v${cfg.versionName}-release.apk`, 'apk');
    } else {
      recordArtifact(apkReleaseUnsigned, `Cubio-v${cfg.versionName}-release-unsigned.apk`, 'apk');
    }
  }

  if (cfg.targetFormat === 'aab' || cfg.targetFormat === 'both') {
    if (cfg.buildMode === 'release') {
      recordArtifact(aabRelease, `Cubio-v${cfg.versionName}-release.aab`, 'aab');
    } else {
      recordArtifact(aabDebug, `Cubio-v${cfg.versionName}-debug.aab`, 'aab');
    }
  }

  const report = {
    tool: 'CTAT',
    toolName: 'Cubio to Android Translation',
    toolVersion: '1.0.0',
    appName: cfg.appName,
    appId: cfg.appId,
    versionName: cfg.versionName,
    versionCode: cfg.versionCode,
    targetFormat: cfg.targetFormat,
    buildMode: cfg.buildMode,
    completedAt: new Date().toISOString(),
    artifacts,
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), 'utf8');
  log(`Saved build report to ${path.relative(CWD, REPORT_PATH)}.`);
  return { ok: true, artifacts, report, reportPath: REPORT_PATH };
}

function isAllowedOrigin(origin) {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return true;
    if (u.hostname === 'cubioplay.com' || u.hostname.endsWith('.cubioplay.com')) return true;
    if (u.hostname.endsWith('.run.app')) return true;
    return false;
  } catch {
    return false;
  }
}

function startBridgeServer(initialConfig) {
  const state = {
    running: false,
    lastStatus: 'idle',
    logs: [],
    lastReport: null,
    lastError: null,
  };
  const pushLog = (line) => {
    const entry = `[${new Date().toLocaleTimeString()}] ${line}`;
    state.logs.push(entry);
    if (state.logs.length > 250) state.logs.splice(0, state.logs.length - 250);
    console.log(entry);
  };

  const server = http.createServer((req, res) => {
    const origin = req.headers.origin || '';
    if (isAllowedOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = (req.url || '').split('?')[0];
    const sendJson = (code, payload) => {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };

    if (req.method === 'GET' && url === '/health') {
      sendJson(200, { ok: true, tool: 'CTAT', env: inspectEnvironment() });
      return;
    }

    if (req.method === 'GET' && url === '/status') {
      sendJson(200, {
        ok: true,
        running: state.running,
        lastStatus: state.lastStatus,
        logs: state.logs.slice(-80),
        lastReport: state.lastReport,
        lastError: state.lastError,
        env: inspectEnvironment(),
      });
      return;
    }

    if (req.method === 'POST' && url === '/build') {
      if (state.running) {
        sendJson(409, { ok: false, error: 'A CTAT build is already running.' });
        return;
      }
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
        if (body.length > 32768) req.destroy();
      });
      req.on('end', () => {
        let parsed = {};
        try {
          parsed = body ? JSON.parse(body) : {};
        } catch {
          sendJson(400, { ok: false, error: 'Invalid JSON payload.' });
          return;
        }
        const cfg = sanitizeConfig({ ...initialConfig, ...(parsed.config || {}) });
        state.running = true;
        state.lastStatus = 'building';
        state.lastError = null;
        state.logs = [];
        sendJson(202, { ok: true, message: 'Build started on local machine.', config: cfg });

        executeCtatBuild(cfg, { syncOnly: Boolean(parsed.syncOnly) }, pushLog)
          .then((result) => {
            state.running = false;
            state.lastStatus = 'done';
            state.lastReport = result.report || null;
            pushLog('CTAT build finished successfully.');
          })
          .catch((err) => {
            state.running = false;
            state.lastStatus = 'error';
            state.lastError = err instanceof Error ? err.message : String(err);
            pushLog(`ERROR: ${state.lastError}`);
          });
      });
      return;
    }

    sendJson(404, { ok: false, error: 'Not found' });
  });

  server.listen(BRIDGE_PORT, BRIDGE_HOST, () => {
    console.log(`CTAT local bridge listening on http://${BRIDGE_HOST}:${BRIDGE_PORT}`);
    console.log('Open /monitor -> CTAT tab to check status or trigger APK/AAB builds.');
    console.log('Press Ctrl+C to stop.');
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const cfg = loadConfig(opts.configPath, opts);

  if (opts.check) {
    const env = inspectEnvironment();
    console.log(JSON.stringify(env, null, 2));
    process.exit(env.readyForBuild ? 0 : 1);
  }

  if (opts.serve) {
    startBridgeServer(cfg);
    return;
  }

  await executeCtatBuild(cfg, opts, (line) => console.log(line));
}

main().catch((err) => {
  console.error(`CTAT failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
