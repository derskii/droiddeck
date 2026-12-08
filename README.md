<div align="center">

<img src="build/icon.svg" width="96" height="96" alt="DroidDeck Icon" />

# DroidDeck

**Clean, responsive desktop manager for ADB & Fastboot (Windows & Linux)**  
*Понятный и лёгкий графический менеджер для ADB и Fastboot под Windows и Linux*

[![Release](https://img.shields.io/github/v/release/derskii/droiddeck?style=flat-square&color=4db6ac)](https://github.com/derskii/droiddeck/releases/latest)
[![Build & Test](https://img.shields.io/github/actions/workflow/status/derskii/droiddeck/release.yml?style=flat-square)](https://github.com/derskii/droiddeck/actions)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

[🌐 Landing Page](https://derskii.github.io/droiddeck/) · [📦 Download v1.1.0](https://github.com/derskii/droiddeck/releases/latest)

</div>

---

## ✨ What’s inside / Что внутри

- **3 UI Styles (Settings):** Switch live between **Material Design 3**, **MIUIX** (pure OLED black / crisp light), and **Liquid Glass** (frosted translucent cards), with Dark & Light themes and 5 accent palettes.
- **Zero-Command USB Detection:** Connected ADB, Recovery, Sideload, Fastboot, and Fastbootd devices show up automatically in the top bar and Overview — no need to keep typing `adb devices` or `fastboot devices`.
- **Smart Console & Device-Aware `Tab` Autocomplete:**
  - Start typing `fastboot erase fr` → inline `p` → press `Tab`.
  - Hover or select any suggestion to read what it does, why it’s used, and backup notes right inside the popup.
  - Built-in color-coded output (`OKAY` / errors / warnings / `(bootloader)`), output search (`Ctrl+F`), smart auto-scroll + Jump-to-bottom pill, saved command history between restarts, and drag-and-drop for `.apk`/`.img`/`.zip` files (with spaces & Cyrillic paths).
- **Fatal & Critical Partition Safeguards:**
  - **Fatal bootloader stages (`abl`, `xbl`, `preloader`, `bootloader`, `lk`):** Clear hard warning that erasing kills Fastboot over USB + requires typing the partition name to unlock.
  - **Critical IMEI & calibration (`efs`, `nvram`, `nvdata`, `persist`):** Warns about permanent IMEI/DRM loss and offers 1-click **`fastboot fetch`** backup before modifying.
  - Safe APK defaults (`-g` runtime permissions disabled by default).
- **Battery & Power Sensors:** Charge %, temperature (°C), voltage (mV / V), current (mA), power (W), health, chemistry, cycle count, and live trend in ADB — plus `battery-voltage` & `battery-soc-ok` in Fastboot.
- **Hardened & Lightweight Electron:** `sandbox: true`, strict IPC validation, Zip-Slip protection, cached `ToolStatus` (no 2s process spawns), diffed IPC updates, and throttled polling when minimized (~310 MB working set, <1% idle CPU).

---

## 📸 Screenshots

| Overview (MD3 Dark · Русский) | Console (`fastboot erase frp` + Risk Details) |
|---|---|
| ![Dashboard Dark RU](docs/assets/dashboard-dark-ru.png) | ![Console Autocomplete RU](docs/assets/console-autocomplete-ru.png) |

| MIUIX Light (Русский) | Liquid Glass Dark (English) |
|---|---|
| ![MIUIX Light RU](docs/assets/dashboard-miuix-light-ru.png) | ![Liquid Glass Dark EN](docs/assets/dashboard-glass-dark-en.png) |

| Style Picker in Settings | Quick Tools (Partition Guides + Safe Defaults) |
|---|---|
| ![Settings Styles RU](docs/assets/settings-styles-ru.png) | ![Tools Dark RU](docs/assets/tools-dark-ru.png) |

---

## 📦 Download / Скачать

Grab verified Windows & Linux builds from **[GitHub Releases](https://github.com/derskii/droiddeck/releases/latest)**:

- **Windows (x64):** `DroidDeck-1.1.0-win-x64-setup.exe` (installer) or `DroidDeck-1.1.0-win-x64-portable.exe` (portable)
- **Linux (x64):** `DroidDeck-1.1.0-linux-x86_64.AppImage`, `DroidDeck-1.1.0-linux-amd64.deb`, or `DroidDeck-1.1.0-linux-x64.tar.gz`

---

## 🛠 Stack

**Electron + React 19 + TypeScript + Vite + esbuild + electron-builder + Vitest** — chosen for identical MD3/MIUIX/Liquid Glass rendering across Windows and Linux, non-blocking `adb`/`fastboot` process streaming (`windowsHide: true`, `shell: false`), and shared TypeScript validation/testing across both platforms.
