import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
// `npm run dev:phone` serves over HTTPS on the local network: browsers only expose WebGPU and tilt on secure origins.
// some hosts serve the page from an opaque origin, where crossorigin tags fail to load
const plainTags = { name: 'plain-tags', enforce: 'post', transformIndexHtml: { order: 'post', handler: (h) => h.replaceAll(' crossorigin', '') } };

export default defineConfig(({ mode }) => ({ base: './', plugins: mode === 'phone' ? [plainTags, basicSsl()] : [plainTags], build: { target: 'esnext', chunkSizeWarningLimit: 2000 } }));
