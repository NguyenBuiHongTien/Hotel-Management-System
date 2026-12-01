import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            const { host, origin } = request.headers;
            // A request from the local Vite page is same-origin with this proxy.
            if (host && origin === `http://${host}` && /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host)) {
              proxyRequest.removeHeader('origin');
            }
          });
        },
      },
    },
  },
  plugins: [
    react({
      include: '**/*.{js,jsx,ts,tsx}',
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
    css: true,
  },
});
