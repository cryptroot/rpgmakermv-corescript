//-----------------------------------------------------------------------------
// Game_Character
//
// The superclass of Game_Player, Game_Follower, Game_Vehicle, and Game_Event.

import { randomInt } from '@utils';
import { JsonEx } from '../core/JsonEx';
import { Game_CharacterBase } from './Game_CharacterBase';

export class Game_Character extends Game_CharacterBase {
    static readonly ROUTE_END               = 0;
    static readonly ROUTE_MOVE_DOWN         = 1;
    static readonly ROUTE_MOVE_LEFT         = 2;
    static readonly ROUTE_MOVE_RIGHT        = 3;
    static readonly ROUTE_MOVE_UP           = 4;
    static readonly ROUTE_MOVE_LOWER_L      = 5;
    static readonly ROUTE_MOVE_LOWER_R      = 6;
    static readonly ROUTE_MOVE_UPPER_L      = 7;
    static readonly ROUTE_MOVE_UPPER_R      = 8;
    static readonly ROUTE_MOVE_RANDOM       = 9;
    static readonly ROUTE_MOVE_TOWARD       = 10;
    static readonly ROUTE_MOVE_AWAY         = 11;
    static readonly ROUTE_MOVE_FORWARD      = 12;
    static readonly ROUTE_MOVE_BACKWARD     = 13;
    static readonly ROUTE_JUMP              = 14;
    static readonly ROUTE_WAIT              = 15;
    static readonly ROUTE_TURN_DOWN         = 16;
    static readonly ROUTE_TURN_LEFT         = 17;
    static readonly ROUTE_TURN_RIGHT        = 18;
    static readonly ROUTE_TURN_UP           = 19;
    static readonly ROUTE_TURN_90D_R        = 20;
    static readonly ROUTE_TURN_90D_L        = 21;
    static readonly ROUTE_TURN_180D         = 22;
    static readonly ROUTE_TURN_90D_R_L      = 23;
    static readonly ROUTE_TURN_RANDOM       = 24;
    static readonly ROUTE_TURN_TOWARD       = 25;
    static readonly ROUTE_TURN_AWAY         = 26;
    static readonly ROUTE_SWITCH_ON         = 27;
    static readonly ROUTE_SWITCH_OFF        = 28;
    static readonly ROUTE_CHANGE_SPEED      = 29;
    static readonly ROUTE_CHANGE_FREQ       = 30;
    static readonly ROUTE_WALK_ANIME_ON     = 31;
    static readonly ROUTE_WALK_ANIME_OFF    = 32;
    static readonly ROUTE_STEP_ANIME_ON     = 33;
    static readonly ROUTE_STEP_ANIME_OFF    = 34;
    static readonly ROUTE_DIR_FIX_ON        = 35;
    static readonly ROUTE_DIR_FIX_OFF       = 36;
    static readonly ROUTE_THROUGH_ON        = 37;
    static readonly ROUTE_THROUGH_OFF       = 38;
    static readonly ROUTE_TRANSPARENT_ON    = 39;
    static readonly ROUTE_TRANSPARENT_OFF   = 40;
    static readonly ROUTE_CHANGE_IMAGE      = 41;
    static readonly ROUTE_CHANGE_OPACITY    = 42;
    static readonly ROUTE_CHANGE_BLEND_MODE = 43;
    static readonly ROUTE_PLAY_SE           = 44;
    static readonly ROUTE_SCRIPT            = 45;

    _moveRouteForcing: boolean;
    _moveRoute: any;
    _moveRouteIndex: number;
    _originalMoveRoute: any;
    _originalMoveRouteIndex: number;
    _waitCount: number;
    _callerEventInfo: any;

    constructor() {
        super();
    }

    initMembers(): void {
        super.initMembers();
        this._moveRouteForcing = false;
        this._moveRoute = null;
        this._moveRouteIndex = 0;
        this._originalMoveRoute = null;
        this._originalMoveRouteIndex = 0;
        this._waitCount = 0;
        this._callerEventInfo = null;
    }

