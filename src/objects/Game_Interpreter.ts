//-----------------------------------------------------------------------------
// Game_Interpreter
//
// The interpreter for running event commands.

import { randomInt } from '@utils';
import { JsonEx } from '../core/JsonEx';
import { AudioManager } from '../managers/AudioManager';
import { ImageManager } from '../managers/ImageManager';
import { SceneManager } from '../managers/SceneManager';
import { SoundManager } from '../managers/SoundManager';
import { BattleManager } from '../managers/BattleManager';
import { DataManager } from '../managers/DataManager';
import { TextManager } from '../managers/TextManager';
import { Game_Character } from './Game_Character';

export class Game_Interpreter {
    _depth: number;
    _branch: { [indent: number]: any };
    _params: any[];
    _indent: number;
    _frameCount: number;
    _freezeChecker: number;
    _mapId: number;
    _eventId: number;
    _list: any[] | null;
    _index: number;
    _waitCount: number;
    _waitMode: string;
    _comments: string | string[];
    _eventInfo: any;
    _character: any;
    _childInterpreter: Game_Interpreter | null;
    _imageReservationId: any;

    constructor(depth?: number) {
        this._depth = depth || 0;
        this.checkOverflow();
        this.clear();
        this._branch = {};
        this._params = [];
        this._indent = 0;
        this._frameCount = 0;
        this._freezeChecker = 0;
    }

    checkOverflow(): void {
        if (this._depth >= 100) {
            throw new Error('Common event calls exceeded the limit');
        }
    }

    clear(): void {
        this._mapId = 0;
        this._eventId = 0;
        this._list = null;
        this._index = 0;
        this._waitCount = 0;
        this._waitMode = '';
        this._comments = '';
        this._eventInfo = null;
        this._character = null;
        this._childInterpreter = null;
    }

    setup(list: any[], eventId?: number): void {
        this.clear();
        this._mapId = $gameMap.mapId();
        this._eventId = eventId || 0;
        this._list = list;
        Game_Interpreter.requestImages(list);
    }

    eventId(): number {
        return this._eventId;
    }

    isOnCurrentMap(): boolean {
        return this._mapId === $gameMap.mapId();
    }

    setEventInfo(eventInfo: any): void {
        this._eventInfo = eventInfo;
    }

    setupReservedCommonEvent(): boolean {
        if ($gameTemp.isCommonEventReserved()) {
            this.setup($gameTemp.reservedCommonEvent().list);
            this.setEventInfo({ eventType: 'common_event', commonEventId: $gameTemp.reservedCommonEventId() });
            $gameTemp.clearCommonEvent();
            return true;
        } else {
            return false;
        }
    }

    isRunning(): boolean {
        return !!this._list;
    }

    update(): void {
        while (this.isRunning()) {
            if (this.updateChild() || this.updateWait()) {
                break;
            }
            if (SceneManager.isSceneChanging()) {
                break;
            }
            if (!this.executeCommand()) {
                break;
            }
            if (this.checkFreeze()) {
                break;
            }
        }
    }

    updateChild(): boolean {
        if (this._childInterpreter) {
            this._childInterpreter.update();
            if (this._childInterpreter.isRunning()) {
                return true;
            } else {
                this._childInterpreter = null;
            }
        }
        return false;
    }

    updateWait(): boolean {
        return this.updateWaitCount() || this.updateWaitMode();
    }

    updateWaitCount(): boolean {
        if (this._waitCount > 0) {
            this._waitCount--;
            return true;
        }
        return false;
    }

    updateWaitMode(): boolean {
        var waiting = false;
        switch (this._waitMode) {
        case 'message':
            waiting = $gameMessage.isBusy();
            break;
        case 'transfer':
            waiting = $gamePlayer.isTransferring();
            break;
        case 'scroll':
            waiting = $gameMap.isScrolling();
            break;
        case 'route':
            waiting = this._character.isMoveRouteForcing();
            break;
        case 'animation':
            waiting = this._character.isAnimationPlaying();
            break;
        case 'balloon':
            waiting = this._character.isBalloonPlaying();
            break;
        case 'gather':
            waiting = $gamePlayer.areFollowersGathering();
            break;
        case 'action':
            waiting = BattleManager.isActionForced();
            break;
        case 'video':
            waiting = (window as any).Graphics.isVideoPlaying();
            break;
        case 'image':
            waiting = !ImageManager.isReady();
            break;
        }
        if (!waiting) {
            this._waitMode = '';
        }
        return waiting;
    }

    setWaitMode(waitMode: string): void {
        this._waitMode = waitMode;
    }

    wait(duration: number): void {
        this._waitCount = duration;
    }

    fadeSpeed(): number {
        return 24;
    }

    executeCommand(): boolean {
        var command = this.currentCommand();
        if (command) {
            this._params = command.parameters;
            this._indent = command.indent;
            var methodName = 'command' + command.code;
            if (typeof (this as any)[methodName] === 'function') {
                try {
                    if (!(this as any)[methodName]()) {
                        return false;
                    }
                } catch (error: any) {
                    for (var key in this._eventInfo) {
                        error[key] = this._eventInfo[key];
                    }
                    error.eventCommand = error.eventCommand || "other";
                    error.line = error.line || this._index + 1;
                    throw error;
                }
            }
            this._index++;
        } else {
            this.terminate();
        }
        return true;
    }

    checkFreeze(): boolean {
        if (this._frameCount !== (window as any).Graphics.frameCount) {
            this._frameCount = (window as any).Graphics.frameCount;
            this._freezeChecker = 0;
        }
        if (this._freezeChecker++ >= 100000) {
            return true;
        } else {
            return false;
        }
    }

    terminate(): void {
        this._list = null;
        this._comments = '';
    }

    skipBranch(): void {
        while (this._list![this._index + 1].indent > this._indent) {
            this._index++;
        }
    }

    currentCommand(): any {
        return this._list![this._index];
    }

    nextEventCode(): number {
        var command = this._list![this._index + 1];
        if (command) {
            return command.code;
        } else {
            return 0;
        }
    }

    iterateActorId(param: number, callback: (actor: any) => void): void {
        if (param === 0) {
            $gameParty.members().forEach(callback);
        } else {
            var actor = $gameActors.actor(param);
            if (actor) {
                callback(actor);
            }
        }
    }

