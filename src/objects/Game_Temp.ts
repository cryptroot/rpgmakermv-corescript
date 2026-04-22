//-----------------------------------------------------------------------------
// Game_Temp
//
// The game object class for temporary data that is not included in save data.

import { Utils } from '../core/Utils';

export class Game_Temp {
    _isPlaytest: boolean;
    _commonEventId: number;
    _destinationX: number | null;
    _destinationY: number | null;

    constructor() {
        this._isPlaytest = Utils.isOptionValid('test');
        this._commonEventId = 0;
        this._destinationX = null;
        this._destinationY = null;
    }

    isPlaytest(): boolean {
        return this._isPlaytest;
    }

    reserveCommonEvent(commonEventId: number): void {
        this._commonEventId = commonEventId;
    }

    clearCommonEvent(): void {
        this._commonEventId = 0;
    }

    isCommonEventReserved(): boolean {
        return this._commonEventId > 0;
    }

    reservedCommonEvent(): any {
        return $dataCommonEvents![this._commonEventId];
    }

    reservedCommonEventId(): number {
        return this._commonEventId;
    }

    setDestination(x: number, y: number): void {
        this._destinationX = x;
        this._destinationY = y;
    }

    clearDestination(): void {
        this._destinationX = null;
        this._destinationY = null;
    }

    isDestinationValid(): boolean {
        return this._destinationX !== null;
    }

    destinationX(): number | null {
        return this._destinationX;
    }

    destinationY(): number | null {
        return this._destinationY;
    }
}