    memorizeMoveRoute(): void {
        this._originalMoveRoute       = this._moveRoute;
        this._originalMoveRouteIndex  = this._moveRouteIndex;
    }

    restoreMoveRoute(): void {
        this._moveRoute          = this._originalMoveRoute;
        this._moveRouteIndex     = this._originalMoveRouteIndex;
        this._originalMoveRoute  = null;
        this._callerEventInfo    = null;
    }

    isMoveRouteForcing(): boolean {
        return this._moveRouteForcing;
    }

    setMoveRoute(moveRoute: any): void {
        this._moveRoute = moveRoute;
        this._moveRouteIndex = 0;
        this._moveRouteForcing = false;
    }

    forceMoveRoute(moveRoute: any): void {
        if (!this._originalMoveRoute) {
            this.memorizeMoveRoute();
        }
        this._moveRoute = moveRoute;
        this._moveRouteIndex = 0;
        this._moveRouteForcing = true;
        this._waitCount = 0;
    }

    setCallerEventInfo(callerEventInfo: any): void {
        this._callerEventInfo = callerEventInfo;
    }

    updateStop(): void {
        super.updateStop();
        if (this._moveRouteForcing) {
            this.updateRoutineMove();
        }
    }

    updateRoutineMove(): void {
        if (this._waitCount > 0) {
            this._waitCount--;
        } else {
            this.setMovementSuccess(true);
            const command = this._moveRoute.list[this._moveRouteIndex];
            if (command) {
                this.processMoveCommand(command);
                this.advanceMoveRouteIndex();
            }
        }
    }

