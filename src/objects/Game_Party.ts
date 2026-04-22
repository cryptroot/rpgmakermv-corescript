//-----------------------------------------------------------------------------
// Game_Party
//
// The game object class for the party. Information such as gold and items is
// included.

import { clamp, format } from '@utils';
import { DataManager } from '../managers/DataManager';
import { JsonEx } from '../core/JsonEx';
import { Game_Unit } from './Game_Unit';

export class Game_Party extends Game_Unit {
    static readonly ABILITY_ENCOUNTER_HALF   = 0;
    static readonly ABILITY_ENCOUNTER_NONE   = 1;
    static readonly ABILITY_CANCEL_SURPRISE  = 2;
    static readonly ABILITY_RAISE_PREEMPTIVE = 3;
    static readonly ABILITY_GOLD_DOUBLE      = 4;
    static readonly ABILITY_DROP_ITEM_DOUBLE = 5;

    _gold: number;
    _steps: number;
    _lastItem: any;
    _menuActorId: number;
    _targetActorId: number;
    _actors: number[];
    _items: Record<string, number>;
    _weapons: Record<string, number>;
    _armors: Record<string, number>;

    constructor() {
        super();
        this._gold = 0;
        this._steps = 0;
        // TODO: Game_Item is not yet imported
        this._lastItem = new (window as any).Game_Item();
        this._menuActorId = 0;
        this._targetActorId = 0;
        this._actors = [];
        this.initAllItems();
    }

    initAllItems(): void {
        this._items = {};
        this._weapons = {};
        this._armors = {};
    }

    exists(): boolean {
        return this._actors.length > 0;
    }

    size(): number {
        return this.members().length;
    }

    isEmpty(): boolean {
        return this.size() === 0;
    }

    members(): any[] {
        return this.inBattle() ? this.battleMembers() : this.allMembers();
    }

    allMembers(): any[] {
        return this._actors.map(id => $gameActors.actor(id));
    }

    battleMembers(): any[] {
        return this.allMembers().slice(0, this.maxBattleMembers()).filter(actor => actor.isAppeared());
    }

    maxBattleMembers(): number {
        return 4;
    }

    leader(): any {
        return this.battleMembers()[0];
    }

    reviveBattleMembers(): void {
        this.battleMembers().forEach(actor => {
            if (actor.isDead()) {
                actor.setHp(1);
            }
        });
    }

    items(): any[] {
        const list: any[] = [];
        for (const id in this._items) {
            list.push($dataItems[id]);
        }
        return list;
    }

    weapons(): any[] {
        const list: any[] = [];
        for (const id in this._weapons) {
            list.push($dataWeapons[id]);
        }
        return list;
    }

    armors(): any[] {
        const list: any[] = [];
        for (const id in this._armors) {
            list.push($dataArmors[id]);
        }
        return list;
    }

    equipItems(): any[] {
        return this.weapons().concat(this.armors());
    }

    allItems(): any[] {
        return this.items().concat(this.equipItems());
    }

    itemContainer(item: any): Record<string, number> | null {
        if (!item) {
            return null;
        } else if (DataManager.isItem(item)) {
            return this._items;
        } else if (DataManager.isWeapon(item)) {
            return this._weapons;
        } else if (DataManager.isArmor(item)) {
            return this._armors;
        } else {
            return null;
        }
    }

    setupStartingMembers(): void {
        this._actors = [];
        $dataSystem.partyMembers.forEach((actorId: number) => {
            if ($gameActors.actor(actorId)) {
                this._actors.push(actorId);
            }
        });
    }

    name(): string {
        const numBattleMembers = this.battleMembers().length;
        if (numBattleMembers === 0) {
            return '';
        } else if (numBattleMembers === 1) {
            return this.leader().name();
        } else {
            return format((window as any).TextManager.partyName, this.leader().name());
        }
    }

    setupBattleTest(): void {
        this.setupBattleTestMembers();
        this.setupBattleTestItems();
    }

    setupBattleTestMembers(): void {
        $dataSystem.testBattlers.forEach((battler: any) => {
            const actor = $gameActors.actor(battler.actorId);
            if (actor) {
                actor.changeLevel(battler.level, false);
                actor.initEquips(battler.equips);
                actor.recoverAll();
                this.addActor(battler.actorId);
            }
        });
    }

    setupBattleTestItems(): void {
        $dataItems.forEach((item: any) => {
            if (item && item.name.length > 0) {
                this.gainItem(item, this.maxItems(item));
            }
        });
    }

    highestLevel(): number {
        return Math.max(...this.members().map(actor => actor.level));
    }

    addActor(actorId: number): void {
        if (!this._actors.includes(actorId)) {
            this._actors.push(actorId);
            $gamePlayer.refresh();
            $gameMap.requestRefresh();
        }
    }

    removeActor(actorId: number): void {
        if (this._actors.includes(actorId)) {
            this._actors.splice(this._actors.indexOf(actorId), 1);
            $gamePlayer.refresh();
            $gameMap.requestRefresh();
        }
    }

    gold(): number {
        return this._gold;
    }

    gainGold(amount: number): void {
        this._gold = clamp(this._gold + amount, 0, this.maxGold());
    }

    loseGold(amount: number): void {
        this.gainGold(-amount);
    }

    maxGold(): number {
        return 99999999;
    }

    steps(): number {
        return this._steps;
    }

    increaseSteps(): void {
        this._steps++;
    }

    numItems(item: any): number {
        const container = this.itemContainer(item);
        return container ? container[item.id] || 0 : 0;
    }

    maxItems(_item: any): number {
        return 99;
    }

