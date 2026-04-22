import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@core': resolve(__dirname, 'src/core'),
      '@managers': resolve(__dirname, 'src/managers'),
      '@objects': resolve(__dirname, 'src/objects'),
      '@scenes': resolve(__dirname, 'src/scenes'),
      '@sprites': resolve(__dirname, 'src/sprites'),
      '@windows': resolve(__dirname, 'src/windows'),
      '@types': resolve(__dirname, 'src/types'),
      '@utils': resolve(__dirname, 'src/utils'),
    },
  },
  build: {
    outDir: 'dist-ts',
    sourcemap: true,
    lib: {
      // Single IIFE entry that loads everything — mirrors the original
      // script-tag load chain used in template/index.html
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'RPGCorescript',
      formats: ['iife', 'es'],
      fileName: (format) => `rpg_corescript.${format === 'iife' ? 'iife' : 'esm'}.js`,
    },
    rollupOptions: {
      // PIXI is vendored in js/libs/pixi.js and loaded separately via <script>,
      // so it stays external for the IIFE build and is accessed as window.PIXI.
      external: ['pixi.js'],
      output: {
        globals: {
          'pixi.js': 'PIXI',
        },
      },
    },
  },
});
