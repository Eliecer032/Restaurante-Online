import assert from 'node:assert/strict';
import test from 'node:test';
import {
  estimateDataUrlBytes,
  formatImageSizeLabel,
  isSupportedImageFile,
  isUploadedDataImage
} from '../src/utils/imageUpload.ts';

test('isUploadedDataImage identifies data:image URLs accurately', () => {
  assert.equal(isUploadedDataImage('data:image/webp;base64,UklGRh4='), true);
  assert.equal(isUploadedDataImage('  data:image/png;base64,iVBORw0= '), true);
  assert.equal(isUploadedDataImage('https://example.com/logo.png'), false);
  assert.equal(isUploadedDataImage(''), false);
});

test('estimateDataUrlBytes and formatImageSizeLabel measure uploaded image payloads', () => {
  const sampleBase64 = 'A'.repeat(4096);
  const dataUrl = `data:image/webp;base64,${sampleBase64}`;
  assert.equal(estimateDataUrlBytes(dataUrl), 3072);
  assert.equal(formatImageSizeLabel(dataUrl), '3 KB');
  assert.equal(formatImageSizeLabel('https://example.com/logo.png'), '');
});

test('isSupportedImageFile accepts standard and SVG image formats from devices', () => {
  assert.equal(isSupportedImageFile({ type: 'image/png', name: 'logo.png' }), true);
  assert.equal(isSupportedImageFile({ type: 'image/webp', name: 'logo.webp' }), true);
  assert.equal(isSupportedImageFile({ type: 'image/svg+xml', name: 'marca.svg' }), true);
  assert.equal(isSupportedImageFile({ type: '', name: 'foto-local.JPEG' }), true);
  assert.equal(isSupportedImageFile({ type: 'application/pdf', name: 'menu.pdf' }), false);
  assert.equal(isSupportedImageFile({ type: 'text/plain', name: 'notas.txt' }), false);
});
