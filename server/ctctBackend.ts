import express, { type Express } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

export type CtctPlatform = 'windows' | 'macos' | 'linux' | 'all';
export type CtctPackageMode = 'portable' | 'electron';

export interface CtctEnvInfo {
  platform: string;
  node: { ok: boolean; version: string };
  npm: { ok: boolean; version: string };
  zipPackager: { ok: boolean; version: string };
  tarPackager: { ok: boolean; version: string };
  hasDist: boolean;
  readyForBuild: boolean;
}

export interface CtctArtifactInfo {
  fileName: string;
  platform: 'windows' | 'macos' | 'linux' | 'json';
  sizeBytes: number;
  updatedAt: string;
  downloadUrl: string;
}

interface CtctConfig {
  appName: string;
  appId: string;
  versionName: string;
  versionCode: number;
  targetPlatform: CtctPlatform;
  packageMode: CtctPackageMode;
  windowWidth: number;
  windowHeight: number;
  fullscreen: boolean;
  hardwareAccelerated: boolean;
  outputDir: 'public/downloads/ctct';
  backgroundColor: string;
}

interface CtctBackendState {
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
const SAFE_ARTIFACT_NAME_RE = /^[a-zA-Z0-9._-]+\.(zip|tar\.gz|json)$/;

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

function inspectBackendEnv(rootDir: string): CtctEnvInfo {
  const nodeOk = Number(process.versions.node.split('.')[0]) >= 18;
  const npm = checkCommand('npm', ['-v']);
  const py = checkCommand('python3', ['--version']);
  const zip = checkCommand('zip', ['-v']);
  const tar = checkCommand('tar', ['--version']);
  const hasDist = fs.existsSync(path.join(rootDir, 'dist', 'index.html'));
  const zipReady = py.ok || zip.ok;

  return {
    platform: `${process.platform} (${os.arch()})`,
    node: { ok: nodeOk, version: process.version },
    npm,
    zipPackager: {
      ok: zipReady,
      version: py.ok ? `python3 (${py.version})` : zip.ok ? 'zip' : 'missing',
    },
    tarPackager: tar,
    hasDist,
    readyForBuild: nodeOk && zipReady && tar.ok,
  };
}

function sanitizeConfig(raw: Record<string, unknown> | undefined): CtctConfig {
  const src = raw || {};
  const appName =
    String(src.appName || 'Cubio')
      .replace(/[\r\n<>"'&]/g, '')
      .trim()
      .slice(0, 48) || 'Cubio';
  const versionName = VERSION_RE.test(String(src.versionName || ''))
    ? String(src.versionName)
    : '7.0.0';
  const parsedCode = Math.floor(Number(src.versionCode));
  const versionCode = Number.isFinite(parsedCode) && parsedCode >= 1 ? parsedCode : 70;
  const targetPlatform: CtctPlatform =
    src.targetPlatform === 'windows' ||
    src.targetPlatform === 'macos' ||
    src.targetPlatform === 'linux' ||
    src.targetPlatform === 'all'
      ? src.targetPlatform
      : 'all';
  const packageMode: CtctPackageMode = src.packageMode === 'electron' ? 'electron' : 'portable';
  const parsedW = Math.floor(Number(src.windowWidth));
  const parsedH = Math.floor(Number(src.windowHeight));
  const windowWidth = Number.isFinite(parsedW) && parsedW >= 640 && parsedW <= 3840 ? parsedW : 1280;
  const windowHeight = Number.isFinite(parsedH) && parsedH >= 480 && parsedH <= 2160 ? parsedH : 720;

  return {
    appName,
    appId: FIXED_APP_ID,
    versionName,
    versionCode,
    targetPlatform,
    packageMode,
    windowWidth,
    windowHeight,
    fullscreen: Boolean(src.fullscreen),
    hardwareAccelerated: src.hardwareAccelerated !== false,
    outputDir: 'public/downloads/ctct',
    backgroundColor: /^#[0-9a-fA-F]{6}$/.test(String(src.backgroundColor || ''))
      ? String(src.backgroundColor)
      : '#0f172a',
  };
}

function listDownloadableArtifacts(rootDir: string): CtctArtifactInfo[] {
  const outDir = path.join(rootDir, 'public', 'downloads', 'ctct');
  const results: CtctArtifactInfo[] = [];

  if (fs.existsSync(outDir)) {
    for (const name of fs.readdirSync(outDir)) {
      const lower = name.toLowerCase();
      if (!lower.endsWith('.zip') && !lower.endsWith('.tar.gz')) continue;
      if (!SAFE_ARTIFACT_NAME_RE.test(name)) continue;
      const full = path.join(outDir, name);
      try {
        const stat = fs.statSync(full);
        if (!stat.isFile()) continue;
        const platform: CtctArtifactInfo['platform'] = lower.includes('macos')
          ? 'macos'
          : lower.includes('linux')
          ? 'linux'
          : 'windows';
        results.push({
          fileName: name,
          platform,
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
          downloadUrl: `/api/ctct/download/${encodeURIComponent(name)}`,
        });
      } catch {}
    }
  }

  const reportPath = path.join(rootDir, 'ctct-build-report.json');
  if (fs.existsSync(reportPath)) {
    try {
      const stat = fs.statSync(reportPath);
      if (stat.isFile()) {
        results.push({
          fileName: 'ctct-build-report.json',
          platform: 'json',
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
          downloadUrl: '/api/ctct/download/ctct-build-report.json',
        });
      }
    } catch {}
  }

  return results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function registerCtctRoutes(app: Express, rootDir: string): void {
  const state: CtctBackendState = {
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

  const updateProgressFromLine = (line: string) => {
    const low = line.toLowerCase();
    const bump = (pct: number, label: string) => {
      if (pct >= state.progressPercent) state.progressPercent = pct;
      state.stageLabel = label;
    };
    if (low.includes('step 1/4')) bump(18, low.includes('reusing existing') ? 'Reusing existing dist/' : 'Building web bundle (dist/)');
    else if (low.includes('step 2/4')) bump(40, 'Staging desktop web assets');
    else if (low.includes('step 3/4')) bump(55, 'Preparing OS launchers');
    else if (low.includes('packaging windows')) bump(64, 'Packaging Windows (.zip)');
    else if (low.includes('packaging macos')) bump(76, 'Packaging macOS (.app .zip)');
    else if (low.includes('packaging linux')) bump(88, 'Packaging Linux (.tar.gz)');
    else if (low.includes('step 4/4')) bump(96, 'Writing build report');
    else if (low.includes('saved build report')) bump(99, 'Finalizing downloads');
  };

  const pushLog = (line: string) => {
    state.lastActivityAt = Date.now();
    updateProgressFromLine(line);
    const entry = `[${new Date().toLocaleTimeString()}] ${line}`;
    state.logs.push(entry);
    if (state.logs.length > 220) {
      state.logs.splice(0, state.logs.length - 220);
    }
  };

  app.get('/api/ctct/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const now = Date.now();
    const elapsedMs = state.startedAt
      ? Math.max(0, (state.running ? now : state.finishedAt || now) - state.startedAt)
      : 0;
    res.json({
      ok: true,
      tool: 'CTCT',
      toolName: 'Cubio to Computer Translation',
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
      },
      logs: state.logs.slice(-100),
      lastReport: state.lastReport,
      lastError: state.lastError,
      env: inspectBackendEnv(rootDir),
      artifacts: listDownloadableArtifacts(rootDir),
    });
  });

  app.post('/api/ctct/check', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      env: inspectBackendEnv(rootDir),
      artifacts: listDownloadableArtifacts(rootDir),
    });
  });