    iterateActorEx(param1: number, param2: number, callback: (actor: any) => void): void {
        if (param1 === 0) {
            this.iterateActorId(param2, callback);
        } else {
            this.iterateActorId($gameVariables.value(param2), callback);
        }
    }

    iterateActorIndex(param: number, callback: (actor: any) => void): void {
        if (param < 0) {
            $gameParty.members().forEach(callback);
        } else {
            var actor = $gameParty.members()[param];
            if (actor) {
                callback(actor);
            }
        }
    }

    iterateEnemyIndex(param: number, callback: (enemy: any) => void): void {
        if (param < 0) {
            $gameTroop.members().forEach(callback);
        } else {
            var enemy = $gameTroop.members()[param];
            if (enemy) {
                callback(enemy);
            }
        }
    }

    iterateBattler(param1: number, param2: number, callback: (battler: any) => void): void {
        if ($gameParty.inBattle()) {
            if (param1 === 0) {
                this.iterateEnemyIndex(param2, callback);
            } else {
                this.iterateActorId(param2, callback);
            }
        }
    }

    character(param: number): any {
        if ($gameParty.inBattle()) {
            return null;
        } else if (param < 0) {
            return $gamePlayer;
        } else if (this.isOnCurrentMap()) {
            return $gameMap.event(param > 0 ? param : this._eventId);
        } else {
            return null;
        }
    }

    operateValue(operation: number, operandType: number, operand: number): number {
        var value = operandType === 0 ? operand : $gameVariables.value(operand);
        return operation === 0 ? value : -value;
    }

    changeHp(target: any, value: number, allowDeath: boolean): void {
        if (target.isAlive()) {
            if (!allowDeath && target.hp <= -value) {
                value = 1 - target.hp;
            }
            target.gainHp(value);
            if (target.isDead()) {
                target.performCollapse();
            }
        }
    }

    // Show Text
    command101(): boolean {
        const params: any[] = this._params;
        if (!$gameMessage.isBusy()) {
            $gameMessage.setFaceImage(params[0], params[1]);
            $gameMessage.setBackground(params[2]);
            $gameMessage.setPositionType(params[3]);
            while (this.nextEventCode() === 401) {  // Text data
                this._index++;
                $gameMessage.add(this.currentCommand().parameters[0]);
            }
            switch (this.nextEventCode()) {
            case 102:  // Show Choices
                this._index++;
                this.setupChoices(this.currentCommand().parameters);
                break;
            case 103:  // Input Number
                this._index++;
                this.setupNumInput(this.currentCommand().parameters);
                break;
            case 104:  // Select Item
                this._index++;
                this.setupItemChoice(this.currentCommand().parameters);
                break;
            }
            this._index++;
            this.setWaitMode('message');
        }
        return false;
    }

    // Show Choices
    command102(): boolean {
        if (!$gameMessage.isBusy()) {
            this.setupChoices(this._params);
            this._index++;
            this.setWaitMode('message');
        }
        return false;
    }

    setupChoices(params: any[]): void {
        var choices = [...params[0]];
        var cancelType = params[1];
        var defaultType = params.length > 2 ? params[2] : 0;
        var positionType = params.length > 3 ? params[3] : 2;
        var background = params.length > 4 ? params[4] : 0;
        if (cancelType >= choices.length) {
            cancelType = -2;
        }
        $gameMessage.setChoices(choices, defaultType, cancelType);
        $gameMessage.setChoiceBackground(background);
        $gameMessage.setChoicePositionType(positionType);
        $gameMessage.setChoiceCallback((n: number) => {
            this._branch[this._indent] = n;
        });
    }

    // When [**]
    command402(): boolean {
        const params: any[] = this._params;
        if (this._branch[this._indent] !== params[0]) {
            this.skipBranch();
        }
        return true;
    }

    // When Cancel
    command403(): boolean {
        if (this._branch[this._indent] >= 0) {
            this.skipBranch();
        }
        return true;
    }

    // Input Number
    command103(): boolean {
        if (!$gameMessage.isBusy()) {
            this.setupNumInput(this._params);
            this._index++;
            this.setWaitMode('message');
        }
        return false;
    }

    setupNumInput(params: any[]): void {
        $gameMessage.setNumberInput(params[0], params[1]);
    }

    // Select Item
    command104(): boolean {
        if (!$gameMessage.isBusy()) {
            this.setupItemChoice(this._params);
            this._index++;
            this.setWaitMode('message');
        }
        return false;
    }

    setupItemChoice(params: any[]): void {
        $gameMessage.setItemChoice(params[0], params[1] || 2);
    }

    // Show Scrolling Text
    command105(): boolean {
        const params: any[] = this._params;
        if (!$gameMessage.isBusy()) {
            $gameMessage.setScroll(params[0], params[1]);
            while (this.nextEventCode() === 405) {
                this._index++;
                $gameMessage.add(this.currentCommand().parameters[0]);
            }
            this._index++;
            this.setWaitMode('message');
        }
        return false;
    }

    // Comment
    command108(): boolean {
        const params: any[] = this._params;
        this._comments = [params[0]];
        while (this.nextEventCode() === 408) {
            this._index++;
            (this._comments as string[]).push(this.currentCommand().parameters[0]);
        }
        return true;
    }

