#!/usr/bin/env node
/**
 * CTLTA - Cubio Translation Layer to Android
 * Runs strictly on your local machine to translate the Cubio web codebase (dist/)
 * into a native Android APK or AAB via Capacitor + Gradle.
 *
 * Usage:
 *   node scripts/ctlta-build.mjs --check
 *   node scripts/ctlta-build.mjs --format=apk --mode=debug
 *   node scripts/ctlta-build.mjs --format=aab --mode=release
 *   node scripts/ctlta-build.mjs --format=both --mode=release
 *   node scripts/ctlta-build.mjs --update --format=apk --mode=debug
 *   node scripts/ctlta-build.mjs --serve   (starts loopback bridge on 127.0.0.1:4177 for /monitor)
 *
 * Optional release signing via local environment variables (never store secrets in files):
 *   CTLTA_KEYSTORE_PATH
 *   CTLTA_KEYSTORE_PASSWORD
 *   CTLTA_KEY_ALIAS
 *   CTLTA_KEY_PASSWORD
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';

const CWD = process.cwd();
const WORKSPACE_DIR = path.join(CWD, 'ctlta-workspace');
const DEFAULT_CONFIG_PATH = path.join(CWD, 'ctlta.config.json');
const REPORT_PATH = path.join(CWD, 'ctlta-build-report.json');
const BRIDGE_HOST = '127.0.0.1';
const BRIDGE_PORT = Number(process.env.CTLTA_PORT || 4177);

const DEFAULT_CONFIG = {
  appName: 'Cubio',
  appId: 'com.cubioplay.app',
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

const APP_ID_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,6}$/i;
const VERSION_RE = /^[0-9]+(\.[0-9]+){0,3}(-[a-zA-Z0-9._-]+)?$/;

function parseArgs(argv) {
  const opts = {
    check: false,
    serve: false,
    update: false,
    syncOnly: false,
    configPath: DEFAULT_CONFIG_PATH,
    format: undefined,
    mode: undefined,
    outputDir: undefined,
  };
  for (const arg of argv) {
    if (arg === '--check') opts.check = true;
    else if (arg === '--serve') opts.serve = true;
    else if (arg === '--update') opts.update = true;
    else if (arg === '--sync-only') opts.syncOnly = true;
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
  const appId = APP_ID_RE.test(String(merged.appId || '')) ? String(merged.appId) : 'com.cubioplay.app';
  const versionName = VERSION_RE.test(String(merged.versionName || '')) ? String(merged.versionName) : '7.0.0';
  const parsedCode = Math.floor(Number(merged.versionCode));
  const versionCode = Number.isFinite(parsedCode) && parsedCode >= 1 ? parsedCode : 70;
  const targetFormat = ['apk', 'aab', 'both'].includes(merged.targetFormat) ? merged.targetFormat : 'apk';
  const buildMode = merged.buildMode === 'release' ? 'release' : 'debug';
  const orientation = ['sensorLandscape', 'portrait', 'unspecified'].includes(merged.orientation)
    ? merged.orientation
    : 'sensorLandscape';

  // Ensure outputDir stays inside the project directory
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
    process.env.CTLTA_KEYSTORE_PATH &&
      process.env.CTLTA_KEYSTORE_PASSWORD &&
      process.env.CTLTA_KEY_ALIAS &&
      fs.existsSync(process.env.CTLTA_KEYSTORE_PATH)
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
    });
    child.stdout.on('data', (chunk) => {
      for (const line of String(chunk).split(/\r?\n/)) {
        if (line.trim()) log(line);
      }
    });
    child.stderr.on('data', (chunk) => {
      for (const line of String(chunk).split(/\r?\n/)) {
        if (line.trim()) log(line);
      }
    });
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Command exited with code ${code}: ${cmd} ${args.join(' ')}`));
    });
  });
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function copyDirRecursive(src, dst) {
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, dstPath);
    } else if (entry.isFile()) {
      // Avoid bundling huge downloads/APKs inside the Android WebView bundle
      if (srcPath.includes(`${path.sep}downloads${path.sep}`)) continue;
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function patchBuildGradle(androidDir, cfg, log) {
  const gradlePath = path.join(androidDir, 'app', 'build.gradle');
  if (!fs.existsSync(gradlePath)) return;
  let content = fs.readFileSync(gradlePath, 'utf8');
  content = content.replace(/applicationId\s+"[^"]*"/, `applicationId "${cfg.appId}"`);
  content = content.replace(/versionCode\s+\d+/, `versionCode ${cfg.versionCode}`);
  content = content.replace(/versionName\s+"[^"]*"/, `versionName "${cfg.versionName}"`);

  // Optional local signing block sourced strictly from environment variables
  if (
    cfg.buildMode === 'release' &&
    process.env.CTLTA_KEYSTORE_PATH &&
    process.env.CTLTA_KEYSTORE_PASSWORD &&
    process.env.CTLTA_KEY_ALIAS &&
    fs.existsSync(process.env.CTLTA_KEYSTORE_PATH)
  ) {
    if (!content.includes('signingConfigs {')) {
      const signingBlock = `
    signingConfigs {
        release {
            storeFile file(System.getenv("CTLTA_KEYSTORE_PATH"))
            storePassword System.getenv("CTLTA_KEYSTORE_PASSWORD")
            keyAlias System.getenv("CTLTA_KEY_ALIAS")
            keyPassword System.getenv("CTLTA_KEY_PASSWORD") ?: System.getenv("CTLTA_KEYSTORE_PASSWORD")
        }
    }
`;
      content = content.replace(/buildTypes\s*\{/, `${signingBlock}\n    buildTypes {`);
      content = content.replace(
        /release\s*\{/,
        `release {\n            signingConfig signingConfigs.release`
      );
      log('Applied release signing configuration from local environment variables.');
    }
  }

  fs.writeFileSync(gradlePath, content, 'utf8');
  log(`Patched build.gradle (${cfg.appId}, v${cfg.versionName} code ${cfg.versionCode}).`);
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

function copyAppIconIfAvailable(androidDir, log) {
  const candidates = [
    path.join(CWD, 'public', 'pwa-512x512.png'),
    path.join(CWD, 'public', 'pwa-192x192.png'),
    path.join(CWD, 'public', 'apple-touch-icon.png'),
  ];
  const srcIcon = candidates.find((p) => fs.existsSync(p));
  if (!srcIcon) return;
  const mipmapDir = path.join(androidDir, 'app', 'src', 'main', 'res', 'drawable');
  fs.mkdirSync(mipmapDir, { recursive: true });
  fs.copyFileSync(srcIcon, path.join(mipmapDir, 'cubio_icon_source.png'));
  log(`Copied icon source ${path.basename(srcIcon)} into Android drawable resources.`);
}

async function executeCtltaBuild(cfg, opts, log) {
  const env = inspectEnvironment();
  if (!env.node.ok) throw new Error(`Node.js 18+ required (found ${env.node.version}).`);
  if (!env.npm.ok) throw new Error('npm was not found on PATH.');

  if (!opts.syncOnly && !env.java.ok) {
    throw new Error('Java JDK 17+ was not found on PATH. Install Android Studio or OpenJDK 17.');
  }
  if (!opts.syncOnly && !env.androidSdk.ok) {
    throw new Error('Android SDK not found. Set ANDROID_HOME or install Android Studio SDK.');
  }

  log(`CTLTA starting (${cfg.targetFormat.toUpperCase()} / ${cfg.buildMode}) for ${cfg.appName} v${cfg.versionName}...`);

  // Step 1: Build the web app into dist/
  if (fs.existsSync(path.join(CWD, 'package.json'))) {
    log('Step 1/5: Building web bundle (npm run build)...');
    await runStep('npm', ['run', 'build'], CWD, log);
  } else {
    throw new Error('Run CTLTA from the root of the Cubio repository (package.json not found).');
  }

  const distDir = path.join(CWD, 'dist');
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('Build completed without dist/index.html.');
  }

  // Step 2: Prepare isolated ctlta-workspace/ so root package.json stays clean
  log('Step 2/5: Staging web assets inside ctlta-workspace/...');
  fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
  const wsPkgPath = path.join(WORKSPACE_DIR, 'package.json');
  if (!fs.existsSync(wsPkgPath)) {
    fs.writeFileSync(
      wsPkgPath,
      JSON.stringify(
        {
          name: 'cubio-ctlta-workspace',
          private: true,
          version: cfg.versionName,
        },
        null,
        2
      ),
      'utf8'
    );
  }

  const wsWebDir = path.join(WORKSPACE_DIR, 'www');
  copyDirRecursive(distDir, wsWebDir);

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

  // Step 3: Ensure Capacitor packages inside ctlta-workspace/
  const capAndroidDir = path.join(WORKSPACE_DIR, 'node_modules', '@capacitor', 'android');
  if (!fs.existsSync(capAndroidDir)) {
    log('Step 3/5: Installing Capacitor Android bridge in ctlta-workspace/...');
    await runStep(
      'npm',
      ['install', '--no-audit', '--no-fund', '@capacitor/core', '@capacitor/cli', '@capacitor/android'],
      WORKSPACE_DIR,
      log
    );
  } else {
    log('Step 3/5: Capacitor bridge already installed.');
  }

  const androidDir = path.join(WORKSPACE_DIR, 'android');
  if (!fs.existsSync(androidDir)) {
    log('Initializing Android project via Capacitor...');
    await runStep('npx', ['cap', 'add', 'android'], WORKSPACE_DIR, log);
  } else {
    log('Updating existing Android project via Capacitor sync...');
  }
  await runStep('npx', ['cap', 'sync', 'android'], WORKSPACE_DIR, log);

  // Step 4: Patch Gradle, Manifest, local.properties, and icon
  log('Step 4/5: Applying CTLTA Android config...');
  patchBuildGradle(androidDir, cfg, log);
  patchManifest(androidDir, cfg, log);
  patchLocalProperties(androidDir, env.androidSdk.path);
  copyAppIconIfAvailable(androidDir, log);

  if (opts.syncOnly) {
    log('Sync-only complete. Open ctlta-workspace/android in Android Studio to inspect or build.');
    return { ok: true, artifacts: [], reportPath: null };
  }

  // Step 5: Compile APK and/or AAB with Gradle
  log('Step 5/5: Compiling Android artifacts with Gradle...');
  const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
  const tasks = [];
  if (cfg.targetFormat === 'apk' || cfg.targetFormat === 'both') {
    tasks.push(cfg.buildMode === 'release' ? 'assembleRelease' : 'assembleDebug');
  }
  if (cfg.targetFormat === 'aab' || cfg.targetFormat === 'both') {
    tasks.push(cfg.buildMode === 'release' ? 'bundleRelease' : 'bundleDebug');
  }

  const extraEnv = env.androidSdk.path
    ? { ANDROID_HOME: env.androidSdk.path, ANDROID_SDK_ROOT: env.androidSdk.path }
    : {};
  await runStep(gradlew, tasks, androidDir, log, extraEnv);

  // Locate and copy generated artifacts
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
    log(`Output ready: ${path.relative(CWD, dstPath)} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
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
    tool: 'CTLTA',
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
      sendJson(200, { ok: true, tool: 'CTLTA', env: inspectEnvironment() });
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
        sendJson(409, { ok: false, error: 'A CTLTA build is already running.' });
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

        executeCtltaBuild(cfg, { syncOnly: Boolean(parsed.syncOnly) }, pushLog)
          .then((result) => {
            state.running = false;
            state.lastStatus = 'done';
            state.lastReport = result.report || null;
            pushLog('CTLTA build finished successfully.');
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
    console.log(`CTLTA local bridge listening on http://${BRIDGE_HOST}:${BRIDGE_PORT}`);
    console.log('Open /monitor -> CTLTA tab to check status or trigger APK/AAB builds.');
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

  await executeCtltaBuild(cfg, opts, (line) => console.log(line));
}

main().catch((err) => {
  console.error(`CTLTA failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
