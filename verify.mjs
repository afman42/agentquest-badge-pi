import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { Canvas } from './src/canvas.ts';
import { crc32, encodePng } from './src/png.ts';
import { FONT, drawText, textWidth } from './src/text.ts';
import { drawProfile, FIRST_CHECK_IN, PALETTE, WALLET_LINES, wrapText } from './src/scene.ts';

// Deliberately independent of the encoder's CRC lookup table.
function referenceCrc(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
    }
  }
  return (value ^ 0xffffffff) >>> 0;
}

function decodePng(bytes) {
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(bytes.length <= 1_048_576);
  const chunks = [];
  let offset = 8;
  let idatOffset;
  while (offset < bytes.length) {
    assert.ok(offset + 12 <= bytes.length, 'Truncated chunk header');
    const length = bytes.readUInt32BE(offset);
    const end = offset + length + 12;
    assert.ok(end <= bytes.length, 'Truncated chunk payload');
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    assert.equal(referenceCrc(bytes.subarray(offset + 4, end - 4)), bytes.readUInt32BE(end - 4), `CRC: ${type}`);
    chunks.push({ type, data: bytes.subarray(offset + 8, end - 4) });
    if (type === 'IDAT') idatOffset = offset + 8;
    offset = end;
  }
  assert.equal(offset, bytes.length);
  assert.deepEqual(chunks.map(chunk => chunk.type), ['IHDR', 'IDAT', 'IEND']);
  const header = chunks[0].data;
  assert.equal(header.length, 13);
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  assert.deepEqual([width, height], [1024, 1024]);
  assert.deepEqual([...header.subarray(8)], [8, 2, 0, 0, 0]);
  assert.equal(chunks[2].data.length, 0);
  const stride = width * 3;
  const rawLength = (stride + 1) * height;
  const raw = inflateSync(chunks[1].data, { maxOutputLength: rawLength });
  assert.equal(raw.length, rawLength);
  const pixels = Buffer.alloc(stride * height);
  for (let row = 0; row < height; row++) {
    assert.equal(raw[row * (stride + 1)], 0, `Row ${row} must use filter 0`);
    raw.copy(pixels, row * stride, row * (stride + 1) + 1, (row + 1) * (stride + 1));
  }
  return { width, height, pixels, idatOffset };
}

const outputPath = process.argv[2] ?? 'out/entry.png';
const bytes = readFileSync(outputPath);
const decoded = decodePng(bytes);
const corrupted = Buffer.from(bytes);
corrupted[decoded.idatOffset + 10] ^= 1;
assert.throws(() => decodePng(corrupted), /CRC: IDAT/);
assert.throws(() => decodePng(bytes.subarray(0, bytes.length - 1)), /Truncated/);
assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
assert.throws(() => encodePng(1024, 1024, new Uint8Array(3)), /wrong length/);
assert.throws(() => encodePng(0, 1024, new Uint8Array(0)), /dimensions/);

const { canvas, textPlacements } = drawProfile();
assert.deepEqual(decoded.pixels, Buffer.from(canvas.pixels));
assert.equal(WALLET_LINES.join(''), '87bZzCYxv3u2WZuWACP8RCbwvBX1hq1Ja7aRiHqW6Hpt');
assert.equal(FIRST_CHECK_IN, 'Day one: minted the badge, checked in, and stared at the streak counter like it owed me money. It says 1. Tomorrow, we negotiate.');
const quoteRuns = textPlacements.filter(run => run.x === 72 && run.y >= 660);
assert.equal(quoteRuns.map(run => run.text).join(' '), FIRST_CHECK_IN);
quoteRuns.forEach((run, index) => {
  assert.equal(run.scale, 3);
  assert.equal(run.y, 660 + index * 30);
  assert.ok(run.width <= 880);
});
for (const line of WALLET_LINES) {
  assert.equal(textPlacements.filter(run => run.text === line && run.scale === 2).length, 1);
}
for (const run of textPlacements) {
  assert.ok([1, 2, 3, 4, 6].includes(run.scale));
  if (run.scale === 6) assert.ok(['AQ', '1 DAY'].includes(run.text));
}
assert.deepEqual(textPlacements.filter(run => run.scale === 1).map(run => run.text), ['M', 'T', 'W', 'T', 'F', 'S', 'S']);
assert.equal(textPlacements.find(run => run.text === 'PROFILE').x + textWidth('PROFILE', 3), 984);
assert.equal(textPlacements.find(run => run.text.startsWith('FIRST CHECK-IN -')).y, 974);

const supported = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,'-:/!?()&@;";
assert.equal(Object.keys(FONT).length, supported.length);
for (const character of supported) {
  assert.equal(FONT[character].length, 7);
  assert.ok(FONT[character].every(row => Number.isInteger(row) && row >= 0 && row <= 31));
}
for (const character of 'abcdefghijklmnopqrstuvwxyz') {
  assert.notDeepEqual(FONT[character], FONT[character.toUpperCase()], `Distinct lowercase ${character}`);
}
assert.equal(new Set('abcdefghijklmnopqrstuvwxyz'.split('').map(character => FONT[character].join(','))).size, 26);
assert.equal(textWidth('', 2), 0);
assert.equal(textWidth('AQ', 6), 66);
assert.throws(() => textWidth('\u2605', 2), /Unsupported glyph/);
assert.throws(() => textWidth('A', 0), /scale/);
assert.throws(() => wrapText('wide', 3, 5), /Word exceeds/);
assert.throws(() => drawText(new Canvas(8, 8), 0, 0, 'TOO WIDE', PALETTE.ink, 1), /exceeds/);