    // Conditional Branch
    command111(): boolean {
        const params: any[] = this._params;
        var result = false;
        switch (params[0]) {
            case 0:  // Switch
                result = ($gameSwitches.value(params[1]) === (params[2] === 0));
                break;
            case 1:  // Variable
                var value1 = $gameVariables.value(params[1]);
                var value2;
                if (params[2] === 0) {
                    value2 = params[3];
                } else {
                    value2 = $gameVariables.value(params[3]);
                }
                switch (params[4]) {
                    case 0:  // Equal to
                        result = (value1 === value2);
                        break;
                    case 1:  // Greater than or Equal to
                        result = (value1 >= value2);
                        break;
                    case 2:  // Less than or Equal to
                        result = (value1 <= value2);
                        break;
                    case 3:  // Greater than
                        result = (value1 > value2);
                        break;
                    case 4:  // Less than
                        result = (value1 < value2);
                        break;
                    case 5:  // Not Equal to
                        result = (value1 !== value2);
                        break;
                }
                break;
            case 2:  // Self Switch
                if (this._eventId > 0) {
                    var key = [this._mapId, this._eventId, params[1]];
                    result = ($gameSelfSwitches.value(key) === (params[2] === 0));
                }
                break;
            case 3:  // Timer
                if ($gameTimer.isWorking()) {
                    if (params[2] === 0) {
                        result = ($gameTimer.seconds() >= params[1]);
                    } else {
                        result = ($gameTimer.seconds() <= params[1]);
                    }
                }
                break;
            case 4:  // Actor
                var actor = $gameActors.actor(params[1]);
                if (actor) {
                    var n = params[3];
                    switch (params[2]) {
                        case 0:  // In the Party
                            result = $gameParty.members().includes(actor);
                            break;
                        case 1:  // Name
                            result = (actor.name() === n);
                            break;
                        case 2:  // Class
                            result = actor.isClass($dataClasses[n]);
                            break;
                        case 3:  // Skill
                            result = actor.hasSkill(n);
                            break;
                        case 4:  // Weapon
                            result = actor.hasWeapon($dataWeapons[n]);
                            break;
                        case 5:  // Armor
                            result = actor.hasArmor($dataArmors[n]);
                            break;
                        case 6:  // State
                            result = actor.isStateAffected(n);
                            break;
                    }
                }
                break;
            case 5:  // Enemy
                var enemy = $gameTroop.members()[params[1]];
                if (enemy) {
                    switch (params[2]) {
                        case 0:  // Appeared
                            result = enemy.isAlive();
                            break;
                        case 1:  // State
                            result = enemy.isStateAffected(params[3]);
                            break;
                    }
                }
                break;
            case 6:  // Character
                var character = this.character(params[1]);
                if (character) {
                    result = (character.direction() === params[2]);
                }
                break;
            case 7:  // Gold
                switch (params[2]) {
                    case 0:  // Greater than or equal to
                        result = ($gameParty.gold() >= params[1]);
                        break;
                    case 1:  // Less than or equal to
                        result = ($gameParty.gold() <= params[1]);
                        break;
                    case 2:  // Less than
                        result = ($gameParty.gold() < params[1]);
                        break;
                }
                break;
            case 8:  // Item
                result = $gameParty.hasItem($dataItems[params[1]]);
                break;
            case 9:  // Weapon
                result = $gameParty.hasItem($dataWeapons[params[1]], params[2]);
                break;
            case 10:  // Armor
                result = $gameParty.hasItem($dataArmors[params[1]], params[2]);
                break;
            case 11:  // Button
                result = (window as any).Input.isPressed(params[1]);
                break;
            case 12:  // Script
                try {
                    result = !!eval(params[1]);
                } catch (error: any) {
                    error.eventCommand = "conditional_branch_script";
                    error.content = params[1];
                    throw error;
                }
                break;
            case 13:  // Vehicle
                result = ($gamePlayer.vehicle() === $gameMap.vehicle(params[1]));
                break;
        }
        this._branch[this._indent] = result;
        if (this._branch[this._indent] === false) {
            this.skipBranch();
        }
        return true;
    }

    // Else
    command411(): boolean {
        if (this._branch[this._indent] !== false) {
            this.skipBranch();
        }
        return true;
    }

    // Loop
    command112(): boolean {
        return true;
    }

    // Repeat Above
    command413(): boolean {
        do {
            this._index--;
        } while (this.currentCommand().indent !== this._indent);
        return true;
    }

    // Break Loop
    command113(): boolean {
        var depth = 0;
        while (this._index < this._list!.length - 1) {
            this._index++;
            var command = this.currentCommand();

            if (command.code === 112)
                depth++;

            if (command.code === 413) {
                if (depth > 0)
                    depth--;
                else
                    break;
            }
        }
        return true;
    }

    // Exit Event Processing
    command115(): boolean {
        this._index = this._list!.length;
        return true;
    }

    // Common Event
    command117(): boolean {
        const params: any[] = this._params;
        var commonEvent = $dataCommonEvents[params[0]];
        if (commonEvent) {
            var eventId = this.isOnCurrentMap() ? this._eventId : 0;
            this.setupChild(commonEvent.list, eventId);
        }
        return true;
    }

    setupChild(list: any[], eventId: number): void {
        this._childInterpreter = new Game_Interpreter(this._depth + 1);
        this._childInterpreter.setup(list, eventId);
        this._childInterpreter.setEventInfo({ eventType: 'common_event', commonEventId: this._params[0] });
    }

    // Label
    command118(): boolean {
        return true;
    }

    // Jump to Label
    command119(): boolean | void {
        const params: any[] = this._params;
        var labelName = params[0];
        for (var i = 0; i < this._list!.length; i++) {
            var command = this._list![i];
            if (command.code === 118 && command.parameters[0] === labelName) {
                this.jumpTo(i);
                return;
            }
        }
        return true;
    }

    jumpTo(index: number): void {
        var lastIndex = this._index;
        var startIndex = Math.min(index, lastIndex);
        var endIndex = Math.max(index, lastIndex);
        var indent = this._indent;
        for (var i = startIndex; i <= endIndex; i++) {
            var newIndent = this._list![i].indent;
            if (newIndent !== indent) {
                this._branch[indent] = null;
                indent = newIndent;
            }
        }
        this._index = index;
    }

    // Control Switches
    command121(): boolean {
        const params: any[] = this._params;
        for (var i = params[0]; i <= params[1]; i++) {
            $gameSwitches.setValue(i, params[2] === 0);
        }
        return true;
    }

    // Control Variables
    command122(): boolean {
        const params: any[] = this._params;
        var value = 0;
        switch (params[3]) { // Operand
            case 0: // Constant
                value = params[4];
                break;
            case 1: // Variable
                value = $gameVariables.value(params[4]);
                break;
            case 2: // Random
                value = params[5] - params[4] + 1;
                for (var i = params[0]; i <= params[1]; i++) {
                    this.operateVariable(i, params[2], params[4] + randomInt(value));
                }
                return true;
            case 3: // Game Data
                value = this.gameDataOperand(params[4], params[5], params[6]);
                break;
            case 4: // Script
                try {
                    value = eval(params[4]);
                } catch (error: any) {
                    error.eventCommand = "control_variables";
                    error.content = params[4];
                    throw error;
                }
                break;
        }
        for (var i = params[0]; i <= params[1]; i++) {
            this.operateVariable(i, params[2], value);
        }
        return true;
    }

