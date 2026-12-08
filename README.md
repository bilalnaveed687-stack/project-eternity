# Project Eternity — Complete 3D WebGL Game (All 7 Realms)

Built from `Project Eternity – Master Production Bible(1).docx` with full **iPhone (iOS Safari PWA)**, **Android (Chrome PWA)**, **Smart TV (D-Pad / HTML5 Gamepad + 10-ft overscan)**, and **Desktop** compatibility.

## Features & Realms
- **Opening Cinematic Handoff**: Plays `public/media/intro.mp4` (`48 fps`, `1080p`, synced subtitles) and transitions seamlessly into Elysium.
- **7 Playable 3D Realms**:
  1. **Elysium** — Central Everlight Tree clearing (branches brighten dynamically with unlocked stars), reflective lotus pool, Angela's customizable Sanctuary Cottage, 4 Everlight Braziers, and realm portals.
  2. **Animora** — Enchanted bioluminescent forest with 4 animated 3D Lumins (*Sylphix*, *Dewpuff*, *Starwhisk*, *Lumina Fox*) + Bestiary & Companion Summoning.
  3. **Aurelith** — Sapphire crystal caverns & Jewelry Forge + Mirror Wardrobe (craft & equip 3D jewelry live on Angela).
  4. **Melodia** — Marble sky terrace with Golden Wind Harp + interactive Web Audio 5×8 pentatonic Music Composer.
  5. **Wanderia** — Seasonal collage island (Snowy Ridge, Sakura Orchard, Golden Desert Oasis) & Traveler's Compass relics.
  6. **Memoria** — Infinite Starry Archive displaying Angela's real WebGL Photo Mode snapshots & private offline imported photos.
  7. **Infinity** — Gilded Clockwork Palace & Everspring Vault revealing *The Eternal Promise* inscription in Elyrian and English.
- **Graphics & Lighting**: Procedural PBR textures, `PMREMGenerator` sky-baked IBL reflections, `ACESFilmicToneMapping`, `UnrealBloomPass` post-processing, and adaptive `Low / Medium / High` presets for iOS/Android/TV/Desktop.
- **Offline Persistence**: Dexie.js (`IndexedDB`) across all tables + JSON Backup Export/Import + Service Worker (`sw.js`).

## Commands
```powershell
$env:BUN_TMPDIR = "D:\eternity\.tools\tmp"
& "D:\eternity\.tools\bun.exe" test
& "D:\eternity\.tools\bun.exe" --bun ./node_modules/typescript/bin/tsc -b
& "D:\eternity\.tools\bun.exe" --bun ./node_modules/vite/bin/vite.js build
& "D:\eternity\.tools\bun.exe" --bun ./node_modules/vite/bin/vite.js --host --port 5173
```
