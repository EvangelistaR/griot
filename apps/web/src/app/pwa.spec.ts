import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { metadata, viewport } from './layout';
import manifest from './manifest';

vi.mock('./globals.css', () => ({}));

describe('Spec 009 — PWA metadata and assets', () => {
  it('declares the installable app identity and required icon purposes', () => {
    const appManifest = manifest();
    expect(appManifest).toMatchObject({
      name: 'Griot',
      short_name: 'Griot',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      theme_color: '#7165e8',
      background_color: '#fbfcfe',
    });
    expect(appManifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: '/icons/griot-192.png', sizes: '192x192', purpose: 'any' }),
        expect.objectContaining({ src: '/icons/griot-512.png', sizes: '512x512', purpose: 'any' }),
        expect.objectContaining({
          src: '/icons/griot-maskable-512.png',
          sizes: '512x512',
          purpose: 'maskable',
        }),
      ]),
    );
  });

  it('links the manifest and declares matching theme and Apple standalone metadata', () => {
    expect(metadata.manifest).toBe('/manifest.webmanifest');
    expect(metadata.icons).toMatchObject({ apple: '/apple-touch-icon.png' });
    expect(metadata.appleWebApp).toMatchObject({ capable: true, title: 'Griot' });
    expect(viewport.themeColor).toBe('#7165e8');
  });

  it.each([
    ['icons/griot-192.png', 192],
    ['icons/griot-512.png', 512],
    ['icons/griot-maskable-512.png', 512],
    ['apple-touch-icon.png', 180],
  ])('serves a valid %s PNG with the required dimensions', (assetPath, size) => {
    const image = readFileSync(join(__dirname, '../../public', assetPath));
    expect(image.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(image.readUInt32BE(16)).toBe(size);
    expect(image.readUInt32BE(20)).toBe(size);
  });
});
