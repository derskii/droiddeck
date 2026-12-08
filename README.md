<div align="center">

<img src="build/icon.svg" width="96" height="96" alt="DroidDeck Icon" />

# DroidDeck

**Minimalist Material Design 3 graphical manager for ADB & Fastboot (Windows & Linux)**  
*Минималистичный графический менеджер для ADB и Fastboot в стиле Material Design 3*

[![Release](https://img.shields.io/github/v/release/derskii/droiddeck?style=flat-square&color=4db6ac)](https://github.com/derskii/droiddeck/releases/latest)
[![Build & Test](https://img.shields.io/github/actions/workflow/status/derskii/droiddeck/release.yml?style=flat-square)](https://github.com/derskii/droiddeck/actions)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

[🌐 Landing Page](https://derskii.github.io/droiddeck/) · [📦 Download Releases](https://github.com/derskii/droiddeck/releases/latest)

</div>

---

## ✨ Features / Возможности

- **Auto-Detected Devices (Zero `adb devices` / `fastboot devices`):** Live background polling surfaces connected ADB, Recovery, Sideload, Fastboot, and Fastbootd devices immediately in both the title bar pill and the Overview dashboard.
- **Smart Console with Inline `Tab` Autocomplete:** Start typing `fas` and see muted inline `tboot`; press **`Tab`** to complete tools, subcommands, flags, partitions (`boot`, `init_boot`, `vbmeta`, ...), and common `adb shell` commands. Drag & drop `.apk`, `.img`, or `.zip` files straight into the console.
- **Battery & Power Telemetry:**
  - **ADB Mode:** Charge %, temperature (°C), voltage (mV / V), current (mA), power (W), charging source (AC / USB / Wireless), battery health, chemistry, cycle count, and live sensor sparkline.
  - **Fastboot Mode:** Polls `battery-voltage` and `battery-soc-ok` safely without interrupting flashing.
- **Quick Tools:** Visual workflows for APK installation (`-r`, `-d`, `-g`), Fastboot partition flashing with confirmation guard, ADB Sideload, Wireless ADB (`tcpip` / `connect` / `pair`), and lossless ADB PNG screenshots.
- **1-Click Official Platform Tools Installer:** Automatically detects system `adb`/`fastboot` or downloads Google's official Platform Tools directly inside Settings.
- **Material Design 3 & Bilingual UI:** Tonal surfaces, emphasized motion curves, Dark & Light themes, 5 accent seeds, and instant **Русский / English** switching.

---

## 📸 Screenshots

| Overview (Dark · Русский) | Smart Tab Autocomplete Console |
|---|---|
| ![Dashboard Dark RU](docs/assets/dashboard-dark-ru.png) | ![Console Autocomplete RU](docs/assets/console-autocomplete-ru.png) |

| Quick Tools | Overview (Light · English) |
|---|---|
| ![Tools Dark RU](docs/assets/tools-dark-ru.png) | ![Dashboard Light EN](docs/assets/dashboard-light-en.png) |

---

## 🛠 Chosen Stack & Why / Обоснование стека

- **Electron + React 19 + TypeScript + Vite + custom Material Design 3 token system + `esbuild` + `electron-builder` + Vitest**
  1. **Pixel-identical Material Design 3 across Windows & Linux:** Chromium renders identical tonal surfaces, emphasized cubic-bezier motion, and crisp typography on Windows 10/11 and all Linux desktop environments (GNOME/KDE/Hyprland/X11/Wayland) without WebKitGTK rendering quirks or Qt/GTK styling drift.
  2. **Non-blocking native process streaming:** Node.js `child_process.spawn` streams `adb` and `fastboot` stdout/stderr in real time without freezing the UI, supports command cancellation, hides console windows cleanly on Windows (`windowsHide: true`), and handles official Google Platform Tools zip extraction cross-platform.
  3. **End-to-end TypeScript safety:** Shared parsers, command classifier, autocomplete engine, and RU/EN i18n dictionaries are unit-tested with Vitest across both Windows and Linux CI runners.

---

## ⌨️ Console Shortcuts

| Shortcut | Action |
|---|---|
| `Tab` | Accept inline ghost / selected suggestion |
| `↑` / `↓` | Navigate suggestions (or command history when menu is closed) |
| `Enter` | Execute command |
| `Esc` | Dismiss suggestions popover |

---

## 📦 Installation / Установка

Download the latest verified builds from **[GitHub Releases](https://github.com/derskii/droiddeck/releases/latest)**:

- **Windows (x64):**
  - `DroidDeck-1.0.0-win-x64-setup.exe` — NSIS installer
  - `DroidDeck-1.0.0-win-x64-portable.exe` — standalone portable executable
- **Linux (x64):**
  - `DroidDeck-1.0.0-linux-x86_64.AppImage` — universal portable AppImage (`chmod +x ...`)
  - `DroidDeck-1.0.0-linux-amd64.deb` — Debian / Ubuntu package (`sudo apt install ./DroidDeck-...deb`)
  - `DroidDeck-1.0.0-linux-x64.tar.gz` — portable tarball

---

## 🧑‍💻 Development

```bash
npm install
npm run typecheck
npm test
npm run build
```
