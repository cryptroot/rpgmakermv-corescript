//-----------------------------------------------------------------------------
// Game_CommonEvent
//
// The game object class for a common event.

import { JsonEx } from '../core/JsonEx';
import { Game_Interpreter } from './Game_Interpreter';

export class Game_CommonEvent {
    _commonEventId: number;
    _interpreter: Game_Interpreter | null;

    constructor(commonEventId: number) {
        this._commonEventId = commonEventId;
        this._interpreter = null;
        this.refresh();
    }

    event(): any {
        return $dataCommonEvents![this._commonEventId];
    }

    list(): any[] {
        return this.event().list;
    }

    refresh(): void {
        if (this.isActive()) {
            if (!this._interpreter) {
                this._interpreter = new Game_Interpreter();
            }
        } else {
            this._interpreter = null;
        }
    }

    isActive(): boolean {
        const event = this.event();
        return event.trigger === 2 && $gameSwitches!.value(event.switchId);
    }

    update(): void {
        if (this._interpreter) {
            if (!this._interpreter.isRunning()) {
                this._interpreter.setup(this.list());
                this._interpreter.setEventInfo({ eventType: 'common_event', commonEventId: this._commonEventId });
            }
            this._interpreter.update();
        }
    }
}
