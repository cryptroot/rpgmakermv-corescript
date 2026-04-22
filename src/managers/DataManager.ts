//-----------------------------------------------------------------------------
// DataManager
//
// The static class that manages the database and game objects.

import { format, padZero } from '@utils';
import { Decrypter } from '../core/Decrypter';
import { Graphics } from '../core/Graphics';
import { JsonEx } from '../core/JsonEx';
import { ResourceHandler } from '../core/ResourceHandler';
import { Utils } from '../core/Utils';
import { BattleManager } from './BattleManager';
import { ImageManager } from './ImageManager';
import { SceneManager } from './SceneManager';
import { StorageManager } from './StorageManager';

interface DatabaseFile {
    name: string;
    src: string;
}

interface SavefileInfo {
    globalId: string;
    title: string;
    characters: [string, number][];
    faces: [string, number][];
    playtime: string;
    timestamp: number;
}

export class DataManager {
    static _globalId: string        = 'RPGMV';
    static _lastAccessedId: number  = 1;
    static _errorUrl: string | null = null;
    static _autoSaveFileId: number  = 0;
    static _globalInfo: any[] | null = null;
    static _mapLoader: (() => void) | null = null;

    static _databaseFiles: DatabaseFile[] = [
        { name: '$dataActors',       src: 'Actors.json'       },
        { name: '$dataClasses',      src: 'Classes.json'      },
        { name: '$dataSkills',       src: 'Skills.json'       },
        { name: '$dataItems',        src: 'Items.json'        },
        { name: '$dataWeapons',      src: 'Weapons.json'      },
        { name: '$dataArmors',       src: 'Armors.json'       },
        { name: '$dataEnemies',      src: 'Enemies.json'      },
        { name: '$dataTroops',       src: 'Troops.json'       },
        { name: '$dataStates',       src: 'States.json'       },
        { name: '$dataAnimations',   src: 'Animations.json'   },
        { name: '$dataTilesets',     src: 'Tilesets.json'     },
        { name: '$dataCommonEvents', src: 'CommonEvents.json' },
        { name: '$dataSystem',       src: 'System.json'       },
        { name: '$dataMapInfos',     src: 'MapInfos.json'     }
    ];

    static loadDatabase(): void {
        const test = this.isBattleTest() || this.isEventTest();
        const prefix = test ? 'Test_' : '';
        for (let i = 0; i < this._databaseFiles.length; i++) {
            const name = this._databaseFiles[i].name;
            const src = this._databaseFiles[i].src;
            this.loadDataFile(name, prefix + src);
        }
        if (this.isEventTest()) {
            this.loadDataFile('$testEvent', prefix + 'Event.json');
        }
    }

    static loadDataFile(name: string, src: string): void {
        const xhr = new XMLHttpRequest();
        const url = 'data/' + src;
        xhr.open('GET', url);
        xhr.overrideMimeType('application/json');
        xhr.onload = function() {
            if (xhr.status < 400) {
                (window as any)[name] = JSON.parse(xhr.responseText);
                DataManager.onLoad((window as any)[name]);
            }
        };
        xhr.onerror = DataManager._mapLoader || function() {
            DataManager._errorUrl = DataManager._errorUrl || url;
        };
        (window as any)[name] = null;
        xhr.send();
    }

    static isDatabaseLoaded(): boolean {
        this.checkError();
        for (let i = 0; i < this._databaseFiles.length; i++) {
            if (!(window as any)[this._databaseFiles[i].name]) {
                return false;
            }
        }
        return true;
    }

    static loadMapData(mapId: number): void {
        if (mapId > 0) {
            const filename = format('Map%1.json', padZero(mapId, 3));
            this._mapLoader = ResourceHandler.createLoader(
                'data/' + filename,
                this.loadDataFile.bind(this, '$dataMap', filename)
            );
            this.loadDataFile('$dataMap', filename);
        } else {
            this.makeEmptyMap();
        }
    }

    static makeEmptyMap(): void {
        $dataMap = {} as any;
        $dataMap.data = [];
        $dataMap.events = [];
        $dataMap.width = 100;
        $dataMap.height = 100;
        $dataMap.scrollType = 3;
    }

    static isMapLoaded(): boolean {
        this.checkError();
        return !!$dataMap;
    }

    static onLoad(object: any): void {
        let array: any[];
        if (object === $dataMap) {
            this.extractMetadata(object);
            array = object.events;
        } else {
            array = object;
        }
        if (Array.isArray(array)) {
            for (let i = 0; i < array.length; i++) {
                const data = array[i];
                if (data && data.note !== undefined) {
                    this.extractMetadata(data);
                }
            }
        }
        if (object === $dataSystem) {
            Decrypter.hasEncryptedImages = !!object.hasEncryptedImages;
            Decrypter.hasEncryptedAudio = !!object.hasEncryptedAudio;
            // TODO(phase-5): import Scene_Boot directly once scenes module is converted
            (window as any).Scene_Boot.loadSystemImages();
        }
    }