    processMoveCommand(command: any): void {
        const gc = Game_Character;
        const params = command.parameters;
        switch (command.code) {
        case gc.ROUTE_END:
            this.processRouteEnd();
            break;
        case gc.ROUTE_MOVE_DOWN:
            this.moveStraight(2);
            break;
        case gc.ROUTE_MOVE_LEFT:
            this.moveStraight(4);
            break;
        case gc.ROUTE_MOVE_RIGHT:
            this.moveStraight(6);
            break;
        case gc.ROUTE_MOVE_UP:
            this.moveStraight(8);
            break;
        case gc.ROUTE_MOVE_LOWER_L:
            this.moveDiagonally(4, 2);
            break;
        case gc.ROUTE_MOVE_LOWER_R:
            this.moveDiagonally(6, 2);
            break;
        case gc.ROUTE_MOVE_UPPER_L:
            this.moveDiagonally(4, 8);
            break;
        case gc.ROUTE_MOVE_UPPER_R:
            this.moveDiagonally(6, 8);
            break;
        case gc.ROUTE_MOVE_RANDOM:
            this.moveRandom();
            break;
        case gc.ROUTE_MOVE_TOWARD:
            this.moveTowardPlayer();
            break;
        case gc.ROUTE_MOVE_AWAY:
            this.moveAwayFromPlayer();
            break;
        case gc.ROUTE_MOVE_FORWARD:
            this.moveForward();
            break;
        case gc.ROUTE_MOVE_BACKWARD:
            this.moveBackward();
            break;
        case gc.ROUTE_JUMP:
            this.jump(params[0], params[1]);
            break;
        case gc.ROUTE_WAIT:
            this._waitCount = params[0] - 1;
            break;
        case gc.ROUTE_TURN_DOWN:
            this.setDirection(2);
            break;
        case gc.ROUTE_TURN_LEFT:
            this.setDirection(4);
            break;
        case gc.ROUTE_TURN_RIGHT:
            this.setDirection(6);
            break;
        case gc.ROUTE_TURN_UP:
            this.setDirection(8);
            break;
        case gc.ROUTE_TURN_90D_R:
            this.turnRight90();
            break;
        case gc.ROUTE_TURN_90D_L:
            this.turnLeft90();
            break;
        case gc.ROUTE_TURN_180D:
            this.turn180();
            break;
        case gc.ROUTE_TURN_90D_R_L:
            this.turnRightOrLeft90();
            break;
        case gc.ROUTE_TURN_RANDOM:
            this.turnRandom();
            break;
        case gc.ROUTE_TURN_TOWARD:
            this.turnTowardPlayer();
            break;
        case gc.ROUTE_TURN_AWAY:
            this.turnAwayFromPlayer();
            break;
        case gc.ROUTE_SWITCH_ON:
            $gameSwitches.setValue(params[0], true);
            break;
        case gc.ROUTE_SWITCH_OFF:
            $gameSwitches.setValue(params[0], false);
            break;
        case gc.ROUTE_CHANGE_SPEED:
            this.setMoveSpeed(params[0]);
            break;
        case gc.ROUTE_CHANGE_FREQ:
            this.setMoveFrequency(params[0]);
            break;
        case gc.ROUTE_WALK_ANIME_ON:
            this.setWalkAnime(true);
            break;
        case gc.ROUTE_WALK_ANIME_OFF:
            this.setWalkAnime(false);
            break;
        case gc.ROUTE_STEP_ANIME_ON:
            this.setStepAnime(true);
            break;
        case gc.ROUTE_STEP_ANIME_OFF:
            this.setStepAnime(false);
            break;
        case gc.ROUTE_DIR_FIX_ON:
            this.setDirectionFix(true);
            break;
        case gc.ROUTE_DIR_FIX_OFF:
            this.setDirectionFix(false);
            break;
        case gc.ROUTE_THROUGH_ON:
            this.setThrough(true);
            break;
        case gc.ROUTE_THROUGH_OFF:
            this.setThrough(false);
            break;
        case gc.ROUTE_TRANSPARENT_ON:
            this.setTransparent(true);
            break;
        case gc.ROUTE_TRANSPARENT_OFF:
            this.setTransparent(false);
            break;
        case gc.ROUTE_CHANGE_IMAGE:
            this.setImage(params[0], params[1]);
            break;
        case gc.ROUTE_CHANGE_OPACITY:
            this.setOpacity(params[0]);
            break;
        case gc.ROUTE_CHANGE_BLEND_MODE:
            this.setBlendMode(params[0]);
            break;
        case gc.ROUTE_PLAY_SE:
            // TODO: AudioManager is not yet imported
            (window as any).AudioManager.playSe(params[0]);
            break;
        case gc.ROUTE_SCRIPT:
            try {
                eval(params[0]);
            } catch (error: any) {
                if (this._callerEventInfo) {
                    for (const key in this._callerEventInfo) {
                        error[key] = this._callerEventInfo[key];
                    }
                    error.line += this._moveRouteIndex + 1;
                    error.eventCommand = "set_route_script";
                    error.content = command.parameters[0];
                } else {
                    error.eventType = "map_event";
                    error.mapId = (this as any)._mapId;
                    error.mapEventId = (this as any)._eventId;
                    error.page = (this as any)._pageIndex + 1;
                    error.line = this._moveRouteIndex + 1;
                    error.eventCommand = "auto_route_script";
                    error.content = command.parameters[0];
                }
                throw error;
            }
            break;
        }
    }

    deltaXFrom(x: number): number {
        return $gameMap.deltaX(this.x, x);
    }

    deltaYFrom(y: number): number {
        return $gameMap.deltaY(this.y, y);
    }

    moveRandom(): void {
        const d = 2 + randomInt(4) * 2;
        if (this.canPass(this.x, this.y, d)) {
            this.moveStraight(d);
        }
    }

