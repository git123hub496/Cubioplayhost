#!/usr/bin/env node
/**
 * CTCT - Cubio to Computer Translation
 * Packages the Cubio web codebase (dist/) into ready-to-run desktop bundles
 * for Windows (.zip), macOS (.zip with .app bundle), and Linux (.tar.gz).
 * Runs directly in Node.js 18+ with zero extra SDK downloads.
 *
 * Usage:
 *   node scripts/ctct-build.mjs --check
 *   node scripts/ctct-build.mjs --platform=windows --mode=portable
 *   node scripts/ctct-build.mjs --platform=macos --mode=portable
 *   node scripts/ctct-build.mjs --platform=linux --mode=portable
 *   node scripts/ctct-build.mjs --platform=all --mode=electron
 *   node scripts/ctct-build.mjs --platform=all --skip-web-build
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';

const CWD = process.cwd();
const WORKSPACE_DIR = path.join(CWD, 'ctct-workspace');
const DEFAULT_CONFIG_PATH = path.join(CWD, 'ctct.config.json');
const REPORT_PATH = path.join(CWD, 'ctct-build-report.json');
const FIXED_APP_ID = 'com.cubio.play';

const DEFAULT_CONFIG = {
  appName: 'Cubio',
  appId: FIXED_APP_ID,
  versionName: '7.0.0',
  versionCode: 70,
  targetPlatform: 'all', // 'windows' | 'macos' | 'linux' | 'all'
  packageMode: 'portable', // 'portable' | 'electron'
  windowWidth: 1280,
  windowHeight: 720,
  fullscreen: false,
  hardwareAccelerated: true,
  outputDir: 'public/downloads/ctct',
  backgroundColor: '#0f172a',
};

const VERSION_RE = /^[0-9]+(\.[0-9]+){0,3}(-[a-zA-Z0-9._-]+)?$/;

function parseArgs(argv) {
  const opts = {
    check: false,
    skipWebBuild: false,
    configPath: DEFAULT_CONFIG_PATH,
    platform: undefined,
    mode: undefined,
  };
  for (const arg of argv) {
    if (arg === '--check') opts.check = true;
    else if (arg === '--skip-web-build') opts.skipWebBuild = true;
    else if (arg.startsWith('--config=')) opts.configPath = path.resolve(CWD, arg.slice('--config='.length));
    else if (arg.startsWith('--platform=')) opts.platform = arg.slice('--platform='.length).toLowerCase();
    else if (arg.startsWith('--mode=')) opts.mode = arg.slice('--mode='.length).toLowerCase();
  }
  return opts;
}

function sanitizeConfig(raw, overrides = {}) {
  const merged = { ...DEFAULT_CONFIG, ...(raw || {}) };
  if (overrides.platform) merged.targetPlatform = overrides.platform;
  if (overrides.mode) merged.packageMode = overrides.mode;

  const appName =
    String(merged.appName || 'Cubio')
      .replace(/[\r\n<>"'&]/g, '')
      .trim()
      .slice(0, 48) || 'Cubio';
  const versionName = VERSION_RE.test(String(merged.versionName || ''))
    ? String(merged.versionName)
    : '7.0.0';
  const parsedCode = Math.floor(Number(merged.versionCode));
  const versionCode = Number.isFinite(parsedCode) && parsedCode >= 1 ? parsedCode : 70;
  const targetPlatform = ['windows', 'macos', 'linux', 'all'].includes(merged.targetPlatform)
    ? merged.targetPlatform
    : 'all';
  const packageMode = merged.packageMode === 'electron' ? 'electron' : 'portable';
  const parsedW = Math.floor(Number(merged.windowWidth));
  const parsedH = Math.floor(Number(merged.windowHeight));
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
    fullscreen: Boolean(merged.fullscreen),
    hardwareAccelerated: merged.hardwareAccelerated !== false,
    outputDir: 'public/downloads/ctct',
    backgroundColor: /^#[0-9a-fA-F]{6}$/.test(String(merged.backgroundColor || ''))
      ? String(merged.backgroundColor)
      : '#0f172a',
  };
}

function loadConfig(configPath, overrides) {
  if (fs.existsSync(configPath)) {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    return sanitizeConfig(raw, overrides);
  }
  return sanitizeConfig({}, overrides);
}

function findCmd(cmd, args = ['--version']) {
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

function inspectEnvironment() {
  const nodeOk = Number(process.versions.node.split('.')[0]) >= 18;
  const npm = findCmd('npm', ['-v']);
  const python3 = findCmd('python3', ['--version']);
  const zipCmd = findCmd('zip', ['-v']);
  const tar = findCmd('tar', ['--version']);
  const hasDist = fs.existsSync(path.join(CWD, 'dist', 'index.html'));
  const zipReady = python3.ok || zipCmd.ok;
  return {
    platform: `${process.platform} (${os.arch()})`,
    node: { ok: nodeOk, version: process.version },
    npm,
    zipPackager: {
      ok: zipReady,
      version: python3.ok ? `python3 (${python3.version})` : zipCmd.ok ? 'zip' : 'missing',
    },
    tarPackager: tar,
    hasDist,
    readyForBuild: nodeOk && zipReady && tar.ok,
  };
}

function runStep(cmd, args, cwd, log) {
  return new Promise((resolve, reject) => {
    log(`> ${cmd} ${args.join(' ')}`);
    const child = spawn(cmd, args, {
      cwd,
      env: { ...process.env },
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const makeFlusher = () => {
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
    const outBuf = makeFlusher();
    const errBuf = makeFlusher();
    child.stdout.on('data', (chunk) => outBuf.push(chunk));
    child.stderr.on('data', (chunk) => errBuf.push(chunk));
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      outBuf.flush();
      errBuf.flush();
      if (code === 0) resolve();
      else reject(new Error(`Command exited with code ${code}: ${cmd} ${args.join(' ')}`));
    });
  });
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

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function safeSlug(name) {
  return name.replace(/[^a-zA-Z0-9_-]/g, '') || 'Cubio';
}

function buildDesktopLauncherSource(cfg) {
  return `#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WWW_DIR = path.join(__dirname, 'www');
const CONFIG = ${JSON.stringify({
    appName: cfg.appName,
    appId: cfg.appId,
    versionName: cfg.versionName,
    windowWidth: cfg.windowWidth,
    windowHeight: cfg.windowHeight,
    fullscreen: cfg.fullscreen,
    hardwareAccelerated: cfg.hardwareAccelerated,
  })};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\\/+/, '');
  let target = path.resolve(WWW_DIR, rel);
  if (!target.startsWith(WWW_DIR + path.sep) && target !== WWW_DIR) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    target = path.join(WWW_DIR, 'index.html');
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
});

function openAppWindow(url) {
  const flags = [
    \`--app=\${url}\`,
    \`--window-size=\${CONFIG.windowWidth},\${CONFIG.windowHeight}\`,
    '--new-window',
  ];
  if (CONFIG.fullscreen) flags.push('--start-fullscreen');
  if (!CONFIG.hardwareAccelerated) flags.push('--disable-gpu');

  const trySpawn = (cmd, args) => {
    try {
      const p = spawn(cmd, args, { detached: true, stdio: 'ignore' });
      p.unref();
      return true;
    } catch {
      return false;
    }
  };

  if (process.platform === 'win32') {
    const candidates = [
      'C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe',
      'C:\\\\Program Files\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe',
      'C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe',
      'C:\\\\Program Files (x86)\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe',
      'C:\\\\Program Files\\\\BraveSoftware\\\\Brave-Browser\\\\Application\\\\brave.exe',
    ];
    const hit = candidates.find((p) => fs.existsSync(p));
    if (hit && trySpawn(hit, flags)) return;
    trySpawn('cmd', ['/c', 'start', '', url]);
    return;
  }

  if (process.platform === 'darwin') {
    const candidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    ];
    const hit = candidates.find((p) => fs.existsSync(p));
    if (hit && trySpawn(hit, flags)) return;
    trySpawn('open', [url]);
    return;
  }

  const linuxBrowsers = ['google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'];
  for (const bin of linuxBrowsers) {
    if (trySpawn(bin, flags)) return;
  }
  trySpawn('xdg-open', [url]);
}

server.listen(0, '127.0.0.1', () => {
  const addr = server.address();
  const url = \`http://127.0.0.1:\${addr.port}/\`;
  console.log(\`\${CONFIG.appName} v\${CONFIG.versionName} (\${CONFIG.appId}) running at \${url}\`);
  console.log('Close this window or press Ctrl+C to stop.');
  openAppWindow(url);
});
`;
}

function writeElectronKit(targetDir, cfg, osName) {
  const eDir = path.join(targetDir, 'electron');
  fs.mkdirSync(eDir, { recursive: true });

  const pkg = {
    name: safeSlug(cfg.appName).toLowerCase(),
    productName: cfg.appName,
    version: cfg.versionName,
    description: `${cfg.appName} desktop build packaged by CTCT`,
    main: 'main.cjs',
    scripts: {
      start: 'electron .',
      'dist:win': 'electron-builder --win',
      'dist:mac': 'electron-builder --mac',
      'dist:linux': 'electron-builder --linux',
    },
    build: {
      appId: cfg.appId,
      productName: cfg.appName,
      files: ['main.cjs', 'preload.cjs', 'www/**/*'],
      win: { target: ['nsis', 'portable'] },
      mac: { target: ['dmg', 'zip'] },
      linux: { target: ['AppImage', 'tar.gz'], category: 'Game' },
    },
    devDependencies: {
      electron: '^33.0.0',
      'electron-builder': '^25.0.0',
    },
  };
  fs.writeFileSync(path.join(eDir, 'package.json'), JSON.stringify(pkg, null, 2), 'utf8');

  const mainCjs = `const { app, BrowserWindow } = require('electron');
const path = require('path');

if (${cfg.hardwareAccelerated ? 'false' : 'true'}) {
  app.disableHardwareAcceleration();
}

function createWindow() {
  const win = new BrowserWindow({
    width: ${cfg.windowWidth},
    height: ${cfg.windowHeight},
    fullscreen: ${cfg.fullscreen ? 'true' : 'false'},
    autoHideMenuBar: true,
    backgroundColor: '${cfg.backgroundColor}',
    title: '${cfg.appName}',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, 'www', 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`;
  fs.writeFileSync(path.join(eDir, 'main.cjs'), mainCjs, 'utf8');
  fs.writeFileSync(
    path.join(eDir, 'preload.cjs'),
    `window.CTCT_META = ${JSON.stringify({ appId: cfg.appId, version: cfg.versionName, os: osName })};\n`,
    'utf8'
  );
  copyDirRecursive(path.join(WORKSPACE_DIR, 'www'), path.join(eDir, 'www'));

  if (osName === 'windows') {
    fs.writeFileSync(
      path.join(targetDir, 'Build-Windows-EXE.bat'),
      `@echo off\r\ncd /d "%~dp0electron"\r\ncall npm install\r\ncall npm run dist:win\r\npause\r\n`,
      'utf8'
    );
  } else if (osName === 'macos') {
    const p = path.join(targetDir, 'Build-macOS-DMG.command');
    fs.writeFileSync(p, `#!/usr/bin/env bash\ncd "$(dirname "$0")/electron"\nnpm install && npm run dist:mac\n`, 'utf8');
    fs.chmodSync(p, 0o755);
  } else {
    const p = path.join(targetDir, 'build-linux-appimage.sh');
    fs.writeFileSync(p, `#!/usr/bin/env bash\nset -e\ncd "$(dirname "$0")/electron"\nnpm install && npm run dist:linux\n`, 'utf8');
    fs.chmodSync(p, 0o755);
  }
}