    static extractMetadata(data: any): void {
        const re = /<([^<>:]+)(:?)([^>]*)>/g;
        data.meta = {};
        for (;;) {
            const match = re.exec(data.note);
            if (match) {
                if (match[2] === ':') {
                    data.meta[match[1]] = match[3];
                } else {
                    data.meta[match[1]] = true;
                }
            } else {
                break;
            }
        }
    }

    static checkError(): void {
        if (DataManager._errorUrl) {
            throw new Error('Failed to load: ' + DataManager._errorUrl);
        }
    }

    static isBattleTest(): boolean {
        return Utils.isOptionValid('btest');
    }

    static isEventTest(): boolean {
        return Utils.isOptionValid('etest');
    }

    static isSkill(item: any): boolean {
        return item && $dataSkills!.includes(item);
    }

    static isItem(item: any): boolean {
        return item && $dataItems!.includes(item);
    }

    static isWeapon(item: any): boolean {
        return item && $dataWeapons!.includes(item);
    }

    static isArmor(item: any): boolean {
        return item && $dataArmors!.includes(item);
    }

    static createGameObjects(): void {
        // TODO(phase-4): replace (window as any) references with direct imports
        const w = window as any;
        $gameTemp          = new w.Game_Temp();
        $gameSystem        = new w.Game_System();
        $gameScreen        = new w.Game_Screen();
        $gameTimer         = new w.Game_Timer();
        $gameMessage       = new w.Game_Message();
        $gameSwitches      = new w.Game_Switches();
        $gameVariables     = new w.Game_Variables();
        $gameSelfSwitches  = new w.Game_SelfSwitches();
        $gameActors        = new w.Game_Actors();
        $gameParty         = new w.Game_Party();
        $gameTroop         = new w.Game_Troop();
        $gameMap           = new w.Game_Map();
        $gamePlayer        = new w.Game_Player();
    }

    static setupNewGame(): void {
        this.createGameObjects();
        this.selectSavefileForNewGame();
        $gameParty.setupStartingMembers();
        $gamePlayer.reserveTransfer($dataSystem.startMapId,
            $dataSystem.startX, $dataSystem.startY);
        Graphics.frameCount = 0;
        SceneManager.resetFrameCount();
    }

    static setupBattleTest(): void {
        this.createGameObjects();
        $gameParty.setupBattleTest();
        BattleManager.setup($dataSystem.testTroopId, true, false);
        BattleManager.setBattleTest(true);
        BattleManager.playBattleBgm();
    }

    static setupEventTest(): void {
        this.createGameObjects();
        this.selectSavefileForNewGame();
        $gameParty.setupStartingMembers();
        $gamePlayer.reserveTransfer(-1, 8, 6);
        $gamePlayer.setTransparent(false);
    }

    static loadGlobalInfo(): any[] {
        if (this._globalInfo) {
            return this._globalInfo;
        }
        let json: string | null;
        try {
            json = StorageManager.load(0);
        } catch (e) {
            console.error(e);
            return [];
        }
        if (json) {
            this._globalInfo = JSON.parse(json);
            for (let i = 1; i <= this.maxSavefiles(); i++) {
                if (!StorageManager.exists(i)) {
                    delete this._globalInfo![i];
                }
            }
            return this._globalInfo!;
        } else {
            return (this._globalInfo = []);
        }
    }

    static saveGlobalInfo(info: any[]): void {
        this._globalInfo = null;
        StorageManager.save(0, JSON.stringify(info));
    }

    static isThisGameFile(savefileId: number): boolean {
        const globalInfo = this.loadGlobalInfo();
        if (globalInfo && globalInfo[savefileId]) {
            if (StorageManager.isLocalMode()) {
                return true;
            } else {
                const savefile = globalInfo[savefileId];
                return (savefile.globalId === this._globalId &&
                        savefile.title === $dataSystem.gameTitle);
            }
        } else {
            return false;
        }
    }

    static isAnySavefileExists(): boolean {
        const globalInfo = this.loadGlobalInfo();
        if (globalInfo) {
            for (let i = 1; i < globalInfo.length; i++) {
                if (this.isThisGameFile(i)) {
                    return true;
                }
            }
        }
        return false;
    }

    static latestSavefileId(): number {
        const globalInfo = this.loadGlobalInfo();
        let savefileId = 1;
        let timestamp = 0;
        if (globalInfo) {
            for (let i = 1; i < globalInfo.length; i++) {
                if (this.isThisGameFile(i) && globalInfo[i].timestamp > timestamp) {
                    timestamp = globalInfo[i].timestamp;
                    savefileId = i;
                }
            }
        }
        return savefileId;
    }

    static loadAllSavefileImages(): void {
        const globalInfo = this.loadGlobalInfo();
        if (globalInfo) {
            for (let i = 1; i < globalInfo.length; i++) {
                if (this.isThisGameFile(i)) {
                    const info = globalInfo[i];
                    this.loadSavefileImages(info);
                }
            }
        }
    }

