
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const cesiumSource = path.resolve(
  __dirname,
  'node_modules/cesium/Build/Cesium'
);

const cesiumTarget = path.resolve(__dirname, 'public/cesium');

function copyCesiumAssets() {
  return {
    name: 'copy-cesium-assets',
    configResolved() {
      const folders = ['Workers', 'ThirdParty', 'Assets', 'Widgets'];

      fs.mkdirSync(cesiumTarget, { recursive: true });

      for (const folder of folders) {
        const source = path.join(cesiumSource, folder);
        const target = path.join(cesiumTarget, folder);

        if (!fs.existsSync(source)) {
          throw new Error(`Cesium asset folder not found: ${source}`);
        }

        fs.cpSync(source, target, {
          recursive: true,
          force: true,
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    copyCesiumAssets(),
    {
      name: 'copy-unbundled-src-assets',
      apply: 'build',
      closeBundle() {
        const distDir = path.resolve(__dirname, 'dist');
        const srcAssets = path.resolve(__dirname, 'src/assets');
        const distAssets = path.resolve(distDir, 'src/assets');

        if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
          fs.cpSync(srcAssets, distAssets, {
            recursive: true,
            force: true,
          });
        }
      },
    },
  ],

  define: {
    CESIUM_BASE_URL: JSON.stringify('/cesium/'),
  },

  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'lucide-react',
    ],
  },

  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },

  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