    moveTowardCharacter(character: Game_CharacterBase): void {
        const sx = this.deltaXFrom(character.x);
        const sy = this.deltaYFrom(character.y);
        if (Math.abs(sx) > Math.abs(sy)) {
            this.moveStraight(sx > 0 ? 4 : 6);
            if (!this.isMovementSucceeded() && sy !== 0) {
                this.moveStraight(sy > 0 ? 8 : 2);
            }
        } else if (sy !== 0) {
            this.moveStraight(sy > 0 ? 8 : 2);
            if (!this.isMovementSucceeded() && sx !== 0) {
                this.moveStraight(sx > 0 ? 4 : 6);
            }
        }
    }

    moveAwayFromCharacter(character: Game_CharacterBase): void {
        const sx = this.deltaXFrom(character.x);
        const sy = this.deltaYFrom(character.y);
        if (Math.abs(sx) > Math.abs(sy)) {
            this.moveStraight(sx > 0 ? 6 : 4);
            if (!this.isMovementSucceeded() && sy !== 0) {
                this.moveStraight(sy > 0 ? 2 : 8);
            }
        } else if (sy !== 0) {
            this.moveStraight(sy > 0 ? 2 : 8);
            if (!this.isMovementSucceeded() && sx !== 0) {
                this.moveStraight(sx > 0 ? 6 : 4);
            }
        }
    }

    turnTowardCharacter(character: Game_CharacterBase): void {
        const sx = this.deltaXFrom(character.x);
        const sy = this.deltaYFrom(character.y);
        if (Math.abs(sx) > Math.abs(sy)) {
            this.setDirection(sx > 0 ? 4 : 6);
        } else if (sy !== 0) {
            this.setDirection(sy > 0 ? 8 : 2);
        }
    }

    turnAwayFromCharacter(character: Game_CharacterBase): void {
        const sx = this.deltaXFrom(character.x);
        const sy = this.deltaYFrom(character.y);
        if (Math.abs(sx) > Math.abs(sy)) {
            this.setDirection(sx > 0 ? 6 : 4);
        } else if (sy !== 0) {
            this.setDirection(sy > 0 ? 2 : 8);
        }
    }

    turnTowardPlayer(): void {
        this.turnTowardCharacter($gamePlayer);
    }

    turnAwayFromPlayer(): void {
        this.turnAwayFromCharacter($gamePlayer);
    }

    moveTowardPlayer(): void {
        this.moveTowardCharacter($gamePlayer);
    }

    moveAwayFromPlayer(): void {
        this.moveAwayFromCharacter($gamePlayer);
    }

    moveForward(): void {
        this.moveStraight(this.direction());
    }

    moveBackward(): void {
        const lastDirectionFix = this.isDirectionFixed();
        this.setDirectionFix(true);
        this.moveStraight(this.reverseDir(this.direction()));
        this.setDirectionFix(lastDirectionFix);
    }

    processRouteEnd(): void {
        if (this._moveRoute.repeat) {
            this._moveRouteIndex = -1;
        } else if (this._moveRouteForcing) {
            this._moveRouteForcing = false;
            this.restoreMoveRoute();
        }
    }

    advanceMoveRouteIndex(): void {
        const moveRoute = this._moveRoute;
        if (moveRoute && (this.isMovementSucceeded() || moveRoute.skippable)) {
            const numCommands = moveRoute.list.length - 1;
            this._moveRouteIndex++;
            if (moveRoute.repeat && this._moveRouteIndex >= numCommands) {
                this._moveRouteIndex = 0;
            }
        }
    }

    turnRight90(): void {
        switch (this.direction()) {
        case 2: this.setDirection(4); break;
        case 4: this.setDirection(8); break;
        case 6: this.setDirection(2); break;
        case 8: this.setDirection(6); break;
        }
    }

    turnLeft90(): void {
        switch (this.direction()) {
        case 2: this.setDirection(6); break;
        case 4: this.setDirection(2); break;
        case 6: this.setDirection(8); break;
        case 8: this.setDirection(4); break;
        }
    }

    turn180(): void {
        this.setDirection(this.reverseDir(this.direction()));
    }