function stageWindowsBundle(cfg) {
  const slug = safeSlug(cfg.appName);
  const dir = path.join(WORKSPACE_DIR, 'stage-windows', `${slug}-Windows`);
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  copyDirRecursive(path.join(WORKSPACE_DIR, 'www'), path.join(dir, 'www'));
  fs.writeFileSync(path.join(dir, 'launcher.mjs'), buildDesktopLauncherSource(cfg), 'utf8');
  fs.writeFileSync(
    path.join(dir, 'ctct-manifest.json'),
    JSON.stringify({ tool: 'CTCT', target: 'windows', ...cfg }, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dir, 'Launch-Cubio.bat'),
    [
      '@echo off',
      `title ${cfg.appName} (${cfg.appId})`,
      'cd /d "%~dp0"',
      'where node >nul 2>nul',
      'if %ERRORLEVEL%==0 (',
      '  node "%~dp0launcher.mjs"',
      ') else (',
      '  echo Node.js is not installed. Launching online app window fallback...',
      '  if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (',
      '    start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app=https://cubioplay.com',
      '  ) else (',
      '    start "" "https://cubioplay.com"',
      '  )',
      ')',
      '',
    ].join('\r\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dir, 'Create-Desktop-Shortcut.bat'),
    [
      '@echo off',
      'set "TARGET=%~dp0Launch-Cubio.bat"',
      `set "LINK=%USERPROFILE%\\Desktop\\${cfg.appName}.lnk"`,
      'powershell -NoProfile -Command "$s=(New-Object -COM WScript.Shell).CreateShortcut(\'%LINK%\');$s.TargetPath=\'%TARGET%\';$s.WorkingDirectory=\'%~dp0\';$s.Save()"',
      `echo Created desktop shortcut for ${cfg.appName}.`,
      'pause',
      '',
    ].join('\r\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dir, 'README-Windows.txt'),
    [
      `${cfg.appName} v${cfg.versionName} (${cfg.appId}) - Windows Bundle (CTCT)`,
      '',
      '1. Extract this ZIP anywhere on your Windows PC.',
      '2. Double-click Launch-Cubio.bat to open the game in a dedicated app window.',
      '   (Requires Node.js 18+ for offline local serving; falls back to Edge app mode otherwise.)',
      '3. Optional: run Create-Desktop-Shortcut.bat to add a shortcut to your Desktop.',
      cfg.packageMode === 'electron'
        ? '4. Electron Kit included: run Build-Windows-EXE.bat to compile a native .exe / installer.'
        : '',
      '',
    ].join('\r\n'),
    'utf8'
  );
  if (cfg.packageMode === 'electron') {
    writeElectronKit(dir, cfg, 'windows');
  }
  return path.dirname(dir);
}

function stageMacosBundle(cfg) {
  const slug = safeSlug(cfg.appName);
  const root = path.join(WORKSPACE_DIR, 'stage-macos');
  const dir = path.join(root, `${slug}-macOS`);
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  const appDir = path.join(dir, `${slug}.app`, 'Contents');
  const macOsDir = path.join(appDir, 'MacOS');
  const resDir = path.join(appDir, 'Resources');
  fs.mkdirSync(macOsDir, { recursive: true });
  fs.mkdirSync(resDir, { recursive: true });

  copyDirRecursive(path.join(WORKSPACE_DIR, 'www'), path.join(resDir, 'www'));
  fs.writeFileSync(path.join(resDir, 'launcher.mjs'), buildDesktopLauncherSource(cfg), 'utf8');

  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>${cfg.appName}</string>
  <key>CFBundleDisplayName</key><string>${cfg.appName}</string>
  <key>CFBundleIdentifier</key><string>${cfg.appId}</string>
  <key>CFBundleVersion</key><string>${cfg.versionCode}</string>
  <key>CFBundleShortVersionString</key><string>${cfg.versionName}</string>
  <key>CFBundleExecutable</key><string>${slug}</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSMinimumSystemVersion</key><string>12.0</string>
</dict>
</plist>
`;
  fs.writeFileSync(path.join(appDir, 'Info.plist'), plist, 'utf8');

  const execBin = path.join(macOsDir, slug);
  fs.writeFileSync(
    execBin,
    [
      '#!/usr/bin/env bash',
      'RES_DIR="$(cd "$(dirname "$0")/../Resources" && pwd)"',
      'if command -v node >/dev/null 2>&1; then',
      '  node "$RES_DIR/launcher.mjs"',
      'else',
      '  open "https://cubioplay.com"',
      'fi',
      '',
    ].join('\n'),
    'utf8'
  );
  fs.chmodSync(execBin, 0o755);

  const cmdPath = path.join(dir, `Launch-${slug}.command`);
  fs.writeFileSync(
    cmdPath,
    `#!/usr/bin/env bash\nchmod +x "$(dirname "$0")/${slug}.app/Contents/MacOS/${slug}"\n"$(dirname "$0")/${slug}.app/Contents/MacOS/${slug}"\n`,
    'utf8'
  );
  fs.chmodSync(cmdPath, 0o755);

  fs.writeFileSync(
    path.join(dir, 'ctct-manifest.json'),
    JSON.stringify({ tool: 'CTCT', target: 'macos', ...cfg }, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dir, 'README-macOS.txt'),
    [
      `${cfg.appName} v${cfg.versionName} (${cfg.appId}) - macOS Bundle (CTCT)`,
      '',
      `1. Unzip this archive on your Mac.`,
      `2. Double-click Launch-${slug}.command (or right-click ${slug}.app -> Open on first run).`,
      '   (Uses Node.js 18+ for offline serving; falls back to browser otherwise.)',
      cfg.packageMode === 'electron'
        ? '3. Electron Kit included: run Build-macOS-DMG.command to build a native .dmg / .zip app.'
        : '',
      '',
    ].join('\n'),
    'utf8'
  );

  if (cfg.packageMode === 'electron') {
    copyDirRecursive(path.join(WORKSPACE_DIR, 'www'), path.join(dir, 'www'));
    fs.writeFileSync(path.join(dir, 'launcher.mjs'), buildDesktopLauncherSource(cfg), 'utf8');
    writeElectronKit(dir, cfg, 'macos');
    fs.rmSync(path.join(dir, 'www'), { recursive: true, force: true });
    fs.rmSync(path.join(dir, 'launcher.mjs'), { force: true });
  }
  return root;
}

function stageLinuxBundle(cfg) {
  const slug = safeSlug(cfg.appName);
  const root = path.join(WORKSPACE_DIR, 'stage-linux');
  const dir = path.join(root, `${slug}-Linux`);
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  copyDirRecursive(path.join(WORKSPACE_DIR, 'www'), path.join(dir, 'www'));
  fs.writeFileSync(path.join(dir, 'launcher.mjs'), buildDesktopLauncherSource(cfg), 'utf8');
  fs.writeFileSync(
    path.join(dir, 'ctct-manifest.json'),
    JSON.stringify({ tool: 'CTCT', target: 'linux', ...cfg }, null, 2),
    'utf8'
  );

  const launchSh = path.join(dir, `launch-${slug.toLowerCase()}.sh`);
  fs.writeFileSync(
    launchSh,
    [
      '#!/usr/bin/env bash',
      'cd "$(dirname "$0")"',
      'if command -v node >/dev/null 2>&1; then',
      '  node ./launcher.mjs',
      'else',
      '  xdg-open "https://cubioplay.com"',
      'fi',
      '',
    ].join('\n'),
    'utf8'
  );
  fs.chmodSync(launchSh, 0o755);

  const desktopSh = path.join(dir, 'install-desktop-entry.sh');
  fs.writeFileSync(
    desktopSh,
    [
      '#!/usr/bin/env bash',
      'set -e',
      'APP_DIR="$(cd "$(dirname "$0")" && pwd)"',
      'DEST="$HOME/.local/share/applications"',
      'mkdir -p "$DEST"',
      `cat > "$DEST/${slug.toLowerCase()}.desktop" <<EOF`,
      '[Desktop Entry]',
      'Type=Application',
      `Name=${cfg.appName}`,
      `Exec="$APP_DIR/launch-${slug.toLowerCase()}.sh"`,
      'Terminal=false',
      'Categories=Game;',
      'EOF',
      `echo "Installed application shortcut at $DEST/${slug.toLowerCase()}.desktop"`,
      '',
    ].join('\n'),
    'utf8'
  );
  fs.chmodSync(desktopSh, 0o755);

  fs.writeFileSync(
    path.join(dir, 'README-Linux.txt'),
    [
      `${cfg.appName} v${cfg.versionName} (${cfg.appId}) - Linux Bundle (CTCT)`,
      '',
      '1. Extract with: tar -xzf <file>.tar.gz',
      `2. Run: ./launch-${slug.toLowerCase()}.sh`,
      '3. Optional: run ./install-desktop-entry.sh to add to your app launcher.',
      cfg.packageMode === 'electron'
        ? '4. Electron Kit included: run ./build-linux-appimage.sh to compile an AppImage.'
        : '',
      '',
    ].join('\n'),
    'utf8'
  );

  if (cfg.packageMode === 'electron') {
    writeElectronKit(dir, cfg, 'linux');
  }
  return root;
}

async function createZipArchive(sourceRoot, outFile, log) {
  fs.rmSync(outFile, { force: true });
  const hasPython = findCmd('python3', ['--version']).ok;
  if (hasPython) {
    const pyScript = [
      'import os, sys, zipfile',
      'src, dst = sys.argv[1], sys.argv[2]',
      'with zipfile.ZipFile(dst, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:',
      '  for root, dirs, files in os.walk(src):',
      '    for f in files:',
      '      full = os.path.join(root, f)',
      '      arc = os.path.relpath(full, src)',
      '      zi = zipfile.ZipInfo.from_file(full, arc)',
      '      st = os.stat(full)',
      '      zi.external_attr = (st.st_mode & 0xFFFF) << 16',
      '      with open(full, "rb") as fp:',
      '        zf.writestr(zi, fp.read(), compress_type=zipfile.ZIP_DEFLATED)',
    ].join('\n');
    await runStep('python3', ['-c', pyScript, sourceRoot, outFile], CWD, log);
    return;
  }
  await runStep('zip', ['-r', '-q', outFile, '.'], sourceRoot, log);
}

async function createTarGzArchive(sourceRoot, outFile, log) {
  fs.rmSync(outFile, { force: true });
  await runStep('tar', ['-czf', outFile, '-C', sourceRoot, '.'], CWD, log);
}

async function executeCtctBuild(cfg, opts, log) {
  const env = inspectEnvironment();
  if (!env.node.ok) throw new Error(`Node.js 18+ required (found ${env.node.version}).`);

  log(`CTCT starting (${cfg.targetPlatform} / ${cfg.packageMode}) for ${cfg.appName} v${cfg.versionName} (${cfg.appId})...`);

  const distDir = path.join(CWD, 'dist');
  const distExists = fs.existsSync(path.join(distDir, 'index.html'));
  if (opts.skipWebBuild && distExists) {
    log('Step 1/4: Reusing existing dist/ bundle (fast package).');
  } else if (fs.existsSync(path.join(CWD, 'package.json'))) {
    log('Step 1/4: Building web bundle (npm run build)...');
    await runStep('npm', ['run', 'build'], CWD, log);
  } else {
    throw new Error('Run CTCT from the root of the Cubio repository (package.json not found).');
  }

  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('Build completed without dist/index.html.');
  }

  log('Step 2/4: Staging clean web assets inside ctct-workspace/...');
  fs.mkdirSync(WORKSPACE_DIR, { recursive: true });
  copyDirRecursive(distDir, path.join(WORKSPACE_DIR, 'www'));

  const outDirAbs = path.join(CWD, cfg.outputDir);
  fs.mkdirSync(outDirAbs, { recursive: true });

  const targets =
    cfg.targetPlatform === 'all' ? ['windows', 'macos', 'linux'] : [cfg.targetPlatform];
  const slug = safeSlug(cfg.appName);
  const modeSuffix = cfg.packageMode === 'electron' ? '-electron' : '';
  const artifacts = [];

  log(`Step 3/4: Packaging desktop bundles (${targets.join(', ')})...`);
  for (const target of targets) {
    if (target === 'windows') {
      if (!env.zipPackager.ok) throw new Error('No zip packager (python3 or zip) available on this host.');
      log('Packaging Windows bundle...');
      const stageRoot = stageWindowsBundle(cfg);
      const fileName = `${slug}-v${cfg.versionName}-windows${modeSuffix}.zip`;
      const outPath = path.join(outDirAbs, fileName);
      await createZipArchive(stageRoot, outPath, log);
      const stat = fs.statSync(outPath);
      artifacts.push({
        platform: 'windows',
        mode: cfg.packageMode,
        fileName,
        outputPath: path.relative(CWD, outPath),
        sizeBytes: stat.size,
        sha256: sha256File(outPath),
        builtAt: new Date().toISOString(),
      });
      log(`Output ready: ${fileName} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
    } else if (target === 'macos') {
      if (!env.zipPackager.ok) throw new Error('No zip packager (python3 or zip) available on this host.');
      log('Packaging macOS bundle (.app inside .zip)...');
      const stageRoot = stageMacosBundle(cfg);
      const fileName = `${slug}-v${cfg.versionName}-macos${modeSuffix}.zip`;
      const outPath = path.join(outDirAbs, fileName);
      await createZipArchive(stageRoot, outPath, log);
      const stat = fs.statSync(outPath);
      artifacts.push({
        platform: 'macos',
        mode: cfg.packageMode,
        fileName,
        outputPath: path.relative(CWD, outPath),
        sizeBytes: stat.size,
        sha256: sha256File(outPath),
        builtAt: new Date().toISOString(),
      });
      log(`Output ready: ${fileName} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
    } else if (target === 'linux') {
      if (!env.tarPackager.ok) throw new Error('tar is not available on this host.');
      log('Packaging Linux bundle (.tar.gz)...');
      const stageRoot = stageLinuxBundle(cfg);
      const fileName = `${slug}-v${cfg.versionName}-linux${modeSuffix}.tar.gz`;
      const outPath = path.join(outDirAbs, fileName);
      await createTarGzArchive(stageRoot, outPath, log);
      const stat = fs.statSync(outPath);
      artifacts.push({
        platform: 'linux',
        mode: cfg.packageMode,
        fileName,
        outputPath: path.relative(CWD, outPath),
        sizeBytes: stat.size,
        sha256: sha256File(outPath),
        builtAt: new Date().toISOString(),
      });
      log(`Output ready: ${fileName} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
    }
  }

  log('Step 4/4: Writing CTCT build report...');
  const report = {
    tool: 'CTCT',
    toolName: 'Cubio to Computer Translation',
    toolVersion: '1.0.0',
    appName: cfg.appName,
    appId: cfg.appId,
    versionName: cfg.versionName,
    versionCode: cfg.versionCode,
    targetPlatform: cfg.targetPlatform,
    packageMode: cfg.packageMode,
    completedAt: new Date().toISOString(),
    artifacts,
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), 'utf8');
  log('Saved build report to ctct-build-report.json.');
  return { ok: true, artifacts, report };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const cfg = loadConfig(opts.configPath, opts);
  if (opts.check) {
    const env = inspectEnvironment();
    console.log(JSON.stringify(env, null, 2));
    process.exit(env.readyForBuild ? 0 : 1);
  }
  await executeCtctBuild(cfg, opts, (line) => console.log(line));
}

main().catch((err) => {
  console.error(`CTCT failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