    static loadSavefileImages(info: SavefileInfo): void {
        if (info.characters) {
            for (let i = 0; i < info.characters.length; i++) {
                ImageManager.reserveCharacter(info.characters[i][0]);
            }
        }
        if (info.faces) {
            for (let j = 0; j < info.faces.length; j++) {
                ImageManager.reserveFace(info.faces[j][0]);
            }
        }
    }

    static maxSavefiles(): number {
        return 20;
    }

    static saveGame(savefileId: number): boolean {
        try {
            StorageManager.backup(savefileId);
            return this.saveGameWithoutRescue(savefileId);
        } catch (e) {
            console.error(e);
            try {
                StorageManager.remove(savefileId);
                StorageManager.restoreBackup(savefileId);
            } catch (e2) {
                // ignore
            }
            return false;
        }
    }

    static loadGame(savefileId: number): boolean {
        try {
            return this.loadGameWithoutRescue(savefileId);
        } catch (e) {
            console.error(e);
            return false;
        }
    }

    static loadSavefileInfo(savefileId: number): SavefileInfo | null {
        const globalInfo = this.loadGlobalInfo();
        return (globalInfo && globalInfo[savefileId]) ? globalInfo[savefileId] : null;
    }

    static lastAccessedSavefileId(): number {
        return this._lastAccessedId;
    }

    static saveGameWithoutRescue(savefileId: number): boolean {
        const json = JsonEx.stringify(this.makeSaveContents());
        if (json.length >= 200000) {
            console.warn('Save data too big!');
        }
        StorageManager.save(savefileId, json);
        this._lastAccessedId = savefileId;
        const globalInfo = this.loadGlobalInfo() || [];
        globalInfo[savefileId] = this.makeSavefileInfo();
        this.saveGlobalInfo(globalInfo);
        return true;
    }

    static loadGameWithoutRescue(savefileId: number): boolean {
        if (this.isThisGameFile(savefileId)) {
            const json = StorageManager.load(savefileId);
            this.createGameObjects();
            this.extractSaveContents(JsonEx.parse(json!));
            this._lastAccessedId = savefileId;
            return true;
        } else {
            return false;
        }
    }

    static selectSavefileForNewGame(): void {
        const globalInfo = this.loadGlobalInfo();
        this._lastAccessedId = 1;
        if (globalInfo) {
            const numSavefiles = Math.max(0, globalInfo.length - 1);
            if (numSavefiles < this.maxSavefiles()) {
                this._lastAccessedId = numSavefiles + 1;
            } else {
                let timestamp = Number.MAX_VALUE;
                for (let i = 1; i < globalInfo.length; i++) {
                    if (!globalInfo[i]) {
                        this._lastAccessedId = i;
                        break;
                    }
                    if (globalInfo[i].timestamp < timestamp) {
                        timestamp = globalInfo[i].timestamp;
                        this._lastAccessedId = i;
                    }
                }
            }
        }
    }

    static makeSavefileInfo(): SavefileInfo {
        const info: any = {};
        info.globalId   = this._globalId;
        info.title      = $dataSystem.gameTitle;
        info.characters = $gameParty.charactersForSavefile();
        info.faces      = $gameParty.facesForSavefile();
        info.playtime   = $gameSystem.playtimeText();
        info.timestamp  = Date.now();
        return info;
    }

    static makeSaveContents(): Record<string, any> {
        // A save data does not contain $gameTemp, $gameMessage, and $gameTroop.
        const contents: Record<string, any> = {};
        contents.system       = $gameSystem;
        contents.screen       = $gameScreen;
        contents.timer        = $gameTimer;
        contents.switches     = $gameSwitches;
        contents.variables    = $gameVariables;
        contents.selfSwitches = $gameSelfSwitches;
        contents.actors       = $gameActors;
        contents.party        = $gameParty;
        contents.map          = $gameMap;
        contents.player       = $gamePlayer;
        return contents;
    }

    static extractSaveContents(contents: Record<string, any>): void {
        $gameSystem        = contents.system;
        $gameScreen        = contents.screen;
        $gameTimer         = contents.timer;
        $gameSwitches      = contents.switches;
        $gameVariables     = contents.variables;
        $gameSelfSwitches  = contents.selfSwitches;
        $gameActors        = contents.actors;
        $gameParty         = contents.party;
        $gameMap           = contents.map;
        $gamePlayer        = contents.player;
    }

    static setAutoSaveFileId(autoSaveFileId: number): void {
        this._autoSaveFileId = autoSaveFileId;
    }

    static isAutoSaveFileId(saveFileId: number): boolean {
        return this._autoSaveFileId !== 0 && this._autoSaveFileId === saveFileId;
    }

    static autoSaveGame(): void {
        if (this._autoSaveFileId !== 0 && !this.isEventTest() && $gameSystem.isSaveEnabled()) {
            $gameSystem.onBeforeSave();
            if (this.saveGame(this._autoSaveFileId)) {
                StorageManager.cleanBackup(this._autoSaveFileId);
            }
        }
    }
}
