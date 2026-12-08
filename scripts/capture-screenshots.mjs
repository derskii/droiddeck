import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const electronBin = require('electron');

const root = process.cwd();
const assetsDir = path.join(root, 'docs', 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

// Run a temporary electron main wrapper script that opens BrowserWindow with DROIDDECK_DEMO=1 and captures views
const captureEntry = path.join(root, 'dist-electron', 'capture-runner.cjs');
const mainBundle = path.join(root, 'dist-electron', 'main.cjs');

const runnerSource = `
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

process.env.DROIDDECK_DEMO = '1';

// Load the real app entry so all IPC handlers & device monitor initialize identically
require(${JSON.stringify(mainBundle)});

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

app.whenReady().then(async () => {
  await sleep(1600);
  const win = BrowserWindow.getAllWindows()[0];
  if (!win) {
    console.error('No window found');
    app.exit(1);
    return;
  }

  win.setSize(1240, 800);
  win.center();
  await sleep(500);

  const outDir = ${JSON.stringify(assetsDir)};

  // 1. Dashboard Dark (RU)
  await win.webContents.executeJavaScript(\`
    (async () => {
      await window.droiddeck.updateSettings({ language: 'ru', theme: 'dark', accent: 'teal' });
    })()
  \`);
  await sleep(500);
  let img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, 'dashboard-dark-ru.png'), img.toPNG());

  // 2. Console with inline ghost autocomplete ("fas" -> "tboot") in RU
  await win.webContents.executeJavaScript(\`
    (() => {
      const navBtns = Array.from(document.querySelectorAll('.nav-item'));
      navBtns[1]?.click();
    })()
  \`);
  await sleep(350);
  await win.webContents.executeJavaScript(\`
    (() => {
      const inp = document.querySelector('.command-input');
      if (inp) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        inp.focus();
        setter.call(inp, 'fas');
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
    })()
  \`);
  await sleep(400);
  img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, 'console-autocomplete-ru.png'), img.toPNG());

  // 3. Tools Dark (RU)
  await win.webContents.executeJavaScript(\`
    (() => {
      const navBtns = Array.from(document.querySelectorAll('.nav-item'));
      navBtns[2]?.click();
    })()
  \`);
  await sleep(400);
  img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, 'tools-dark-ru.png'), img.toPNG());

  // 4. Dashboard Light (EN) with Pixel Blue accent
  await win.webContents.executeJavaScript(\`
    (async () => {
      await window.droiddeck.updateSettings({ language: 'en', theme: 'light', accent: 'blue' });
      window.location.reload();
    })()
  \`);
  await sleep(1600);
  img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, 'dashboard-light-en.png'), img.toPNG());

  // Restore defaults so local profile stays clean
  await win.webContents.executeJavaScript(\`
    window.droiddeck.updateSettings({ language: 'ru', theme: 'dark', accent: 'teal' });
  \`);
  await sleep(200);

  console.log('CAPTURED_ALL_SCREENSHOTS');
  app.exit(0);
});
`;

fs.writeFileSync(captureEntry, runnerSource, 'utf8');

const child = spawn(electronBin, [captureEntry], {
  stdio: 'inherit',
  env: { ...process.env, DROIDDECK_DEMO: '1' }
});

child.on('exit', (code) => {
  fs.rmSync(captureEntry, { force: true });
  process.exit(code ?? 0);
});