    gameDataOperand(type: number, param1: number, param2: number): number {
        switch (type) {
        case 0:  // Item
            return $gameParty.numItems($dataItems[param1]);
        case 1:  // Weapon
            return $gameParty.numItems($dataWeapons[param1]);
        case 2:  // Armor
            return $gameParty.numItems($dataArmors[param1]);
        case 3:  // Actor
            var actor = $gameActors.actor(param1);
            if (actor) {
                switch (param2) {
                case 0:  // Level
                    return actor.level;
                case 1:  // EXP
                    return actor.currentExp();
                case 2:  // HP
                    return actor.hp;
                case 3:  // MP
                    return actor.mp;
                default:    // Parameter
                    if (param2 >= 4 && param2 <= 11) {
                        return actor.param(param2 - 4);
                    }
                }
            }
            break;
        case 4:  // Enemy
            var enemy = $gameTroop.members()[param1];
            if (enemy) {
                switch (param2) {
                case 0:  // HP
                    return enemy.hp;
                case 1:  // MP
                    return enemy.mp;
                default:    // Parameter
                    if (param2 >= 2 && param2 <= 9) {
                        return enemy.param(param2 - 2);
                    }
                }
            }
            break;
        case 5:  // Character
            var character = this.character(param1);
            if (character) {
                switch (param2) {
                case 0:  // Map X
                    return character.x;
                case 1:  // Map Y
                    return character.y;
                case 2:  // Direction
                    return character.direction();
                case 3:  // Screen X
                    return character.screenX();
                case 4:  // Screen Y
                    return character.screenY();
                }
            }
            break;
        case 6:  // Party
            actor = $gameParty.members()[param1];
            return actor ? actor.actorId() : 0;
        case 7:  // Other
            switch (param1) {
            case 0:  // Map ID
                return $gameMap.mapId();
            case 1:  // Party Members
                return $gameParty.size();
            case 2:  // Gold
                return $gameParty.gold();
            case 3:  // Steps
                return $gameParty.steps();
            case 4:  // Play Time
                return $gameSystem.playtime();
            case 5:  // Timer
                return $gameTimer.seconds();
            case 6:  // Save Count
                return $gameSystem.saveCount();
            case 7:  // Battle Count
                return $gameSystem.battleCount();
            case 8:  // Win Count
                return $gameSystem.winCount();
            case 9:  // Escape Count
                return $gameSystem.escapeCount();
            }
            break;
        }
        return 0;
    }

    operateVariable(variableId: number, operationType: number, value: number): void {
        try {
            var oldValue = $gameVariables.value(variableId);
            switch (operationType) {
            case 0:  // Set
                $gameVariables.setValue(variableId, oldValue = value);
                break;
            case 1:  // Add
                $gameVariables.setValue(variableId, oldValue + value);
                break;
            case 2:  // Sub
                $gameVariables.setValue(variableId, oldValue - value);
                break;
            case 3:  // Mul
                $gameVariables.setValue(variableId, oldValue * value);
                break;
            case 4:  // Div
                $gameVariables.setValue(variableId, oldValue / value);
                break;
            case 5:  // Mod
                $gameVariables.setValue(variableId, oldValue % value);
                break;
            }
        } catch (e) {
            $gameVariables.setValue(variableId, 0);
        }
    }

    // Control Self Switch
    command123(): boolean {
        const params: any[] = this._params;
        if (this._eventId > 0) {
            var key = [this._mapId, this._eventId, params[0]];
            $gameSelfSwitches.setValue(key, params[1] === 0);
        }
        return true;
    }

    // Control Timer
    command124(): boolean {
        const params: any[] = this._params;
        if (params[0] === 0) {  // Start
            $gameTimer.start(params[1] * 60);
        } else {  // Stop
            $gameTimer.stop();
        }
        return true;
    }