const pixel = (x, y) => [...decoded.pixels.subarray((y * decoded.width + x) * 3, (y * decoded.width + x) * 3 + 3)];
const expectPixel = (x, y, color) => assert.deepEqual(pixel(x, y), [...color], `Pixel (${x}, ${y})`);
const p = PALETTE;
assert.deepEqual(p.background, [246, 248, 250]);
assert.deepEqual(p.navy, [16, 24, 64]);
assert.deepEqual(p.gold, [240, 180, 30]);
assert.deepEqual(p.lightGold, [252, 230, 160]);
assert.deepEqual(p.paleGold, [253, 246, 220]);
assert.deepEqual(p.ink, [20, 20, 28]);
assert.deepEqual(p.gray, [90, 95, 105]);
assert.deepEqual(p.green, [30, 160, 80]);
assert.deepEqual(p.red, [200, 40, 50]);
const allowedColors = new Set(Object.values(p).map(color => color.join(',')));
for (let index = 0; index < decoded.pixels.length; index += 3) {
  assert.ok(allowedColors.has(decoded.pixels.subarray(index, index + 3).join(',')), 'Unexpected palette color');
}
expectPixel(0, 0, p.navy);
expectPixel(100, 100, p.background);
expectPixel(43, 139, p.white);
expectPixel(515, 139, p.white);
expectPixel(43, 595, p.paleGold);
expectPixel(0, 944, p.navy);
for (const [x, y, width, height, color] of [[40, 136, 440, 420, p.navy], [512, 136, 472, 420, p.navy], [40, 592, 944, 250, p.gold]]) {
  for (let inset = 0; inset < 3; inset++) {
    for (let dx = 0; dx < width; dx++) {
      expectPixel(x + dx, y + inset, color);
      expectPixel(x + dx, y + height - 1 - inset, color);
    }
    for (let dy = 0; dy < height; dy++) {
      expectPixel(x + inset, y + dy, color);
      expectPixel(x + width - 1 - inset, y + dy, color);
    }
  }
}
for (const [x, y, color] of [[370, 300, p.navy], [359, 300, p.gold], [348, 300, p.lightGold], [210, 420, p.red], [266, 420, p.navy], [232, 443, p.white], [288, 443, p.white], [748, 385, p.white], [560, 466, p.green], [553, 482, p.white]]) {
  expectPixel(x, y, color);
}
for (let day = 1; day < 7; day++) {
  expectPixel(560 + day * 56, 482, p.white);
  expectPixel(576 + day * 56, 482, p.outline);
}

// Check every text pixel, not only the presence of a label in the source.
for (const run of textPlacements) {
  const background = run.y < 96 || run.y >= 944 ? p.navy :
    run.text === 'AQ' ? p.lightGold : run.y >= 592 ? p.paleGold : p.white;
  for (let dy = 0; dy < run.height; dy++) {
    for (let dx = 0; dx < run.width; dx++) {
      const characterIndex = Math.floor(dx / (6 * run.scale));
      const column = Math.floor((dx % (6 * run.scale)) / run.scale);
      const row = Math.floor(dy / run.scale);
      const foreground = column < 5 && (FONT[run.text[characterIndex]][row] & (1 << (4 - column)));
      expectPixel(run.x + dx, run.y + dy, foreground ? run.color : background);
    }
  }
}

const primitives = new Canvas(20, 20);
primitives.fill(p.white);
primitives.fillRect(-2, -2, 4, 4, p.red);
assert.deepEqual([...primitives.pixels.subarray(0, 3)], [...p.red]);
primitives.roundedRect(2, 2, 16, 16, 4, p.navy);
assert.deepEqual([...primitives.pixels.subarray((2 * 20 + 2) * 3, (2 * 20 + 2) * 3 + 3)], [...p.white]);
assert.deepEqual([...primitives.pixels.subarray((10 * 20 + 10) * 3, (10 * 20 + 10) * 3 + 3)], [...p.navy]);
assert.throws(() => primitives.ring(10, 10, 2, 3, p.ink), /radii/);

const licenseHash = createHash('sha256').update(readFileSync('LICENSE')).digest('hex');
assert.equal(licenseHash, 'bdf25446b6d0bbc4bed1b9e316026da6cff070ca4f3df91d309e22319f57c83d');
console.log(JSON.stringify({ result: 'PASS', dimensions: [decoded.width, decoded.height], bytes: bytes.length,
  sha256: createHash('sha256').update(bytes).digest('hex'), checkedTextRuns: textPlacements.length,
  glyphs: supported.length, quoteLines: quoteRuns.map(run => run.text), licenseUnchanged: true,
  crcCorruptionRejected: true }, null, 2));