    turnRightOrLeft90(): void {
        switch (randomInt(2)) {
        case 0: this.turnRight90(); break;
        case 1: this.turnLeft90(); break;
        }
    }

    turnRandom(): void {
        this.setDirection(2 + randomInt(4) * 2);
    }

    swap(character: Game_CharacterBase): void {
        const newX = character.x;
        const newY = character.y;
        character.locate(this.x, this.y);
        this.locate(newX, newY);
    }

    findDirectionTo(goalX: number, goalY: number): number {
        const searchLimit = this.searchLimit();
        const mapWidth = $gameMap.width();
        const nodeList: any[] = [];
        const openList: number[] = [];
        const closedList: number[] = [];
        const start: any = {};
        let best = start;

        if (this.x === goalX && this.y === goalY) {
            return 0;
        }

        start.parent = null;
        start.x = this.x;
        start.y = this.y;
        start.g = 0;
        start.f = $gameMap.distance(start.x, start.y, goalX, goalY);
        nodeList.push(start);
        openList.push(start.y * mapWidth + start.x);

        while (nodeList.length > 0) {
            let bestIndex = 0;
            for (let i = 0; i < nodeList.length; i++) {
                if (nodeList[i].f < nodeList[bestIndex].f) {
                    bestIndex = i;
                }
            }

            const current = nodeList[bestIndex];
            const x1 = current.x;
            const y1 = current.y;
            const pos1 = y1 * mapWidth + x1;
            const g1 = current.g;

            nodeList.splice(bestIndex, 1);
            openList.splice(openList.indexOf(pos1), 1);
            closedList.push(pos1);

            if (current.x === goalX && current.y === goalY) {
                best = current;
                break;
            }

            if (g1 >= searchLimit) {
                continue;
            }

            for (let j = 0; j < 4; j++) {
                const direction = 2 + j * 2;
                const x2 = $gameMap.roundXWithDirection(x1, direction);
                const y2 = $gameMap.roundYWithDirection(y1, direction);
                const pos2 = y2 * mapWidth + x2;

                if (closedList.includes(pos2)) {
                    continue;
                }
                if (!this.canPass(x1, y1, direction)) {
                    continue;
                }

                const g2 = g1 + 1;
                const index2 = openList.indexOf(pos2);

                if (index2 < 0 || g2 < nodeList[index2].g) {
                    let neighbor: any;
                    if (index2 >= 0) {
                        neighbor = nodeList[index2];
                    } else {
                        neighbor = {};
                        nodeList.push(neighbor);
                        openList.push(pos2);
                    }
                    neighbor.parent = current;
                    neighbor.x = x2;
                    neighbor.y = y2;
                    neighbor.g = g2;
                    neighbor.f = g2 + $gameMap.distance(x2, y2, goalX, goalY);
                    if (!best || neighbor.f - neighbor.g < best.f - best.g) {
                        best = neighbor;
                    }
                }
            }
        }

        let node = best;
        while (node.parent && node.parent !== start) {
            node = node.parent;
        }

        const deltaX1 = $gameMap.deltaX(node.x, start.x);
        const deltaY1 = $gameMap.deltaY(node.y, start.y);
        if (deltaY1 > 0) {
            return 2;
        } else if (deltaX1 < 0) {
            return 4;
        } else if (deltaX1 > 0) {
            return 6;
        } else if (deltaY1 < 0) {
            return 8;
        }

        const deltaX2 = this.deltaXFrom(goalX);
        const deltaY2 = this.deltaYFrom(goalY);
        if (Math.abs(deltaX2) > Math.abs(deltaY2)) {
            return deltaX2 > 0 ? 4 : 6;
        } else if (deltaY2 !== 0) {
            return deltaY2 > 0 ? 8 : 2;
        }

        return 0;
    }

    searchLimit(): number {
        return 12;
    }
}

JsonEx.registerClass('Game_Character', Game_Character);