    // Change Gold
    command125(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[0], params[1], params[2]);
        $gameParty.gainGold(value);
        return true;
    }

    // Change Items
    command126(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[1], params[2], params[3]);
        $gameParty.gainItem($dataItems[params[0]], value);
        return true;
    }

    // Change Weapons
    command127(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[1], params[2], params[3]);
        $gameParty.gainItem($dataWeapons[params[0]], value, params[4]);
        return true;
    }

    // Change Armors
    command128(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[1], params[2], params[3]);
        $gameParty.gainItem($dataArmors[params[0]], value, params[4]);
        return true;
    }

    // Change Party Member
    command129(): boolean {
        const params: any[] = this._params;
        var actor = $gameActors.actor(params[0]);
        if (actor) {
            if (params[1] === 0) {  // Add
                if (params[2]) {   // Initialize
                    $gameActors.actor(params[0]).setup(params[0]);
                }
                $gameParty.addActor(params[0]);
            } else {  // Remove
                $gameParty.removeActor(params[0]);
            }
        }
        return true;
    }

    // Change Battle BGM
    command132(): boolean {
        $gameSystem.setBattleBgm(this._params[0]);
        return true;
    }

    // Change Victory ME
    command133(): boolean {
        $gameSystem.setVictoryMe(this._params[0]);
        return true;
    }

    // Change Save Access
    command134(): boolean {
        if (this._params[0] === 0) {
            $gameSystem.disableSave();
        } else {
            $gameSystem.enableSave();
        }
        return true;
    }

    // Change Menu Access
    command135(): boolean {
        if (this._params[0] === 0) {
            $gameSystem.disableMenu();
        } else {
            $gameSystem.enableMenu();
        }
        return true;
    }

    // Change Encounter Disable
    command136(): boolean {
        if (this._params[0] === 0) {
            $gameSystem.disableEncounter();
        } else {
            $gameSystem.enableEncounter();
        }
        $gamePlayer.makeEncounterCount();
        return true;
    }

    // Change Formation Access
    command137(): boolean {
        if (this._params[0] === 0) {
            $gameSystem.disableFormation();
        } else {
            $gameSystem.enableFormation();
        }
        return true;
    }

    // Change Window Color
    command138(): boolean {
        $gameSystem.setWindowTone(this._params[0]);
        return true;
    }

    // Change Defeat ME
    command139(): boolean {
        $gameSystem.setDefeatMe(this._params[0]);
        return true;
    }

    // Change Vehicle BGM
    command140(): boolean {
        const params: any[] = this._params;
        var vehicle = $gameMap.vehicle(params[0]);
        if (vehicle) {
            vehicle.setBgm(params[1]);
        }
        return true;
    }

    // Transfer Player
    command201(): boolean {
        const params: any[] = this._params;
        if (!$gameParty.inBattle() && !$gameMessage.isBusy()) {
            var mapId, x, y;
            if (params[0] === 0) {  // Direct designation
                mapId = params[1];
                x = params[2];
                y = params[3];
            } else {  // Designation with variables
                mapId = $gameVariables.value(params[1]);
                x = $gameVariables.value(params[2]);
                y = $gameVariables.value(params[3]);
            }
            $gamePlayer.reserveTransfer(mapId, x, y, params[4], params[5]);
            this.setWaitMode('transfer');
            this._index++;
        }
        return false;
    }

    // Set Vehicle Location
    command202(): boolean {
        const params: any[] = this._params;
        var mapId, x, y;
        if (params[1] === 0) {  // Direct designation
            mapId = params[2];
            x = params[3];
            y = params[4];
        } else {  // Designation with variables
            mapId = $gameVariables.value(params[2]);
            x = $gameVariables.value(params[3]);
            y = $gameVariables.value(params[4]);
        }
        var vehicle = $gameMap.vehicle(params[0]);
        if (vehicle) {
            vehicle.setLocation(mapId, x, y);
        }
        return true;
    }

    // Set Event Location
    command203(): boolean {
        const params: any[] = this._params;
        var character = this.character(params[0]);
        if (character) {
            if (params[1] === 0) {  // Direct designation
                character.locate(params[2], params[3]);
            } else if (params[1] === 1) {  // Designation with variables
                var x = $gameVariables.value(params[2]);
                var y = $gameVariables.value(params[3]);
                character.locate(x, y);
            } else {  // Exchange with another event
                var character2 = this.character(params[2]);
                if (character2) {
                    character.swap(character2);
                }
            }
            if (params[4] > 0) {
                character.setDirection(params[4]);
            }
        }
        return true;
    }

    // Scroll Map
    command204(): boolean {
        const params: any[] = this._params;
        if (!$gameParty.inBattle()) {
            if ($gameMap.isScrolling()) {
                this.setWaitMode('scroll');
                return false;
            }
            $gameMap.startScroll(params[0], params[1], params[2]);
        }
        return true;
    }

    // Set Movement Route
    command205(): boolean {
        const params: any[] = this._params;
        $gameMap.refreshIfNeeded();
        this._character = this.character(params[0]);
        if (this._character) {
            this._character.forceMoveRoute(params[1]);
            var eventInfo = JsonEx.makeDeepCopy(this._eventInfo);
            eventInfo.line = this._index + 1;
            this._character.setCallerEventInfo(eventInfo);
            if (params[1].wait) {
                this.setWaitMode('route');
            }
        }
        return true;
    }

    // Getting On and Off Vehicles
    command206(): boolean {
        $gamePlayer.getOnOffVehicle();
        return true;
    }

    // Change Transparency
    command211(): boolean {
        $gamePlayer.setTransparent(this._params[0] === 0);
        return true;
    }

    // Show Animation
    command212(): boolean {
        const params: any[] = this._params;
        this._character = this.character(params[0]);
        if (this._character) {
            this._character.requestAnimation(params[1]);
            if (params[2]) {
                this.setWaitMode('animation');
            }
        }
        return true;
    }

    // Show Balloon Icon
    command213(): boolean {
        const params: any[] = this._params;
        this._character = this.character(params[0]);
        if (this._character) {
            this._character.requestBalloon(params[1]);
            if (params[2]) {
                this.setWaitMode('balloon');
            }
        }
        return true;
    }

    // Erase Event
    command214(): boolean {
        if (this.isOnCurrentMap() && this._eventId > 0) {
            $gameMap.eraseEvent(this._eventId);
        }
        return true;
    }

    // Change Player Followers
    command216(): boolean {
        if (this._params[0] === 0) {
            $gamePlayer.showFollowers();
        } else {
            $gamePlayer.hideFollowers();
        }
        $gamePlayer.refresh();
        return true;
    }

    // Gather Followers
    command217(): boolean {
        if (!$gameParty.inBattle()) {
            $gamePlayer.gatherFollowers();
            this.setWaitMode('gather');
        }
        return true;
    }

    // Fadeout Screen
    command221(): boolean {
        if (!$gameMessage.isBusy()) {
            $gameScreen.startFadeOut(this.fadeSpeed());
            this.wait(this.fadeSpeed());
            this._index++;
        }
        return false;
    }

    // Fadein Screen
    command222(): boolean {
        if (!$gameMessage.isBusy()) {
            $gameScreen.startFadeIn(this.fadeSpeed());
            this.wait(this.fadeSpeed());
            this._index++;
        }
        return false;
    }

    // Tint Screen
    command223(): boolean {
        const params: any[] = this._params;
        $gameScreen.startTint(params[0], params[1]);
        if (params[2]) {
            this.wait(params[1]);
        }
        return true;
    }

    // Flash Screen
    command224(): boolean {
        const params: any[] = this._params;
        $gameScreen.startFlash(params[0], params[1]);
        if (params[2]) {
            this.wait(params[1]);
        }
        return true;
    }

    // Shake Screen
    command225(): boolean {
        const params: any[] = this._params;
        $gameScreen.startShake(params[0], params[1], params[2]);
        if (params[3]) {
            this.wait(params[2]);
        }
        return true;
    }

    // Wait
    command230(): boolean {
        this.wait(this._params[0]);
        return true;
    }

    // Show Picture
    command231(): boolean {
        const params: any[] = this._params;
        var x, y;
        if (params[3] === 0) {  // Direct designation
            x = params[4];
            y = params[5];
        } else {  // Designation with variables
            x = $gameVariables.value(params[4]);
            y = $gameVariables.value(params[5]);
        }
        $gameScreen.showPicture(params[0], params[1], params[2],
            x, y, params[6], params[7], params[8], params[9]);
        return true;
    }

    // Move Picture
    command232(): boolean {
        const params: any[] = this._params;
        var x, y;
        if (params[3] === 0) {  // Direct designation
            x = params[4];
            y = params[5];
        } else {  // Designation with variables
            x = $gameVariables.value(params[4]);
            y = $gameVariables.value(params[5]);
        }
        $gameScreen.movePicture(params[0], params[2], x, y, params[6],
            params[7], params[8], params[9], params[10]);
        if (params[11]) {
            this.wait(params[10]);
        }
        return true;
    }

    // Rotate Picture
    command233(): boolean {
        $gameScreen.rotatePicture(this._params[0], this._params[1]);
        return true;
    }

    // Tint Picture
    command234(): boolean {
        const params: any[] = this._params;
        $gameScreen.tintPicture(params[0], params[1], params[2]);
        if (params[3]) {
            this.wait(params[2]);
        }
        return true;
    }

    // Erase Picture
    command235(): boolean {
        $gameScreen.erasePicture(this._params[0]);
        return true;
    }

    // Set Weather Effect
    command236(): boolean {
        const params: any[] = this._params;
        if (!$gameParty.inBattle()) {
            $gameScreen.changeWeather(params[0], params[1], params[2]);
            if (params[3]) {
                this.wait(params[2]);
            }
        }
        return true;
    }

    // Play BGM
    command241(): boolean {
        AudioManager.playBgm(this._params[0]);
        return true;
    }

    // Fadeout BGM
    command242(): boolean {
        AudioManager.fadeOutBgm(this._params[0]);
        return true;
    }

    // Save BGM
    command243(): boolean {
        $gameSystem.saveBgm();
        return true;
    }

    // Resume BGM
    command244(): boolean {
        $gameSystem.replayBgm();
        return true;
    }

    // Play BGS
    command245(): boolean {
        AudioManager.playBgs(this._params[0]);
        return true;
    }

    // Fadeout BGS
    command246(): boolean {
        AudioManager.fadeOutBgs(this._params[0]);
        return true;
    }

    // Play ME
    command249(): boolean {
        AudioManager.playMe(this._params[0]);
        return true;
    }

    // Play SE
    command250(): boolean {
        AudioManager.playSe(this._params[0]);
        return true;
    }

    // Stop SE
    command251(): boolean {
        AudioManager.stopSe();
        return true;
    }

    // Play Movie
    command261(): boolean {
        const params: any[] = this._params;
        if (!$gameMessage.isBusy()) {
            var name = params[0];
            if (name.length > 0) {
                var ext = this.videoFileExt();
                (window as any).Graphics.playVideo('movies/' + name + ext);
                this.setWaitMode('video');
            }
            this._index++;
        }
        return false;
    }

    videoFileExt(): string {
        if ((window as any).Graphics.canPlayVideoType('video/webm') && !(window as any).Utils.isMobileDevice()) {
            return '.webm';
        } else {
            return '.mp4';
        }
    }

    // Change Map Name Display
    command281(): boolean {
        if (this._params[0] === 0) {
            $gameMap.enableNameDisplay();
        } else {
            $gameMap.disableNameDisplay();
        }
        return true;
    }

    // Change Tileset
    command282(): boolean {
        const params: any[] = this._params;
        var tileset = $dataTilesets[params[0]];
        if (!this._imageReservationId) {
            this._imageReservationId = (window as any).Utils.generateRuntimeId();
        }

        var allReady = tileset.tilesetNames.map((tilesetName: string) => {
            return ImageManager.reserveTileset(tilesetName, 0, this._imageReservationId);
        }).every((bitmap: any) => { return bitmap.isReady(); });

        if (allReady) {
            $gameMap.changeTileset(params[0]);
            ImageManager.releaseReservation(this._imageReservationId);
            this._imageReservationId = null;

            return true;
        } else {
            return false;
        }
    }

    // Change Battle Back
    command283(): boolean {
        $gameMap.changeBattleback(this._params[0], this._params[1]);
        return true;
    }

    // Change Parallax
    command284(): boolean {
        const params: any[] = this._params;
        $gameMap.changeParallax(params[0], params[1],
            params[2], params[3], params[4]);
        return true;
    }

    // Get Location Info
    command285(): boolean {
        const params: any[] = this._params;
        var x, y, value;
        if (params[2] === 0) {  // Direct designation
            x = params[3];
            y = params[4];
        } else {  // Designation with variables
            x = $gameVariables.value(params[3]);
            y = $gameVariables.value(params[4]);
        }
        switch (params[1]) {
        case 0:     // Terrain Tag
            value = $gameMap.terrainTag(x, y);
            break;
        case 1:     // Event ID
            value = $gameMap.eventIdXy(x, y);
            break;
        case 2:     // Tile ID (Layer 1)
        case 3:     // Tile ID (Layer 2)
        case 4:     // Tile ID (Layer 3)
        case 5:     // Tile ID (Layer 4)
            value = $gameMap.tileId(x, y, params[1] - 2);
            break;
        default:    // Region ID
            value = $gameMap.regionId(x, y);
            break;
        }
        $gameVariables.setValue(params[0], value);
        return true;
    }

    // Battle Processing
    command301(): boolean {
        const params: any[] = this._params;
        if (!$gameParty.inBattle()) {
            var troopId;
            if (params[0] === 0) {  // Direct designation
                troopId = params[1];
            } else if (params[0] === 1) {  // Designation with a variable
                troopId = $gameVariables.value(params[1]);
            } else {  // Same as Random Encounter
                troopId = $gamePlayer.makeEncounterTroopId();
            }
            if ($dataTroops[troopId]) {
                BattleManager.setup(troopId, params[2], params[3]);
                BattleManager.setEventCallback((n: number) => {
                    this._branch[this._indent] = n;
                });
                $gamePlayer.makeEncounterCount();
                // TODO: forward-ref to Scene_Battle
                SceneManager.push((window as any).Scene_Battle);
            }
        }
        return true;
    }

    // If Win
    command601(): boolean {
        if (this._branch[this._indent] !== 0) {
            this.skipBranch();
        }
        return true;
    }

    // If Escape
    command602(): boolean {
        if (this._branch[this._indent] !== 1) {
            this.skipBranch();
        }
        return true;
    }

    // If Lose
    command603(): boolean {
        if (this._branch[this._indent] !== 2) {
            this.skipBranch();
        }
        return true;
    }

    // Shop Processing
    command302(): boolean {
        const params: any[] = this._params;
        if (!$gameParty.inBattle()) {
            var goods = [params];
            while (this.nextEventCode() === 605) {
                this._index++;
                goods.push(this.currentCommand().parameters);
            }
            // TODO: forward-ref to Scene_Shop
            SceneManager.push((window as any).Scene_Shop);
            SceneManager.prepareNextScene(goods, params[4]);
        }
        return true;
    }

    // Name Input Processing
    command303(): boolean {
        const params: any[] = this._params;
        if (!$gameParty.inBattle()) {
            if ($dataActors[params[0]]) {
                // TODO: forward-ref to Scene_Name
                SceneManager.push((window as any).Scene_Name);
                SceneManager.prepareNextScene(params[0], params[1]);
            }
        }
        return true;
    }

    // Change HP
    command311(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[2], params[3], params[4]);
        this.iterateActorEx(params[0], params[1], (actor) => {
            this.changeHp(actor, value, params[5]);
        });
        return true;
    }

    // Change MP
    command312(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[2], params[3], params[4]);
        this.iterateActorEx(params[0], params[1], (actor) => {
            actor.gainMp(value);
        });
        return true;
    }

    // Change TP
    command326(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[2], params[3], params[4]);
        this.iterateActorEx(params[0], params[1], (actor) => {
            actor.gainTp(value);
        });
        return true;
    }

    // Change State
    command313(): boolean {
        const params: any[] = this._params;
        this.iterateActorEx(params[0], params[1], (actor) => {
            var alreadyDead = actor.isDead();
            if (params[2] === 0) {
                actor.addState(params[3]);
            } else {
                actor.removeState(params[3]);
            }
            if (actor.isDead() && !alreadyDead) {
                actor.performCollapse();
            }
            actor.clearResult();
        });
        return true;
    }

    // Recover All
    command314(): boolean {
        const params: any[] = this._params;
        this.iterateActorEx(params[0], params[1], (actor) => {
            actor.recoverAll();
        });
        return true;
    }

    // Change EXP
    command315(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[2], params[3], params[4]);
        this.iterateActorEx(params[0], params[1], (actor) => {
            actor.changeExp(actor.currentExp() + value, params[5]);
        });
        return true;
    }

    // Change Level
    command316(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[2], params[3], params[4]);
        this.iterateActorEx(params[0], params[1], (actor) => {
            actor.changeLevel(actor.level + value, params[5]);
        });
        return true;
    }

    // Change Parameter
    command317(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[3], params[4], params[5]);
        this.iterateActorEx(params[0], params[1], (actor) => {
            actor.addParam(params[2], value);
        });
        return true;
    }

    // Change Skill
    command318(): boolean {
        const params: any[] = this._params;
        this.iterateActorEx(params[0], params[1], (actor) => {
            if (params[2] === 0) {
                actor.learnSkill(params[3]);
            } else {
                actor.forgetSkill(params[3]);
            }
        });
        return true;
    }

    // Change Equipment
    command319(): boolean {
        const params: any[] = this._params;
        var actor = $gameActors.actor(params[0]);
        if (actor) {
            actor.changeEquipById(params[1], params[2]);
        }
        return true;
    }

    // Change Name
    command320(): boolean {
        const params: any[] = this._params;
        var actor = $gameActors.actor(params[0]);
        if (actor) {
            actor.setName(params[1]);
        }
        return true;
    }

    // Change Class
    command321(): boolean {
        const params: any[] = this._params;
        var actor = $gameActors.actor(params[0]);
        if (actor && $dataClasses[params[1]]) {
            actor.changeClass(params[1], params[2]);
        }
        return true;
    }

    // Change Actor Images
    command322(): boolean {
        const params: any[] = this._params;
        var actor = $gameActors.actor(params[0]);
        if (actor) {
            actor.setCharacterImage(params[1], params[2]);
            actor.setFaceImage(params[3], params[4]);
            actor.setBattlerImage(params[5]);
        }
        $gamePlayer.refresh();
        return true;
    }

    // Change Vehicle Image
    command323(): boolean {
        const params: any[] = this._params;
        var vehicle = $gameMap.vehicle(params[0]);
        if (vehicle) {
            vehicle.setImage(params[1], params[2]);
        }
        return true;
    }

    // Change Nickname
    command324(): boolean {
        const params: any[] = this._params;
        var actor = $gameActors.actor(params[0]);
        if (actor) {
            actor.setNickname(params[1]);
        }
        return true;
    }

    // Change Profile
    command325(): boolean {
        const params: any[] = this._params;
        var actor = $gameActors.actor(params[0]);
        if (actor) {
            actor.setProfile(params[1]);
        }
        return true;
    }

    // Change Enemy HP
    command331(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[1], params[2], params[3]);
        this.iterateEnemyIndex(params[0], (enemy) => {
            this.changeHp(enemy, value, params[4]);
        });
        return true;
    }

    // Change Enemy MP
    command332(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[1], params[2], params[3]);
        this.iterateEnemyIndex(params[0], (enemy) => {
            enemy.gainMp(value);
        });
        return true;
    }

    // Change Enemy TP
    command342(): boolean {
        const params: any[] = this._params;
        var value = this.operateValue(params[1], params[2], params[3]);
        this.iterateEnemyIndex(params[0], (enemy) => {
            enemy.gainTp(value);
        });
        return true;
    }

    // Change Enemy State
    command333(): boolean {
        const params: any[] = this._params;
        this.iterateEnemyIndex(params[0], (enemy) => {
            var alreadyDead = enemy.isDead();
            if (params[1] === 0) {
                enemy.addState(params[2]);
            } else {
                enemy.removeState(params[2]);
            }
            if (enemy.isDead() && !alreadyDead) {
                enemy.performCollapse();
            }
            enemy.clearResult();
        });
        return true;
    }

    // Enemy Recover All
    command334(): boolean {
        this.iterateEnemyIndex(this._params[0], (enemy) => {
            enemy.recoverAll();
        });
        return true;
    }

    // Enemy Appear
    command335(): boolean {
        this.iterateEnemyIndex(this._params[0], (enemy) => {
            enemy.appear();
            $gameTroop.makeUniqueNames();
        });
        return true;
    }

    // Enemy Transform
    command336(): boolean {
        const params: any[] = this._params;
        this.iterateEnemyIndex(params[0], (enemy) => {
            enemy.transform(params[1]);
            $gameTroop.makeUniqueNames();
        });
        return true;
    }

    // Show Battle Animation
    command337(): boolean {
        const params: any[] = this._params;
        if (params[2] == true) {
            this.iterateEnemyIndex(-1, (enemy) => {
                if (enemy.isAlive()) {
                    enemy.startAnimation(params[1], false, 0);
                }
            });
        } else {
            this.iterateEnemyIndex(params[0], (enemy) => {
                if (enemy.isAlive()) {
                    enemy.startAnimation(params[1], false, 0);
                }
            });
        }
        return true;
    }

    // Force Action
    command339(): boolean {
        const params: any[] = this._params;
        this.iterateBattler(params[0], params[1], (battler) => {
            if (!battler.isDeathStateAffected()) {
                battler.forceAction(params[2], params[3]);
                BattleManager.forceAction(battler);
                this.setWaitMode('action');
            }
        });
        return true;
    }

    // Abort Battle
    command340(): boolean {
        BattleManager.abort();
        return true;
    }

    // Open Menu Screen
    command351(): boolean {
        if (!$gameParty.inBattle()) {
            // TODO: forward-ref to Scene_Menu
            SceneManager.push((window as any).Scene_Menu);
            // TODO: forward-ref to Window_MenuCommand
            (window as any).Window_MenuCommand.initCommandPosition();
        }
        return true;
    }

    // Open Save Screen
    command352(): boolean {
        if (!$gameParty.inBattle()) {
            // TODO: forward-ref to Scene_Save
            SceneManager.push((window as any).Scene_Save);
        }
        return true;
    }

    // Game Over
    command353(): boolean {
        // TODO: forward-ref to Scene_Gameover
        SceneManager.goto((window as any).Scene_Gameover);
        return true;
    }

    // Return to Title Screen
    command354(): boolean {
        // TODO: forward-ref to Scene_Title
        SceneManager.goto((window as any).Scene_Title);
        return true;
    }

    // Script
    command355(): boolean {
        var startLine = this._index + 1;
        var script = this.currentCommand().parameters[0] + '\n';
        while (this.nextEventCode() === 655) {
            this._index++;
            script += this.currentCommand().parameters[0] + '\n';
        }
        var endLine = this._index + 1;
        try {
            eval(script);
        } catch (error: any) {
            error.line = startLine + "-" + endLine;
            error.eventCommand = "script";
            error.content = script;
            throw error;
        }
        return true;
    }

    // Plugin Command
    command356(): boolean {
        const params: any[] = this._params;
        var args = params[0].split(" ");
        var command = args.shift();
        try {
            this.pluginCommand(command, args);
        } catch (error: any) {
            error.eventCommand = "plugin_command";
            error.content = params[0];
            throw error;
        }
        return true;
    }

    pluginCommand(command: string, args: string[]): void {
        // to be overridden by plugins
    }

    static requestImagesByPluginCommand(command: string, args: string[]): void {
    }

    static requestImagesForCommand(command: any): void {
        var params = command.parameters;
        switch (command.code) {
            // Show Text
            case 101:
                ImageManager.requestFace(params[0]);
                break;

            // Change Party Member
            case 129:
                var actor = $gameActors.actor(params[0]);
                if (actor && params[1] === 0) {
                    var name = actor.characterName();
                    ImageManager.requestCharacter(name);
                }
                break;

            // Set Movement Route
            case 205:
                if (params[1]) {
                    params[1].list.forEach((command: any) => {
                        var params2 = command.parameters;
                        if (command.code === Game_Character.ROUTE_CHANGE_IMAGE) {
                            ImageManager.requestCharacter(params2[0]);
                        }
                    });
                }
                break;

            // Show Animation, Show Battle Animation
            case 212: case 337:
                if (params[1]) {
                    var animation = $dataAnimations[params[1]];
                    var name1 = animation.animation1Name;
                    var name2 = animation.animation2Name;
                    var hue1 = animation.animation1Hue;
                    var hue2 = animation.animation2Hue;
                    ImageManager.requestAnimation(name1, hue1);
                    ImageManager.requestAnimation(name2, hue2);
                }
                break;

            // Change Player Followers
            case 216:
                if (params[0] === 0) {
                    $gamePlayer.followers().forEach((follower: any) => {
                        var name = follower.characterName();
                        ImageManager.requestCharacter(name);
                    });
                }
                break;

            // Show Picture
            case 231:
                ImageManager.requestPicture(params[1]);
                break;

            // Change Tileset
            case 282:
                var tileset = $dataTilesets[params[0]];
                tileset.tilesetNames.forEach((tilesetName: string) => {
                    ImageManager.requestTileset(tilesetName);
                });
                break;

            // Change Battle Back
            case 283:
                if ($gameParty.inBattle()) {
                    ImageManager.requestBattleback1(params[0]);
                    ImageManager.requestBattleback2(params[1]);
                }
                break;

            // Change Parallax
            case 284:
                if (!$gameParty.inBattle()) {
                    ImageManager.requestParallax(params[0]);
                }
                break;

            // Change Actor Images
            case 322:
                ImageManager.requestCharacter(params[1]);
                ImageManager.requestFace(params[3]);
                ImageManager.requestSvActor(params[5]);
                break;

            // Change Vehicle Image
            case 323:
                var vehicle = $gameMap.vehicle(params[0]);
                if (vehicle) {
                    ImageManager.requestCharacter(params[1]);
                }
                break;

            // Enemy Transform
            case 336:
                var enemy = $dataEnemies[params[1]];
                var enemyName = enemy.battlerName;
                var hue = enemy.battlerHue;
                if ($gameSystem.isSideView()) {
                    ImageManager.requestSvEnemy(enemyName, hue);
                } else {
                    ImageManager.requestEnemy(enemyName, hue);
                }
                break;

            // Plugin Command
            case 356:
                var args = params[0].split(" ");
                var commandName = args.shift();
                Game_Interpreter.requestImagesByPluginCommand(commandName, args);
                break;
        }
    }

    static requestImagesByChildEvent(command: any, commonList?: number[]): void {
        var params = command.parameters;
        var commonEvent = $dataCommonEvents[params[0]];
        if (commonEvent) {
            if (!commonList) {
                commonList = [];
            }
            if (!commonList.includes(params[0])) {
                commonList.push(params[0]);
                Game_Interpreter.requestImages(commonEvent.list, commonList);
            }
        }
    }

    static requestImages(list: any[], commonList?: number[]): void {
        if (!list) { return; }
        var len = list.length;
        for (var i = 0; i < len; i += 1) {
            var command = list[i];
            // Common Event
            if (command.code === 117) {
                Game_Interpreter.requestImagesByChildEvent(command, commonList);
            } else {
                Game_Interpreter.requestImagesForCommand(command);
            }
        }
    }
}

JsonEx.registerClass('Game_Interpreter', Game_Interpreter);
