# Vintage Tees AI Frame Pipeline

## Runtime Contract

The `/vintage-tees` page checks for:

```text
client/public/vintage-tees/sequence/manifest.json
```

When the manifest exists and points to valid frames, the scroll scene swaps from the code-native placeholder to the exported image sequence.

```json
{
  "frameCount": 144,
  "fps": 24,
  "desktopPattern": "/vintage-tees/sequence/desktop/frame-{frame}.webp",
  "mobilePattern": "/vintage-tees/sequence/mobile/frame-{frame}.webp",
  "poster": "/vintage-tees/sequence/poster.webp",
  "width": 1920,
  "height": 1080
}
```

Supported frame tokens are `{frame}`, `{index}`, `{frame0}`, `{index0}`, `%04d`, and `%03d`. `{frame}` is one-based and padded to four digits, so frame 1 becomes `0001`.

## Recommended Production Flow

1. Create a 6-8 second master move at 24fps: smooth dolly past tee racks, racing grid light rhythm, hardwood reflections, broadcast timing details, then tee hero reveal.
2. Use image-to-video or video-to-video AI with strict continuity language: no jump cuts, no logo swaps, no official racing or basketball marks, no unreadable fake typography on the tee.
3. If needed, interpolate the master to 48fps or 60fps, then export a capped web sequence. Keep the deployed sequence around 120-180 frames per breakpoint.
4. Export desktop WebP/AVIF frames around 1920x1080 and mobile frames around 1080x1440 or 1080x1350.
5. Drop frames and `manifest.json` into `client/public/vintage-tees/sequence/`, then run the client build and browser-scroll QA.

## Prompt Seed

Continuous cinematic product dolly through a private vintage streetwear tee rack, black asphalt pit lane floor blending into glossy hardwood court reflections, amber timing-board lights, red race telemetry accents, worn cotton texture, premium fashion campaign lighting, no official team logos, no league marks, no race team marks, no driver names, no jump cuts, stable center framing, smooth forward camera move ending on one hero tee.
