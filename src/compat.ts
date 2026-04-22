/**
 * Window compatibility shim.
 *
 * Assigns all exported classes to `window` so existing JavaScript plugins can
 * continue to monkey-patch them via prototype assignment (the standard RPG
 * Maker MV plugin pattern).
 *
 * This file is imported last from src/index.ts, after all modules have been
 * loaded, ensuring every class is registered before any plugin scripts execute.
 *
 * Usage pattern expected by plugins:
 *   var _Scene_Map_update = Scene_Map.prototype.update;
 *   Scene_Map.prototype.update = function() { _Scene_Map_update.call(this); ... };
 *
 * Entries are added here phase-by-phase as classes are converted:
 *   Phase 2 → core classes (Bitmap, Graphics, Sprite, Window, …)
 *   Phase 3 → managers (DataManager, SceneManager, BattleManager, …)
 *   Phase 4 → Game_* objects
 *   Phase 5 → Scene_*, Sprite_*, Window_*
 */

type WindowWithGlobals = Window & typeof globalThis & Record<string, unknown>;

const _win = window as WindowWithGlobals;

// ---------------------------------------------------------------------------
// Phase 2 — core
// TODO: uncomment as each class is added to src/core/
// ---------------------------------------------------------------------------
// import { Utils, Graphics, Bitmap, Point, Rectangle, Sprite, Tilemap, … } from './core';
// _win.Utils = Utils;
// _win.Graphics = Graphics;
// … etc.

// ---------------------------------------------------------------------------
// Phase 3 — managers
// TODO: uncomment as each manager is added to src/managers/
// ---------------------------------------------------------------------------
// import { DataManager, SceneManager, BattleManager, … } from './managers';
// _win.DataManager = DataManager;
// … etc.

// ---------------------------------------------------------------------------
// Phase 4 — objects
// TODO: uncomment as each Game_* class is added to src/objects/
// ---------------------------------------------------------------------------
// import { Game_Actor, Game_Party, … } from './objects';
// _win.Game_Actor = Game_Actor;
// … etc.

// ---------------------------------------------------------------------------
// Phase 5 — scenes, sprites, windows
// TODO: uncomment as each class is added to its module
// ---------------------------------------------------------------------------
// import { Scene_Boot, Scene_Map, … } from './scenes';
// import { Sprite_Actor, Spriteset_Map, … } from './sprites';
// import { Window_Base, Window_Selectable, … } from './windows';
// _win.Scene_Boot = Scene_Boot;
// … etc.

// Suppress "unused variable" lint in this stub file.
void _win;
