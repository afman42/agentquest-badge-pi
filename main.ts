import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from './src/png.ts';
import { drawProfile } from './src/scene.ts';

const { canvas } = drawProfile();
const png = encodePng(canvas.width, canvas.height, canvas.pixels);
if (png.length > 1_048_576) throw new Error('entry.png exceeds the 1 MiB limit.');

const outputDirectory = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outputDirectory, { recursive: true });
const outputPath = join(outputDirectory, 'entry.png');
writeFileSync(outputPath, png);
console.log(`Wrote ${outputPath}: ${canvas.width}x${canvas.height}, ${png.length} bytes`);
