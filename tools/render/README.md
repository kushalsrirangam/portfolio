# Photoreal office renders

The office behind the site is rendered in Blender (Cycles), not drawn live
in the browser. Each page section has one shot; the site crossfades between
them and zooms into a screen when you open it.

Re-render after changing the office (`build_scene.py`), the apps shown on
the screens, or your projects.

## Needs

- Blender 5.x (`winget install BlenderFoundation.Blender`); an NVIDIA GPU
  makes it fast (about 1–2 minutes per 1080p shot on an RTX 4080)
- `npm install` (for `playwright-core` and `sharp`) and Chrome

## Steps (PowerShell, from the repo root)

1. With the dev server running (`npm run dev`), photograph the screen apps
   and make the certificate prints:

   ```powershell
   node tools/render/capture-screens.mjs
   node tools/render/make-certificates.mjs
   ```

2. Render every shot for desktop and for phones:

   ```powershell
   $B = "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
   & $B -b -P tools/render/build_scene.py -- --size 1920x1080 --samples 384
   & $B -b -P tools/render/build_scene.py -- --size 1080x1920 --samples 384
   ```

   Quick previews: `--size 960x540 --samples 64`. Close-ups for checking
   props: `--shots dbg_desk,dbg_awards,dbg_window,dbg_gallery`.

3. Put them on the site:

   ```powershell
   node tools/render/publish.mjs
   ```

## What's in the scene

Everything is modelled by `build_scene.py` except the CC0 Poly Haven models
in `assets/models` (credits in `assets/CREDITS.md`). The view outside is a
procedural city under a blue-hour sky. The gallery prints are crops of the
CC0 `shanghai_bund` photo.
