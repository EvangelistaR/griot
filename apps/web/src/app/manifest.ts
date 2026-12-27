import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Griot',
    short_name: 'Griot',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: '#7165e8',
    background_color: '#fbfcfe',
    icons: [
      {
        src: '/icons/griot-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/griot-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/griot-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
