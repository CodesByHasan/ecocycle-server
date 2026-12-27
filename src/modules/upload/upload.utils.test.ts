import assert from 'node:assert/strict';
import test from 'node:test';
import { detectImageType } from './upload.utils';

test('detectImageType recognises real JPEG, PNG and WebP signatures', () => {
  assert.equal(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00])), 'jpeg');
  assert.equal(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])), 'png');
  assert.equal(detectImageType(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')])), 'webp');
});

test('detectImageType rejects a text file renamed to .png', () => {
  assert.equal(detectImageType(Buffer.from('not an image at all')), null);
});
