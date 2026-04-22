//-----------------------------------------------------------------------------
// Game_Variables
//
// The game object class for variables.

export class Game_Variables {
    _data: any[];

    constructor() {
        this.clear();
    }

    clear(): void {
        this._data = [];
    }

    value(variableId: number): any {
        return this._data[variableId] || 0;
    }

    setValue(variableId: number, value: any): void {
        if (variableId > 0 && variableId < $dataSystem.variables.length) {
            if (typeof value === 'number') {
                value = Math.floor(value);
            }
            this._data[variableId] = value;
            this.onChange();
        }
    }

    onChange(): void {
        $gameMap!.requestRefresh();
    }
}
