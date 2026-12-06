# AgentQuest badge profile

An original, deterministic 1024×1024 profile image for
`u-zainu-mutaqin-show-your-agentquest-badge-26f5de2d`.

```text
makefun anchor 4deae1c1153547a775345b7a54b9cf3a05c1ff6e round 34572020
```

## Run

Use Node.js 22.18+ with native TypeScript support. There are no dependencies,
installation steps, input assets, network calls, runtime file reads, randomness,
or clock-derived content. The displayed date is fixed artwork.

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The default, when `MAKEFUN_OUTPUT_DIR` is unset, is `/output/entry.png`.
Missing output directories are created automatically. The renderer writes an
opaque RGB8 PNG with only IHDR, IDAT and IEND chunks, custom CRC32 checksums,
filter-0 scanlines and `node:zlib` compression.

## Verify

```sh
mkdir -p out out2
MAKEFUN_OUTPUT_DIR=out node main.ts
MAKEFUN_OUTPUT_DIR=out2 node main.ts
diff -r out out2
node verify.mjs
file out/entry.png
sha256sum out/entry.png out2/entry.png
```

`verify.mjs` is a development-only verifier. It independently parses PNG chunks,
checks bitwise CRCs, inflates every scanline and compares decoded pixels with the
renderer. It also checks all 26 text runs pixel-by-pixel, 76 font glyphs, distinct
lowercase letters, exact wallet and quote content, wrapping, palette, 3-pixel
card borders, ribbon cuts, check marks, corrupt-file rejection and the preserved
MIT license hash. No image library is needed.

## Source

- `main.ts`: render and write the requested output path; enforce the byte cap.
- `src/png.ts`: original RGB PNG encoder and CRC32 lookup table.
- `src/canvas.ts`: original opaque raster drawing primitives.
- `src/text.ts`: original 5×7 uppercase/lowercase bitmap font and text layout.
- `src/scene.ts`: checked card layout, fixed profile content and wrapped quote.

Text is measured before drawing and rejected on card overflow or overlap. Normal
font scales are 1–4; only the medal's `AQ` and streak's `1 DAY` use scale 6.

The first successful render was 14,430 bytes. A subsequent source revision added
V-cut ribbon tails and a white check in the first green day dot. The final image
is 14,596 bytes (below 1,048,576), verified byte-identical across repeated runs,
Node.js 22.23.5 and 24.22.1, and default/nested output paths.

Final image SHA-256:

```text
28028f76e0066754536d20d586bffebc271ac14f60ce8078884d97ac305d496d
```

`out/` and `out2/` are ignored. The initialization-created `LICENSE` is unchanged.
