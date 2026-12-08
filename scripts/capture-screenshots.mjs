import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const electronBin = require('electron');

const root = process.cwd();
const assetsDir = path.join(root, 'docs', 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

const captureEntry = path.join(root, 'dist-electron', 'capture-runner.cjs');
const mainBundle = path.join(root, 'dist-electron', 'main.cjs');

const runnerSource = `
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

process.env.DROIDDECK_DEMO = '1';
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
  const outDir = ${JSON.stringify(assetsDir)};

  // 1. MD3 Dark (RU)
  await win.webContents.executeJavaScript(\`
    (async () => {
      await window.droiddeck.updateSettings({ language: 'ru', theme: 'dark', accent: 'teal', uiStyle: 'md3' });
      window.location.reload();
    })()
  \`);
  await sleep(1500);
  let img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, 'dashboard-dark-ru.png'), img.toPNG());

  // 2. Console with "fastboot erase fr" -> "p" autocomplete + semantic log output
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
        setter.call(inp, 'fastboot erase fr');
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
    })()
  \`);
  await sleep(450);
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

  // 4. MIUIX Light (RU)
  await win.webContents.executeJavaScript(\`
    (async () => {
      await window.droiddeck.updateSettings({ language: 'ru', theme: 'light', accent: 'blue', uiStyle: 'miuix' });
      window.location.reload();
    })()
  \`);
  await sleep(1500);
  img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, 'dashboard-miuix-light-ru.png'), img.toPNG());

  // 5. Liquid Glass Dark (EN)
  await win.webContents.executeJavaScript(\`
    (async () => {
      await window.droiddeck.updateSettings({ language: 'en', theme: 'dark', accent: 'teal', uiStyle: 'glass' });
      window.location.reload();
    })()
  \`);
  await sleep(1500);
  img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, 'dashboard-glass-dark-en.png'), img.toPNG());

  // 6. Settings Style Selector (RU, Glass Dark)
  await win.webContents.executeJavaScript(\`
    (async () => {
      await window.droiddeck.updateSettings({ language: 'ru', theme: 'dark', accent: 'teal', uiStyle: 'glass' });
      window.location.reload();
    })()
  \`);
  await sleep(1400);
  await win.webContents.executeJavaScript(\`
    (() => {
      const navBtns = Array.from(document.querySelectorAll('.nav-item'));
      navBtns[3]?.click();
    })()
  \`);
  await sleep(400);
  img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(outDir, 'settings-styles-ru.png'), img.toPNG());

  // Restore defaults
  await win.webContents.executeJavaScript(\`
    window.droiddeck.updateSettings({ language: 'ru', theme: 'dark', accent: 'teal', uiStyle: 'md3' });
  \`);
  await sleep(200);

  console.log('CAPTURED_V11_SCREENSHOTS');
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
