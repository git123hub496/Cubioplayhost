import express, { type Express } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

export interface CtatEnvInfo {
  platform: string;
  node: { ok: boolean; version: string };
  npm: { ok: boolean; version: string };
  java: { ok: boolean; version: string };
  androidSdk: { ok: boolean; path: string };
  adb: { ok: boolean };
  releaseSigningConfigured: boolean;
  hasDist: boolean;
  hasWorkspace: boolean;
  readyForBuild: boolean;
}

export interface CtatArtifactInfo {
  fileName: string;
  format: 'apk' | 'aab' | 'json';
  sizeBytes: number;
  updatedAt: string;
  downloadUrl: string;
}

interface CtatConfig {
  appName: string;
  appId: string;
  versionName: string;
  versionCode: number;
  targetFormat: 'apk' | 'aab' | 'both';
  buildMode: 'debug' | 'release';
  orientation: 'sensorLandscape' | 'portrait' | 'unspecified';
  hardwareAccelerated: boolean;
  keepScreenOn: boolean;
  allowCleartext: boolean;
  webDir: 'dist';
  outputDir: 'public/downloads';
  copyRootDebugApk: boolean;
  backgroundColor: string;
}

interface CtatBackendState {
  running: boolean;
  lastStatus: 'idle' | 'building' | 'done' | 'error';
  progressPercent: number;
  stageLabel: string;
  startedAt: number | null;
  finishedAt: number | null;
  lastActivityAt: number | null;
  logs: string[];
  lastReport: Record<string, unknown> | null;
  lastError: string | null;
}

const FIXED_APP_ID = 'com.cubio.play';
const VERSION_RE = /^[0-9]+(\.[0-9]+){0,3}(-[a-zA-Z0-9._-]+)?$/;
const SAFE_ARTIFACT_NAME_RE = /^[a-zA-Z0-9._-]+\.(apk|aab|json)$/;

function checkCommand(cmd: string, args: string[]): { ok: boolean; version: string } {
  try {
    const res = spawnSync(cmd, args, {
      encoding: 'utf8',
      shell: false,
      timeout: 5000,
    });
    if (res.error || res.status !== 0) return { ok: false, version: '' };
    const line = `${res.stdout || ''}\n${res.stderr || ''}`.trim().split('\n')[0] || 'found';
    return { ok: true, version: line.trim() };
  } catch {
    return { ok: false, version: '' };
  }
}

function detectAndroidSdk(): string {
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
  ].filter((v): v is string => Boolean(v));

  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return '';
}

