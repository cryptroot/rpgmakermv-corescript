/**
 * Global variable declarations for RPG Maker MV CoreScript.
 *
 * These 28 globals are declared in DataManager.js and accessed throughout all
 * modules. They are kept as globals for Phase 0-5 compatibility; the data
 * model phase (Phase 6+) will restructure them into a typed store.
 *
 * Types are updated incrementally as each module is converted:
 *   Phase 2 (core)     → no globals changed
 *   Phase 3 (managers) → no globals changed
 *   Phase 4 (objects)  → $game* types updated to real class types
 *   Phase 6 (data)     → $data* types updated to real interface types
 */

// ---------------------------------------------------------------------------
// $data* globals — static database loaded from JSON files in data/
// Type: DataXxx interfaces (defined in src/types/data.ts, updated in Phase 6)
// ---------------------------------------------------------------------------

// TODO(phase-6): replace `any[]` with DataActor[]
declare let $dataActors: any[] | null;
// TODO(phase-6): replace `any[]` with DataClass[]
declare let $dataClasses: any[] | null;
// TODO(phase-6): replace `any[]` with DataSkill[]
declare let $dataSkills: any[] | null;
// TODO(phase-6): replace `any[]` with DataItem[]
declare let $dataItems: any[] | null;
// TODO(phase-6): replace `any[]` with DataWeapon[]
declare let $dataWeapons: any[] | null;
// TODO(phase-6): replace `any[]` with DataArmor[]
declare let $dataArmors: any[] | null;
// TODO(phase-6): replace `any[]` with DataEnemy[]
declare let $dataEnemies: any[] | null;
// TODO(phase-6): replace `any[]` with DataTroop[]
declare let $dataTroops: any[] | null;
// TODO(phase-6): replace `any[]` with DataState[]
declare let $dataStates: any[] | null;
// TODO(phase-6): replace `any[]` with DataAnimation[]
declare let $dataAnimations: any[] | null;
// TODO(phase-6): replace `any[]` with DataTileset[]
declare let $dataTilesets: any[] | null;
// TODO(phase-6): replace `any[]` with DataCommonEvent[]
declare let $dataCommonEvents: any[] | null;
// TODO(phase-6): replace with DataSystem
declare let $dataSystem: any | null;
// TODO(phase-6): replace `any[]` with DataMapInfo[]
declare let $dataMapInfos: any[] | null;
// TODO(phase-6): replace with DataMap
declare let $dataMap: any | null;

// ---------------------------------------------------------------------------
// $game* globals — mutable game state, serialized to/from save files
// Type: Game_Xxx classes (updated in Phase 4 as classes are converted)
// ---------------------------------------------------------------------------

// TODO(phase-4): replace with Game_Temp
declare let $gameTemp: any | null;
// TODO(phase-4): replace with Game_System
declare let $gameSystem: any | null;
// TODO(phase-4): replace with Game_Screen
declare let $gameScreen: any | null;
// TODO(phase-4): replace with Game_Timer
declare let $gameTimer: any | null;
// TODO(phase-4): replace with Game_Message
declare let $gameMessage: any | null;
// TODO(phase-4): replace with Game_Switches
declare let $gameSwitches: any | null;
// TODO(phase-4): replace with Game_Variables
declare let $gameVariables: any | null;
// TODO(phase-4): replace with Game_SelfSwitches
declare let $gameSelfSwitches: any | null;
// TODO(phase-4): replace with Game_Actors
declare let $gameActors: any | null;
// TODO(phase-4): replace with Game_Party
declare let $gameParty: any | null;
// TODO(phase-4): replace with Game_Troop
declare let $gameTroop: any | null;
// TODO(phase-4): replace with Game_Map
declare let $gameMap: any | null;
// TODO(phase-4): replace with Game_Player
declare let $gamePlayer: any | null;

// ---------------------------------------------------------------------------
// Misc globals
// ---------------------------------------------------------------------------

// Used only when running as an event test (Utils.isOptionValid('etest'))
// TODO(phase-4): replace with a proper event data type
declare let $testEvent: any | null;

// Plugin definitions array injected by the RPG Maker editor into plugins.js
declare const $plugins: Array<{
  name: string;
  status: boolean;
  description: string;
  parameters: Record<string, string>;
}>;