    hasMaxItems(item: any): boolean {
        return this.numItems(item) >= this.maxItems(item);
    }

    hasItem(item: any, includeEquip: boolean = false): boolean {
        if (this.numItems(item) > 0) {
            return true;
        } else if (includeEquip && this.isAnyMemberEquipped(item)) {
            return true;
        } else {
            return false;
        }
    }

    isAnyMemberEquipped(item: any): boolean {
        return this.members().some(actor => actor.equips().includes(item));
    }

    gainItem(item: any, amount: number, includeEquip?: boolean): void {
        const container = this.itemContainer(item);
        if (container) {
            const lastNumber = this.numItems(item);
            const newNumber = lastNumber + amount;
            container[item.id] = clamp(newNumber, 0, this.maxItems(item));
            if (container[item.id] === 0) {
                delete container[item.id];
            }
            if (includeEquip && newNumber < 0) {
                this.discardMembersEquip(item, -newNumber);
            }
            $gameMap.requestRefresh();
        }
    }

    discardMembersEquip(item: any, amount: number): void {
        let n = amount;
        this.members().forEach(actor => {
            while (n > 0 && actor.isEquipped(item)) {
                actor.discardEquip(item);
                n--;
            }
        });
    }

    loseItem(item: any, amount: number, includeEquip?: boolean): void {
        this.gainItem(item, -amount, includeEquip);
    }

    consumeItem(item: any): void {
        if (DataManager.isItem(item) && item.consumable) {
            this.loseItem(item, 1);
        }
    }

    canUse(item: any): boolean {
        return this.members().some(actor => actor.canUse(item));
    }

    canInput(): boolean {
        return this.members().some(actor => actor.canInput());
    }

    isAllDead(): boolean {
        if (super.isAllDead()) {
            return this.inBattle() || !this.isEmpty();
        } else {
            return false;
        }
    }

    onPlayerWalk(): void {
        this.members().forEach(actor => actor.onPlayerWalk());
    }

    menuActor(): any {
        let actor = $gameActors.actor(this._menuActorId);
        if (!this.members().includes(actor)) {
            actor = this.members()[0];
        }
        return actor;
    }

    setMenuActor(actor: any): void {
        this._menuActorId = actor.actorId();
    }

    makeMenuActorNext(): void {
        let index = this.members().indexOf(this.menuActor());
        if (index >= 0) {
            index = (index + 1) % this.members().length;
            this.setMenuActor(this.members()[index]);
        } else {
            this.setMenuActor(this.members()[0]);
        }
    }

    makeMenuActorPrevious(): void {
        let index = this.members().indexOf(this.menuActor());
        if (index >= 0) {
            index = (index + this.members().length - 1) % this.members().length;
            this.setMenuActor(this.members()[index]);
        } else {
            this.setMenuActor(this.members()[0]);
        }
    }

    targetActor(): any {
        let actor = $gameActors.actor(this._targetActorId);
        if (!this.members().includes(actor)) {
            actor = this.members()[0];
        }
        return actor;
    }

    setTargetActor(actor: any): void {
        this._targetActorId = actor.actorId();
    }

    lastItem(): any {
        return this._lastItem.object();
    }

    setLastItem(item: any): void {
        this._lastItem.setObject(item);
    }

    swapOrder(index1: number, index2: number): void {
        const temp = this._actors[index1];
        this._actors[index1] = this._actors[index2];
        this._actors[index2] = temp;
        $gamePlayer.refresh();
    }

    charactersForSavefile(): [string, number][] {
        return this.battleMembers().map(actor => [actor.characterName(), actor.characterIndex()]);
    }

    facesForSavefile(): [string, number][] {
        return this.battleMembers().map(actor => [actor.faceName(), actor.faceIndex()]);
    }

    partyAbility(abilityId: number): boolean {
        return this.battleMembers().some(actor => actor.partyAbility(abilityId));
    }

    hasEncounterHalf(): boolean {
        return this.partyAbility(Game_Party.ABILITY_ENCOUNTER_HALF);
    }

    hasEncounterNone(): boolean {
        return this.partyAbility(Game_Party.ABILITY_ENCOUNTER_NONE);
    }

    hasCancelSurprise(): boolean {
        return this.partyAbility(Game_Party.ABILITY_CANCEL_SURPRISE);
    }

    hasRaisePreemptive(): boolean {
        return this.partyAbility(Game_Party.ABILITY_RAISE_PREEMPTIVE);
    }

    hasGoldDouble(): boolean {
        return this.partyAbility(Game_Party.ABILITY_GOLD_DOUBLE);
    }

    hasDropItemDouble(): boolean {
        return this.partyAbility(Game_Party.ABILITY_DROP_ITEM_DOUBLE);
    }

    ratePreemptive(troopAgi: number): number {
        let rate = this.agility() >= troopAgi ? 0.05 : 0.03;
        if (this.hasRaisePreemptive()) {
            rate *= 4;
        }
        return rate;
    }

    rateSurprise(troopAgi: number): number {
        let rate = this.agility() >= troopAgi ? 0.03 : 0.05;
        if (this.hasCancelSurprise()) {
            rate = 0;
        }
        return rate;
    }

    performVictory(): void {
        this.members().forEach(actor => {
            actor.performVictory();
        });
    }

    performEscape(): void {
        this.members().forEach(actor => {
            actor.performEscape();
        });
    }

    removeBattleStates(): void {
        this.members().forEach(actor => {
            actor.removeBattleStates();
        });
    }

    requestMotionRefresh(): void {
        this.members().forEach(actor => {
            actor.requestMotionRefresh();
        });
    }
}

JsonEx.registerClass('Game_Party', Game_Party);