  app.post('/api/ctct/build', express.json({ limit: '32kb' }), (req, res) => {
    const adminToken = process.env.CTCT_ADMIN_TOKEN || process.env.CTAT_ADMIN_TOKEN;
    if (adminToken) {
      const provided = String(req.headers['x-ctct-token'] || req.headers['x-ctat-token'] || '');
      if (provided !== adminToken) {
        res.status(403).json({ ok: false, error: 'CTCT admin token required.' });
        return;
      }
    }

    if (state.running) {
      res.status(409).json({ ok: false, error: 'A CTCT desktop build is already running.' });
      return;
    }

    const skipWebBuild = Boolean(req.body?.skipWebBuild);
    const cfg = sanitizeConfig(req.body?.config);
    const env = inspectBackendEnv(rootDir);

    if (!env.readyForBuild) {
      const missing: string[] = [];
      if (!env.node.ok) missing.push('Node.js 18+');
      if (!env.zipPackager.ok) missing.push('python3 or zip');
      if (!env.tarPackager.ok) missing.push('tar');
      res.status(503).json({
        ok: false,
        error: `Backend is missing ${missing.join(', ')} needed for CTCT packaging.`,
        missing,
        env,
      });
      return;
    }

    const scriptPath = path.join(rootDir, 'scripts', 'ctct-build.mjs');
    if (!fs.existsSync(scriptPath)) {
      res.status(500).json({ ok: false, error: 'scripts/ctct-build.mjs not found on backend.' });
      return;
    }

    const workspaceDir = path.join(rootDir, 'ctct-workspace');
    fs.mkdirSync(workspaceDir, { recursive: true });
    const cfgPath = path.join(workspaceDir, 'ctct-backend.config.json');
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    const args = [
      scriptPath,
      `--config=${cfgPath}`,
      `--platform=${cfg.targetPlatform}`,
      `--mode=${cfg.packageMode}`,
    ];
    if (skipWebBuild) args.push('--skip-web-build');

    state.running = true;
    state.lastStatus = 'building';
    state.progressPercent = 6;
    state.stageLabel = 'Starting CTCT desktop build...';
    state.startedAt = Date.now();
    state.finishedAt = null;
    state.lastActivityAt = Date.now();
    state.lastError = null;
    state.logs = [];
    pushLog(
      `Starting CTCT build (${cfg.targetPlatform} / ${cfg.packageMode}${skipWebBuild ? ' / fast' : ''}) for ${cfg.appName} v${cfg.versionName} (${FIXED_APP_ID})...`
    );

    const child = spawn(process.execPath, args, {
      cwd: rootDir,
      shell: false,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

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
      state.running = false;
      state.lastStatus = 'error';
      state.finishedAt = Date.now();
      state.stageLabel = 'Build failed';
      state.lastError = err.message;
      pushLog(`ERROR: ${err.message}`);
    });
    child.on('close', (code) => {
      outFlusher.flush();
      errFlusher.flush();
      state.running = false;
      state.finishedAt = Date.now();
      if (code === 0) {
        state.lastStatus = 'done';
        state.progressPercent = 100;
        state.stageLabel = 'Packages ready to download';
        const reportPath = path.join(rootDir, 'ctct-build-report.json');
        if (fs.existsSync(reportPath)) {
          try {
            state.lastReport = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
          } catch {}
        }
        pushLog('CTCT build finished. Desktop package(s) ready to download.');
      } else {
        state.lastStatus = 'error';
        state.stageLabel = `Failed (exit code ${code})`;
        state.lastError = `CTCT process exited with code ${code}.`;
        pushLog(`ERROR: ${state.lastError}`);
      }
    });

    res.status(202).json({
      ok: true,
      message: 'CTCT desktop build started.',
      config: cfg,
    });
  });

  app.get('/api/ctct/download/:filename', (req, res) => {
    const fileName = String(req.params.filename || '');
    if (!SAFE_ARTIFACT_NAME_RE.test(fileName)) {
      res.status(400).json({ ok: false, error: 'Invalid artifact filename.' });
      return;
    }

    let resolved: string;
    if (fileName === 'ctct-build-report.json') {
      resolved = path.resolve(rootDir, 'ctct-build-report.json');
    } else {
      const outDir = path.resolve(rootDir, 'public', 'downloads', 'ctct');
      resolved = path.resolve(outDir, fileName);
      if (!resolved.startsWith(outDir + path.sep)) {
        res.status(403).json({ ok: false, error: 'Forbidden path.' });
        return;
      }
    }

    if (!fs.existsSync(resolved)) {
      res.status(404).json({ ok: false, error: 'File not found on backend.' });
      return;
    }

    const lower = fileName.toLowerCase();
    const mime = lower.endsWith('.zip')
      ? 'application/zip'
      : lower.endsWith('.tar.gz')
      ? 'application/gzip'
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
