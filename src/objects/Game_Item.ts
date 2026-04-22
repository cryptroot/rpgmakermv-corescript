//-----------------------------------------------------------------------------
// Game_Item
//
// The game object class for handling skills, items, weapons, and armor.

import { DataManager } from '../managers/DataManager';
import { JsonEx } from '../core/JsonEx';

export class Game_Item {
    _dataClass: string;
    _itemId: number;

    constructor(item?: any) {
        this._dataClass = '';
        this._itemId = 0;
        if (item) {
            this.setObject(item);
        }
    }

    isSkill(): boolean { return this._dataClass === 'skill'; }
    isItem(): boolean { return this._dataClass === 'item'; }
    isUsableItem(): boolean { return this.isSkill() || this.isItem(); }
    isWeapon(): boolean { return this._dataClass === 'weapon'; }
    isArmor(): boolean { return this._dataClass === 'armor'; }
    isEquipItem(): boolean { return this.isWeapon() || this.isArmor(); }
    isNull(): boolean { return this._dataClass === ''; }
    itemId(): number { return this._itemId; }

    object(): any {
        if (this.isSkill()) {
            return $dataSkills![this._itemId];
        } else if (this.isItem()) {
            return $dataItems![this._itemId];
        } else if (this.isWeapon()) {
            return $dataWeapons![this._itemId];
        } else if (this.isArmor()) {
            return $dataArmors![this._itemId];
        } else {
            return null;
        }
    }

    setObject(item: any): void {
        if (DataManager.isSkill(item)) {
            this._dataClass = 'skill';
        } else if (DataManager.isItem(item)) {
            this._dataClass = 'item';
        } else if (DataManager.isWeapon(item)) {
            this._dataClass = 'weapon';
        } else if (DataManager.isArmor(item)) {
            this._dataClass = 'armor';
        } else {
            this._dataClass = '';
        }
        this._itemId = item ? item.id : 0;
    }

    setEquip(isWeapon: boolean, itemId: number): void {
        this._dataClass = isWeapon ? 'weapon' : 'armor';
        this._itemId = itemId;
    }
}

JsonEx.registerClass('Game_Item', Game_Item);
