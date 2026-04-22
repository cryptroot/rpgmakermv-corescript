/**
 * Top-level entry point for the TypeScript corescript.
 *
 * Mirrors the script-tag load order from template/index.html:
 *   rpg_core → rpg_managers → rpg_objects → rpg_scenes, rpg_sprites, rpg_windows
 *
 * When built as an IIFE (vite build), this produces a single bundle that is a
 * drop-in replacement for the six concatenated JS files.
 *
 * When loaded as ES modules (vite build --mode esm), each module tree-shakes
 * independently.
 */

// Modules are imported in dependency order.
export * from './utils';
export * from './core';
export * from './managers';
export * from './objects';
export * from './scenes';
export * from './sprites';
export * from './windows';

// Compatibility shim — exposes all classes on window for JS plugins.
// This is imported last so all exports are registered before plugin scripts run.
import './compat';

// Entry point — equivalent of js/main.js
// Runs only in a browser context (not during tests or library builds).
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  // TODO(phase-7): uncomment once managers and scenes are converted
  // PluginManager.setup($plugins);
  // window.onload = function () { SceneManager.run(Scene_Boot); };
}