function inspectBackendEnv(rootDir: string): CtatEnvInfo {
  const nodeOk = Number(process.versions.node.split('.')[0]) >= 18;
  const npm = checkCommand('npm', ['-v']);
  const java = checkCommand('java', ['-version']);
  const sdkPath = detectAndroidSdk();
  const adbPath = sdkPath
    ? path.join(sdkPath, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb')
    : '';
  const adbOk = Boolean(adbPath && fs.existsSync(adbPath)) || checkCommand('adb', ['version']).ok;
  const hasKeystore = Boolean(
    process.env.CTAT_KEYSTORE_PATH &&
      process.env.CTAT_KEYSTORE_PASSWORD &&
      process.env.CTAT_KEY_ALIAS &&
      fs.existsSync(process.env.CTAT_KEYSTORE_PATH)
  );
  const hasDist = fs.existsSync(path.join(rootDir, 'dist', 'index.html'));
  const hasWorkspace = fs.existsSync(path.join(rootDir, 'ctat-workspace', 'android'));

  return {
    platform: `${process.platform} (${os.arch()})`,
    node: { ok: nodeOk, version: process.version },
    npm,
    java,
    androidSdk: { ok: Boolean(sdkPath), path: sdkPath },
    adb: { ok: adbOk },
    releaseSigningConfigured: hasKeystore,
    hasDist,
    hasWorkspace,
    readyForBuild: nodeOk && npm.ok && java.ok && Boolean(sdkPath),
  };
}

function sanitizeConfig(raw: Record<string, unknown> | undefined): CtatConfig {
  const src = raw || {};
  const appName =
    String(src.appName || 'Cubio')
      .replace(/[\r\n<>"]/g, '')
      .trim()
      .slice(0, 48) || 'Cubio';
  const appId = FIXED_APP_ID;
  const versionName = VERSION_RE.test(String(src.versionName || ''))
    ? String(src.versionName)
    : '7.0.0';
  const parsedCode = Math.floor(Number(src.versionCode));
  const versionCode = Number.isFinite(parsedCode) && parsedCode >= 1 ? parsedCode : 70;
  const targetFormat =
    src.targetFormat === 'aab' || src.targetFormat === 'both' ? src.targetFormat : 'apk';
  const buildMode = src.buildMode === 'release' ? 'release' : 'debug';
  const orientation =
    src.orientation === 'portrait' || src.orientation === 'unspecified'
      ? src.orientation
      : 'sensorLandscape';

  return {
    appName,
    appId,
    versionName,
    versionCode,
    targetFormat,
    buildMode,
    orientation,
    hardwareAccelerated: src.hardwareAccelerated !== false,
    keepScreenOn: src.keepScreenOn !== false,
    allowCleartext: src.allowCleartext !== false,
    webDir: 'dist',
    outputDir: 'public/downloads',
    copyRootDebugApk: src.copyRootDebugApk !== false,
    backgroundColor: /^#[0-9a-fA-F]{6}$/.test(String(src.backgroundColor || ''))
      ? String(src.backgroundColor)
      : '#0f172a',
  };
}

function listDownloadableArtifacts(rootDir: string): CtatArtifactInfo[] {
  const downloadsDir = path.join(rootDir, 'public', 'downloads');
  const results: CtatArtifactInfo[] = [];

  if (fs.existsSync(downloadsDir)) {
    for (const name of fs.readdirSync(downloadsDir)) {
      const lower = name.toLowerCase();
      if (!lower.endsWith('.apk') && !lower.endsWith('.aab')) continue;
      if (!SAFE_ARTIFACT_NAME_RE.test(name)) continue;
      const full = path.join(downloadsDir, name);
      try {
        const stat = fs.statSync(full);
        if (!stat.isFile()) continue;
        results.push({
          fileName: name,
          format: lower.endsWith('.aab') ? 'aab' : 'apk',
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
          downloadUrl: `/api/ctat/download/${encodeURIComponent(name)}`,
        });
      } catch {}
    }
  }

  const reportPath = path.join(rootDir, 'ctat-build-report.json');
  if (fs.existsSync(reportPath)) {
    try {
      const stat = fs.statSync(reportPath);
      if (stat.isFile()) {
        results.push({
          fileName: 'ctat-build-report.json',
          format: 'json',
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
          downloadUrl: '/api/ctat/download/ctat-build-report.json',
        });
      }
    } catch {}
  }

  return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function registerCtatRoutes(app: Express, rootDir: string): void {
  const state: CtatBackendState = {
    running: false,
    lastStatus: 'idle',
    progressPercent: 0,
    stageLabel: 'Idle',
    startedAt: null,
    finishedAt: null,
    lastActivityAt: null,
    logs: [],
    lastReport: null,
    lastError: null,
  };
  let activeChild: ReturnType<typeof spawn> | null = null;

  const updateProgressFromLine = (line: string) => {
    const low = line.toLowerCase();
    const bump = (pct: number, label: string) => {
      if (pct >= state.progressPercent) {
        state.progressPercent = pct;
      }
      state.stageLabel = label;
    };
    if (low.includes('step 1/5')) bump(15, low.includes('reusing existing') ? 'Reusing existing dist/' : 'Building web bundle (dist/)');
    else if (low.includes('step 2/5')) bump(35, 'Staging web assets');
    else if (low.includes('step 3/5')) bump(50, 'Preparing Capacitor 7 Android bridge');
    else if (low.includes('initializing android project')) bump(58, 'Creating Android project');
    else if (low.includes('copying updated web assets')) bump(60, 'Fast-copying web assets');
    else if (low.includes('updating existing android project')) bump(58, 'Syncing Android project');
    else if (low.includes('step 4/5')) bump(68, 'Applying CTAT config (com.cubio.play)');
    else if (low.includes('tuned gradle.properties')) bump(72, 'Configured low-RAM Gradle');
    else if (low.includes('step 5/5')) bump(75, 'Starting Gradle (--build-cache)');
    else if (low.includes('downloading https://services.gradle.org')) bump(78, 'Downloading Gradle runtime');
    else if (low.includes('welcome to gradle') || low.includes('daemon will be stopped')) bump(80, 'Preparing Gradle tasks & dependencies');
    else if (low.includes('configure project') || low.includes(':app:prebuild') || low.includes('predebugbuild') || low.includes('prereleasebuild')) bump(82, 'Configuring Android project');
    else if (low.includes('mergedebugresources') || low.includes('mergereleaseresources') || low.includes('bundledebugresources') || low.includes('bundlereleaseresources') || low.includes('processdebugresources') || low.includes('processreleaseresources')) bump(85, 'Processing Android resources');
    else if (low.includes('compiledebugjava') || low.includes('compilereleasejava') || low.includes('compiledebugkotlin') || low.includes('compilereleasekotlin')) bump(88, 'Compiling Java/Kotlin sources');
    else if (low.includes('mergeextdex') || low.includes('dexbuilder') || low.includes('mergedex') || low.includes('compressdebugassets')) bump(91, 'Building DEX bytecode & assets');
    else if (/:app:package(debug|release)\b/.test(low) || /:app:assemble(debug|release)\b/.test(low) || /:app:bundle(debug|release)\b/.test(low)) bump(94, 'Packaging APK/AAB file');
    else if (low.includes('output ready:')) bump(97, 'Finalizing output file');
    else if (low.includes('saved build report')) bump(99, 'Saving build report');
    else if (line.startsWith('> Task ')) {
      const taskName = line.slice('> Task '.length).trim().split(/\s+/)[0];
      if (taskName && !low.includes('up-to-date') && !low.includes('from-cache')) {
        state.stageLabel = `Gradle ${taskName}`;
      }
    }
  };

  const pushLog = (line: string) => {
    state.lastActivityAt = Date.now();
    updateProgressFromLine(line);
    const entry = `[${new Date().toLocaleTimeString()}] ${line}`;
    state.logs.push(entry);
    if (state.logs.length > 260) {
      state.logs.splice(0, state.logs.length - 260);
    }
  };

  app.get('/api/ctat/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const now = Date.now();
    const elapsedMs = state.startedAt
      ? Math.max(0, (state.running ? now : state.finishedAt || now) - state.startedAt)
      : 0;
    const secondsSinceLog =
      state.running && state.lastActivityAt
        ? Math.max(0, Math.floor((now - state.lastActivityAt) / 1000))
        : 0;
    res.json({
      ok: true,
      tool: 'CTAT',
      toolName: 'Cubio to Android Translation',
      fixedAppId: FIXED_APP_ID,
      running: state.running,
      lastStatus: state.lastStatus,
      progress: {
        percent: state.progressPercent,
        stage: state.stageLabel,
        startedAt: state.startedAt,
        finishedAt: state.finishedAt,
        lastActivityAt: state.lastActivityAt,
        elapsedMs,
        secondsSinceLog,
        processAlive: Boolean(activeChild && activeChild.exitCode === null),
      },
      logs: state.logs.slice(-120),
      lastReport: state.lastReport,
      lastError: state.lastError,
      env: inspectBackendEnv(rootDir),
      artifacts: listDownloadableArtifacts(rootDir),
    });
  });

  app.post('/api/ctat/cancel', (_req, res) => {
    if (process.env.CTAT_ADMIN_TOKEN) {
      const provided = String(_req.headers['x-ctat-token'] || '');
      if (provided !== process.env.CTAT_ADMIN_TOKEN) {
        res.status(403).json({ ok: false, error: 'CTAT admin token required.' });
        return;
      }
    }
    if (!state.running || !activeChild) {
      res.status(200).json({ ok: true, message: 'No active CTAT build to stop.' });
      return;
    }
    const childToStop = activeChild;
    const pid = childToStop.pid;
    pushLog('Stop requested — terminating active CTAT/Gradle process...');
    try {
      if (pid && process.platform !== 'win32') {
        process.kill(-pid, 'SIGTERM');
      } else {
        childToStop.kill('SIGTERM');
      }
    } catch {}
    setTimeout(() => {
      try {
        if (childToStop.exitCode === null) {
          if (pid && process.platform !== 'win32') process.kill(-pid, 'SIGKILL');
          else childToStop.kill('SIGKILL');
        }
      } catch {}
    }, 3000);
    res.json({ ok: true, message: 'Stopping CTAT build.' });
  });

  app.post('/api/ctat/check', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      env: inspectBackendEnv(rootDir),
      artifacts: listDownloadableArtifacts(rootDir),
    });
  });

  app.post('/api/ctat/setup', (_req, res) => {
    if (process.env.CTAT_ADMIN_TOKEN) {
      const provided = String(_req.headers['x-ctat-token'] || '');
      if (provided !== process.env.CTAT_ADMIN_TOKEN) {
        res.status(403).json({ ok: false, error: 'CTAT admin token required.' });
        return;
      }
    }

    if (state.running) {
      res.status(409).json({ ok: false, error: 'A CTAT task is already running.' });
      return;
    }

    const setupScript = path.join(rootDir, 'scripts', 'ctat-setup-sdk.sh');
    if (!fs.existsSync(setupScript)) {
      res.status(500).json({ ok: false, error: 'scripts/ctat-setup-sdk.sh not found on backend.' });
      return;
    }

    if (process.platform === 'win32') {
      res.status(400).json({
        ok: false,
        error: 'Automatic SDK setup is for Linux backends. On Windows, install Android Studio to get Java JDK and the Android SDK.',
      });
      return;
    }

    state.running = true;
    state.lastStatus = 'building';
    state.progressPercent = 8;
    state.stageLabel = 'Installing Java JDK 21 & Android SDK...';
    state.startedAt = Date.now();
    state.finishedAt = null;
    state.lastActivityAt = Date.now();
    state.lastError = null;
    state.logs = [];
    pushLog('Starting CTAT Android SDK & OpenJDK 21 installation...');

    const child = spawn('bash', [setupScript], {
      cwd: rootDir,
      shell: false,
      env: { ...process.env },
    });

    const handleLine = (line: string) => {
      const low = line.toLowerCase();
      if (low.includes('installing openjdk')) {
        state.progressPercent = Math.max(state.progressPercent, 20);
        state.stageLabel = 'Installing OpenJDK 21...';
      } else if (low.includes('downloading android command-line tools')) {
        state.progressPercent = Math.max(state.progressPercent, 45);
        state.stageLabel = 'Downloading Android SDK tools...';
      } else if (low.includes('accepting android sdk licenses')) {
        state.progressPercent = Math.max(state.progressPercent, 62);
        state.stageLabel = 'Accepting Android SDK licenses...';
      } else if (low.includes('installing platform-tools')) {
        state.progressPercent = Math.max(state.progressPercent, 75);
        state.stageLabel = 'Installing platform-tools & Android 35...';
      } else if (low.includes('setup complete')) {
        state.progressPercent = 98;
        state.stageLabel = 'Finalizing SDK setup...';
      }
      pushLog(line);
    };

    child.stdout.on('data', (chunk) => {
      for (const line of String(chunk).split(/\r?\n/)) {
        if (line.trim()) handleLine(line);
      }
    });
    child.stderr.on('data', (chunk) => {
      for (const line of String(chunk).split(/\r?\n/)) {
        if (line.trim()) handleLine(line);
      }
    });
    child.on('error', (err) => {
      state.running = false;
      state.lastStatus = 'error';
      state.finishedAt = Date.now();
      state.stageLabel = 'SDK setup failed';
      state.lastError = err.message;
      pushLog(`ERROR: ${err.message}`);
    });
    child.on('close', (code) => {
      state.running = false;
      state.finishedAt = Date.now();
      if (code === 0) {
        state.lastStatus = 'done';
        state.progressPercent = 100;
        state.stageLabel = 'SDK ready — click Build APK/AAB';
        pushLog('Java JDK 21 and Android SDK installed successfully.');
      } else {
        state.lastStatus = 'error';
        state.stageLabel = `SDK setup failed (code ${code})`;
        state.lastError = `SDK setup script exited with code ${code}.`;
        pushLog(`ERROR: ${state.lastError}`);
      }
    });

    res.status(202).json({ ok: true, message: 'Installing Java JDK 21 and Android SDK on backend.' });
  });

  app.post('/api/ctat/build', express.json({ limit: '32kb' }), (req, res) => {
    if (process.env.CTAT_ADMIN_TOKEN) {
      const provided = String(req.headers['x-ctat-token'] || '');
      if (provided !== process.env.CTAT_ADMIN_TOKEN) {
        res.status(403).json({ ok: false, error: 'CTAT admin token required.' });
        return;
      }
    }

    if (state.running) {
      res.status(409).json({ ok: false, error: 'A CTAT backend build is already running.' });
      return;
    }

    const syncOnly = Boolean(req.body?.syncOnly);
    const skipWebBuild = Boolean(req.body?.skipWebBuild);
    const cfg = sanitizeConfig(req.body?.config);
    const env = inspectBackendEnv(rootDir);

    if (!syncOnly && !env.readyForBuild) {
      const missing: string[] = [];
      if (!env.node.ok) missing.push('Node.js 18+');
      if (!env.npm.ok) missing.push('npm');
      if (!env.java.ok) missing.push('Java JDK 17+');
      if (!env.androidSdk.ok) missing.push('Android SDK');
      res.status(503).json({
        ok: false,
        error: `This backend server is missing ${missing.join(', ')}. Install Android Studio/SDK on the server running server.ts, or download an existing APK below.`,
        missing,
        env,
      });
      return;
    }

    const scriptPath = path.join(rootDir, 'scripts', 'ctat-build.mjs');
    if (!fs.existsSync(scriptPath)) {
      res.status(500).json({ ok: false, error: 'scripts/ctat-build.mjs not found on backend.' });
      return;
    }

    const workspaceDir = path.join(rootDir, 'ctat-workspace');
    fs.mkdirSync(workspaceDir, { recursive: true });
    const cfgPath = path.join(workspaceDir, 'ctat-backend.config.json');
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    const args = [
      scriptPath,
      `--config=${cfgPath}`,
      `--format=${cfg.targetFormat}`,
      `--mode=${cfg.buildMode}`,
    ];
    if (syncOnly) args.push('--sync-only');
    if (skipWebBuild) args.push('--skip-web-build');

    state.running = true;
    state.lastStatus = 'building';
    state.progressPercent = 5;
    state.stageLabel = syncOnly ? 'Starting Android sync...' : 'Starting CTAT build...';
    state.startedAt = Date.now();
    state.finishedAt = null;
    state.lastActivityAt = Date.now();
    state.lastError = null;
    state.logs = [];
    pushLog(
      `Starting CTAT backend ${syncOnly ? 'sync' : `build (${cfg.targetFormat.toUpperCase()} / ${cfg.buildMode}${skipWebBuild ? ' / fast' : ''})`} for ${cfg.appName} v${cfg.versionName} (${FIXED_APP_ID})...`
    );

    const child = spawn(process.execPath, args, {
      cwd: rootDir,
      shell: false,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    });
    activeChild = child;

    const makeFlusher = () => {
      let buf = '';
      return {
        push(chunk: Buffer | string) {
          buf += String(chunk);
          const parts = buf.split(/\r?\n/);
          buf = parts.pop() || '';
          for (const line of parts) {
            if (line.trim()) pushLog(line);
          }
        },
        flush() {
          if (buf.trim()) pushLog(buf);
          buf = '';
        },
      };
    };
    const outFlusher = makeFlusher();
    const errFlusher = makeFlusher();

    child.stdout.on('data', (chunk) => outFlusher.push(chunk));
    child.stderr.on('data', (chunk) => errFlusher.push(chunk));
    child.on('error', (err) => {
      if (activeChild === child) activeChild = null;
      state.running = false;
      state.lastStatus = 'error';
      state.finishedAt = Date.now();
      state.stageLabel = 'Build failed';
      state.lastError = err.message;
      pushLog(`ERROR: ${err.message}`);
    });
    child.on('close', (code, signal) => {
      if (activeChild === child) activeChild = null;
      outFlusher.flush();
      errFlusher.flush();
      state.running = false;
      state.finishedAt = Date.now();
      if (code === 0) {
        state.lastStatus = 'done';
        state.progressPercent = 100;
        state.stageLabel = syncOnly ? 'Sync complete' : 'Build complete — ready to download';
        const reportPath = path.join(rootDir, 'ctat-build-report.json');
        if (fs.existsSync(reportPath)) {
          try {
            state.lastReport = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
          } catch {}
        }
        pushLog('CTAT backend build finished. File is ready to download.');
      } else {
        state.lastStatus = 'error';
        state.stageLabel = signal ? `Stopped (${signal})` : `Failed (exit code ${code})`;
        state.lastError = signal
          ? `CTAT build stopped (${signal}).`
          : `CTAT process exited with code ${code}.`;
        pushLog(`ERROR: ${state.lastError}`);
      }
    });

    res.status(202).json({
      ok: true,
      message: 'CTAT backend build started.',
      config: cfg,
    });
  });

  app.get('/api/ctat/download/:filename', (req, res) => {
    const fileName = String(req.params.filename || '');
    if (!SAFE_ARTIFACT_NAME_RE.test(fileName)) {
      res.status(400).json({ ok: false, error: 'Invalid artifact filename.' });
      return;
    }

    let resolved: string;
    if (fileName === 'ctat-build-report.json') {
      resolved = path.resolve(rootDir, 'ctat-build-report.json');
    } else {
      const downloadsDir = path.resolve(rootDir, 'public', 'downloads');
      resolved = path.resolve(downloadsDir, fileName);
      if (!resolved.startsWith(downloadsDir + path.sep)) {
        res.status(403).json({ ok: false, error: 'Forbidden path.' });
        return;
      }
    }

    if (!fs.existsSync(resolved)) {
      res.status(404).json({ ok: false, error: 'File not found on backend.' });
      return;
    }

    const lower = fileName.toLowerCase();
    if (lower.endsWith('.apk') || lower.endsWith('.aab')) {
      try {
        const fd = fs.openSync(resolved, 'r');
        const sig = Buffer.alloc(4);
        const read = fs.readSync(fd, sig, 0, 4, 0);
        fs.closeSync(fd);
        const isZip = read === 4 && sig[0] === 0x50 && sig[1] === 0x4b && (sig[2] === 0x03 || sig[2] === 0x05);
        if (!isZip) {
          res.status(500).json({ ok: false, error: 'Stored APK/AAB file is corrupted (not a valid archive).' });
          return;
        }
      } catch {
        res.status(500).json({ ok: false, error: 'Could not read artifact file.' });
        return;
      }
    }

    const mime = lower.endsWith('.apk')
      ? 'application/vnd.android.package-archive'
      : lower.endsWith('.aab')
      ? 'application/octet-stream'
      : 'application/json; charset=utf-8';
    const stat = fs.statSync(resolved);
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    fs.createReadStream(resolved).pipe(res);
  });
}
