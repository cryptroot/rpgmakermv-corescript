//-----------------------------------------------------------------------------
// Game_Actors
//
// The wrapper class for an actor array.

import { JsonEx } from '../core/JsonEx';
import { Game_Actor } from './Game_Actor';

export class Game_Actors {
    _data: (Game_Actor | undefined)[];

    constructor() {
        this._data = [];
    }

    actor(actorId: number): Game_Actor | null {
        if ($dataActors![actorId]) {
            if (!this._data[actorId]) {
                this._data[actorId] = new Game_Actor(actorId);
            }
            return this._data[actorId]!;
        }
        return null;
    }
}

JsonEx.registerClass('Game_Actors', Game_Actors);
