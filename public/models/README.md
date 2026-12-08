# Project Eternity — High-Craft 3D Model Drop-In & Android APK Guide

The Three.js engine in `src/engine/assetLoader.ts` automatically loads high-craft `.glb` models (with Draco compression + skeletal `AnimationMixer` support) when you drop them into this folder (`public/models/`).

## 1. Drop-In 3D Models (Tripo3D / Meshy Image-to-3D)

| File Path | Source Reference Image | Notes |
| --- | --- | --- |
| `public/models/angela.glb` | `D:\eternity\angela 2.jpg` / `angela 3.jpg` | **No glasses**, teal tunic + gold trim + brown trousers, auto-scaled to `1.72m`. Export rigged with `Idle` / `Walk` clips from Mixamo or Tripo3D. |
| `public/models/everlight.glb` | `public/art/everlight-hero.jpg` | Sacred golden-veined Everlight Tree for Elysium's sanctuary courtyard. |
| `public/models/lumin.glb` | Animora Lumins concept | Optional high-detail Lumin companion mesh. |

Once placed in `D:\eternity\game\public\models\`, reload the game — `GameController` detects `/models/angela.glb` automatically and swaps Angela's procedural rig without changing any code.

## 2. Building the Native Android APK (Capacitor)

Prerequisites on your Windows PC: **Android Studio** (with Android SDK & JDK 17+).

```powershell
cd D:\eternity\game
bun --bun ./node_modules/vite/bin/vite.js build
bunx cap add android
bunx cap sync android
bunx cap open android
```

In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or run `.\android\gradlew.bat assembleDebug` for a direct debug `.apk`).

## 3. Playing on iPhone / Smart TV / Desktop Right Now
- **iPhone Safari PWA**: Open `http://<PC-IP>:5173` → Share → **Add to Home Screen** (full-screen, offline-cached, touch joystick + camera drag).
- **Smart TV**: Open in TV browser with Remote D-Pad or Bluetooth Gamepad (auto-enables 10-ft TV overscan HUD).
- **Desktop + Hands-Free**: Click **Hand Control** (bottom-right) to play with webcam hand gestures without touching the keyboard.
