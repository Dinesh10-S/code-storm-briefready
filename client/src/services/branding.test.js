import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CODE_STORM_LOCKUP_JPEG } from '../assets/brandExportAssets.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const publicBrandDir = path.resolve(currentDir, '../../public/brand');

function readAsset(name) {
  return fs.readFileSync(path.join(publicBrandDir, name));
}

test('CODE STORM wordmark and emblem are valid PNG assets in the public brand folder', () => {
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of ['code-storm-wordmark.png', 'code-storm-emblem.png']) {
    const bytes = readAsset(name);
    assert.ok(bytes.length > 10_000, `${name} should contain the full-resolution artwork`);
    assert.deepEqual(bytes.subarray(0, 8), pngSignature, `${name} must be a PNG`);
  }
});

test('CODE STORM export lockup is an embedded JPEG data URI', () => {
  assert.match(CODE_STORM_LOCKUP_JPEG, /^data:image\/jpeg;base64,/);
  const bytes = Buffer.from(CODE_STORM_LOCKUP_JPEG.split(',')[1], 'base64');
  assert.equal(bytes[0], 0xff);
  assert.equal(bytes[1], 0xd8);
  assert.ok(bytes.length > 30_000);
});
