# art/galerie: the gallery world's baked assets

Spec: « La galerie, un monde », `spec.md` §8 and `assets.md`. The only baked assets of the world are the **depth maps of the
eight atelier photographs**; everything else (swell, lacquer sheen, Fresnel, reflection, floor, window, dust) is analytic in
the shaders or CSS, so no noise, normal, environment or gradient texture exists (assets.md §2).

## Shipped (`public/galerie/profondeur/`)

| File | Size | What |
|---|---|---|
| `atlas-l.webp` | 13 716 B | 624 × 832, 2 columns × 4 rows of unpadded 312 × 208 cells (3:2); card k (order of `sujets.json`, which is the key order of `profondeur.json`: salons, lancements, lieux, intendance, identite, contenu, digital, visibilite) at column k mod 2, row ⌊k / 2⌋. The desktop pictures (`atelierPlate[slug].window`). Gray in RGB, no alpha, white = near, 0 … 255 used fully except `digital` (64 … 217). |
| `atlas-m.webp` | 13 802 B | the same for the phone pictures (`windowMobile`). Only card 0 differs (`dock-m` is another camera than `dock-l`); the seven other cells are the same maps. |
| `profondeur.json` | 508 B | `{ version, atlas: { l, m }, cell: [312, 208], cards: { <slug>: { pivot, gain, cap, pivotM? } } }`. `pivotM` (card 0 only) is the pivot of the phone map. |

## Kept here, not shipped

- `profondeur.py`: the bake (below). `encode.cjs`: the WebP encoder (repository's `sharp`).
- `sujets.json`: per picture the subject box (its median depth = the pivot), gain and cap.
- `digital-plans.svg`: the hand-made planes of « Sites et applications ».
- `<slug>-z.png` (and `salons-m-z.png`): 16-bit, 756 × 504, plane removed, normalised, before the cell resize and blur.
- `atlas-l.png`, `atlas-m.png`: lossless 8-bit masters of the atlases.
- `profondeur-revue.jpg`: the review sheet (photo · map with subject box · |+cap − −cap| × 4).

## How the maps are made

1. **Model**: Depth Anything V2 **Small** (`depth_anything_v2_vits_dynamic.onnx`, GitHub `fabio-sim/Depth-Anything-ONNX` release
   v2.0.0, licence Apache-2.0; SHA-256 `46c4e8eeda3a27f34701831b6a2ec7753d7b38779b215acb5633424703deed8f`, 99 MB). Never Base or
   Large (non-commercial). Put it in `art/galerie/.cache/` (git-ignored) or pass its path. onnxruntime CPU, 2 threads, ≈ 1 s per
   picture.
2. **Input**: each picture read from `lib/pavillon.ts` (`plate()` art names, and the `stands.window` / `stands.windowMobile`
   dock renders), cover-cropped to 3:2 exactly as `drawTile()` does (same float source rectangle), resized to 756 × 504.
3. **Plane removed** (ruling 4): least-squares fit of `z = a·x + b·y + c` over the whole map, subtracted, its mean added back.
4. **Normalised**: `clamp((d − p1) / max(p99 − p1, 2.5), 0, 1)` (model units; every picture here exceeds the floor).
5. **Cell**: Lanczos to 312 × 208, Gaussian σ 1.17 px (1.2 at 320 px), 8 bits. « Sites et applications » instead rasterises
   `digital-plans.svg` (ground .25, browser .60, phone .85; 4× supersampled) and blurs σ 1.95 px (2 at 320).
6. **Pivot**: median of the 8-bit cell inside the subject box of `sujets.json` (`digital`: fixed .60).
7. **Encode**: lossless master PNG, then WebP lossy, preset « text », q 87 (lossless WebP weighs ≈ 71 KB; this one ≈ 13.7 KB,
   mean error .74 / 255, max 9–10 / 255 on a few dozen seam pixels between cells).
8. **Review**: the sheet is rendered from the decoded, shipped cells with the shader of spec §8.2 (two look-ups, `vZoom .95`,
   ±cap horizontal). With a scratch folder as second argument it also writes per picture a GIF (−cap, 0, +cap, 0) and a
   left/right still. Look at it before shipping: no torn edge, no shear of the whole picture, flat areas still.

## Re-make

```sh
python3 -I art/galerie/profondeur.py /path/to/depth_anything_v2_vits_dynamic.onnx /path/to/scratch/essais-profondeur
```

Change a subject box, a gain or a cap in `sujets.json`, or a plane in `digital-plans.svg`, and run again; it rewrites every
file listed above. If `lib/pavillon.ts` changes a picture, the script follows it (the card order is `sujets.json`'s, which must
match `atelierFamilies`).
