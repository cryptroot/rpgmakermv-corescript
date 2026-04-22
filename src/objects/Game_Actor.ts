//-----------------------------------------------------------------------------
// Game_Actor
//
// The game object class for an actor.

import { clamp, format } from '@utils';
import { JsonEx } from '../core/JsonEx';
import { DataManager } from '../managers/DataManager';
import { SoundManager } from '../managers/SoundManager';
import { BattleManager } from '../managers/BattleManager';
import { TextManager } from '../managers/TextManager';
import { Game_BattlerBase } from './Game_BattlerBase';
import { Game_Battler } from './Game_Battler';
// TODO: convert Game_Item to TypeScript
const Game_Item = (window as any).Game_Item;
// TODO: convert Game_Action to TypeScript
const Game_Action = (window as any).Game_Action;

export class Game_Actor extends Game_Battler {
    _actorId: number;
    _name: string;
    _nickname: string;
    _profile: string;
    _classId: number;
    _level: number;
    _characterName: string;
    _characterIndex: number;
    _faceName: string;
    _faceIndex: number;
    _battlerName: string;
    _exp: { [classId: number]: number };
    _skills: number[];
    _equips: any[];
    _actionInputIndex: number;
    _lastMenuSkill: any;
    _lastBattleSkill: any;
    _lastCommandSymbol: string;
    _stateSteps: { [stateId: number]: number };

    get level(): number {
        return this._level;
    }

    constructor(actorId: number) {
        super();
        this.setup(actorId);
    }

    initMembers(): void {
        super.initMembers();
        this._actorId = 0;
        this._name = '';
        this._nickname = '';
        this._classId = 0;
        this._level = 0;
        this._characterName = '';
        this._characterIndex = 0;
        this._faceName = '';
        this._faceIndex = 0;
        this._battlerName = '';
        this._exp = {};
        this._skills = [];
        this._equips = [];
        this._actionInputIndex = 0;
        this._lastMenuSkill = new Game_Item();
        this._lastBattleSkill = new Game_Item();
        this._lastCommandSymbol = '';
    }

    setup(actorId: number): void {
        const actor = $dataActors[actorId];
        this._actorId = actorId;
        this._name = actor.name;
        this._nickname = actor.nickname;
        this._profile = actor.profile;
        this._classId = actor.classId;
        this._level = actor.initialLevel;
        this.initImages();
        this.initExp();
        this.initSkills();
        this.initEquips(actor.equips);
        this.clearParamPlus();
        this.recoverAll();
    }

    actorId(): number {
        return this._actorId;
    }

    actor(): any {
        return $dataActors[this._actorId];
    }

    name(): string {
        return this._name;
    }

    setName(name: string): void {
        this._name = name;
    }

    nickname(): string {
        return this._nickname;
    }

    setNickname(nickname: string): void {
        this._nickname = nickname;
    }

    profile(): string {
        return this._profile;
    }

    setProfile(profile: string): void {
        this._profile = profile;
    }

    characterName(): string {
        return this._characterName;
    }

    characterIndex(): number {
        return this._characterIndex;
    }

    faceName(): string {
        return this._faceName;
    }

    faceIndex(): number {
        return this._faceIndex;
    }

    battlerName(): string {
        return this._battlerName;
    }

    clearStates(): void {
        super.clearStates();
        this._stateSteps = {};
    }

    eraseState(stateId: number): void {
        super.eraseState(stateId);
        delete this._stateSteps[stateId];
    }

    resetStateCounts(stateId: number): void {
        super.resetStateCounts(stateId);
        this._stateSteps[stateId] = $dataStates[stateId].stepsToRemove;
    }

    initImages(): void {
        const actor = this.actor();
        this._characterName = actor.characterName;
        this._characterIndex = actor.characterIndex;
        this._faceName = actor.faceName;
        this._faceIndex = actor.faceIndex;
        this._battlerName = actor.battlerName;
    }

    expForLevel(level: number): number {
        const c = this.currentClass();
        const basis = c.expParams[0];
        const extra = c.expParams[1];
        const acc_a = c.expParams[2];
        const acc_b = c.expParams[3];
        return Math.round(basis * (Math.pow(level - 1, 0.9 + acc_a / 250)) * level *
            (level + 1) / (6 + Math.pow(level, 2) / 50 / acc_b) + (level - 1) * extra);
    }

    initExp(): void {
        this._exp[this._classId] = this.currentLevelExp();
    }

    currentExp(): number {
        return this._exp[this._classId];
    }

    currentLevelExp(): number {
        return this.expForLevel(this._level);
    }

    nextLevelExp(): number {
        return this.expForLevel(this._level + 1);
    }

    nextRequiredExp(): number {
        return this.nextLevelExp() - this.currentExp();
    }

    maxLevel(): number {
        return this.actor().maxLevel;
    }

    isMaxLevel(): boolean {
        return this._level >= this.maxLevel();
    }

    initSkills(): void {
        this._skills = [];
        this.currentClass().learnings.forEach((learning: any) => {
            if (learning.level <= this._level) {
                this.learnSkill(learning.skillId);
            }
        });
    }

    initEquips(equips: number[]): void {
        const slots = this.equipSlots();
        const maxSlots = slots.length;
        this._equips = [];
        for (let i = 0; i < maxSlots; i++) {
            this._equips[i] = new Game_Item();
        }
        for (let j = 0; j < equips.length; j++) {
            if (j < maxSlots) {
                this._equips[j].setEquip(slots[j] === 1, equips[j]);
            }
        }
        this.releaseUnequippableItems(true);
        this.refresh();
    }

    equipSlots(): number[] {
        const slots: number[] = [];
        for (let i = 1; i < $dataSystem.equipTypes.length; i++) {
            slots.push(i);
        }
        if (slots.length >= 2 && this.isDualWield()) {
            slots[1] = 1;
        }
        return slots;
    }

    equips(): any[] {
        return this._equips.map(item => item.object());
    }

    weapons(): any[] {
        return this.equips().filter(item => item && DataManager.isWeapon(item));
    }

    armors(): any[] {
        return this.equips().filter(item => item && DataManager.isArmor(item));
    }

    hasWeapon(weapon: any): boolean {
        return this.weapons().includes(weapon);
    }

    hasArmor(armor: any): boolean {
        return this.armors().includes(armor);
    }

    isEquipChangeOk(slotId: number): boolean {
        return (!this.isEquipTypeLocked(this.equipSlots()[slotId]) &&
            !this.isEquipTypeSealed(this.equipSlots()[slotId]));
    }

    changeEquip(slotId: number, item: any): void {
        if (this.tradeItemWithParty(item, this.equips()[slotId]) &&
            (!item || this.equipSlots()[slotId] === item.etypeId)) {
            this._equips[slotId].setObject(item);
            this.refresh();
        }
    }

    forceChangeEquip(slotId: number, item: any): void {
        this._equips[slotId].setObject(item);
        this.releaseUnequippableItems(true);
        this.refresh();
    }

    tradeItemWithParty(newItem: any, oldItem: any): boolean {
        if (newItem && !$gameParty.hasItem(newItem)) {
            return false;
        } else {
            $gameParty.gainItem(oldItem, 1);
            $gameParty.loseItem(newItem, 1);
            return true;
        }
    }

    changeEquipById(etypeId: number, itemId: number): void {
        const slotId = etypeId - 1;
        if (this.equipSlots()[slotId] === 1) {
            this.changeEquip(slotId, $dataWeapons[itemId]);
        } else {
            this.changeEquip(slotId, $dataArmors[itemId]);
        }
    }

    isEquipped(item: any): boolean {
        return this.equips().includes(item);
    }

    discardEquip(item: any): void {
        const slotId = this.equips().indexOf(item);
        if (slotId >= 0) {
            this._equips[slotId].setObject(null);
        }
    }

    releaseUnequippableItems(forcing: boolean): void {
        for (;;) {
            const slots = this.equipSlots();
            const equips = this.equips();
            let changed = false;
            for (let i = 0; i < equips.length; i++) {
                const item = equips[i];
                if (item && (!this.canEquip(item) || item.etypeId !== slots[i])) {
                    if (!forcing) {
                        this.tradeItemWithParty(null, item);
                    }
                    this._equips[i].setObject(null);
                    changed = true;
                }
            }
            if (!changed) {
                break;
            }
        }
    }

    clearEquipments(): void {
        const maxSlots = this.equipSlots().length;
        for (let i = 0; i < maxSlots; i++) {
            if (this.isEquipChangeOk(i)) {
                this.changeEquip(i, null);
            }
        }
    }

    optimizeEquipments(): void {
        const maxSlots = this.equipSlots().length;
        this.clearEquipments();
        for (let i = 0; i < maxSlots; i++) {
            if (this.isEquipChangeOk(i)) {
                this.changeEquip(i, this.bestEquipItem(i));
            }
        }
    }

    bestEquipItem(slotId: number): any {
        const etypeId = this.equipSlots()[slotId];
        const items = $gameParty.equipItems().filter((item: any) => {
            return item.etypeId === etypeId && this.canEquip(item);
        });
        let bestItem: any = null;
        let bestPerformance = -1000;
        for (let i = 0; i < items.length; i++) {
            const performance = this.calcEquipItemPerformance(items[i]);
            if (performance > bestPerformance) {
                bestPerformance = performance;
                bestItem = items[i];
            }
        }
        return bestItem;
    }

    calcEquipItemPerformance(item: any): number {
        return item.params.reduce((a: number, b: number) => a + b);
    }

    isSkillWtypeOk(skill: any): boolean {
        const wtypeId1 = skill.requiredWtypeId1;
        const wtypeId2 = skill.requiredWtypeId2;
        if ((wtypeId1 === 0 && wtypeId2 === 0) ||
            (wtypeId1 > 0 && this.isWtypeEquipped(wtypeId1)) ||
            (wtypeId2 > 0 && this.isWtypeEquipped(wtypeId2))) {
            return true;
        } else {
            return false;
        }
    }

    isWtypeEquipped(wtypeId: number): boolean {
        return this.weapons().some(weapon => weapon.wtypeId === wtypeId);
    }

    refresh(): void {
        this.releaseUnequippableItems(false);
        super.refresh();
    }

    isActor(): boolean {
        return true;
    }

    friendsUnit(): any {
        return $gameParty;
    }

    opponentsUnit(): any {
        return $gameTroop;
    }

    index(): number {
        return $gameParty.members().indexOf(this);
    }

    isBattleMember(): boolean {
        return $gameParty.battleMembers().includes(this);
    }

    isFormationChangeOk(): boolean {
        return true;
    }

    currentClass(): any {
        return $dataClasses[this._classId];
    }

    isClass(gameClass: any): boolean {
        return gameClass && this._classId === gameClass.id;
    }

    skills(): any[] {
        const list: any[] = [];
        this._skills.concat(this.addedSkills()).forEach(id => {
            if (!list.includes($dataSkills[id])) {
                list.push($dataSkills[id]);
            }
        });
        return list;
    }

    usableSkills(): any[] {
        return this.skills().filter(skill => this.canUse(skill));
    }

    traitObjects(): any[] {
        let objects = super.traitObjects();
        objects = objects.concat([this.actor(), this.currentClass()]);
        const equips = this.equips();
        for (let i = 0; i < equips.length; i++) {
            const item = equips[i];
            if (item) {
                objects.push(item);
            }
        }
        return objects;
    }

    attackElements(): number[] {
        const set = super.attackElements();
        if (this.hasNoWeapons() && !set.includes(this.bareHandsElementId())) {
            set.push(this.bareHandsElementId());
        }
        return set;
    }

    hasNoWeapons(): boolean {
        return this.weapons().length === 0;
    }

    bareHandsElementId(): number {
        return 1;
    }

    paramMax(paramId: number): number {
        if (paramId === 0) {
            return 9999;    // MHP
        }
        return super.paramMax(paramId);
    }

    paramBase(paramId: number): number {
        return this.currentClass().params[paramId][this._level];
    }

    paramPlus(paramId: number): number {
        let value = super.paramPlus(paramId);
        const equips = this.equips();
        for (let i = 0; i < equips.length; i++) {
            const item = equips[i];
            if (item) {
                value += item.params[paramId];
            }
        }
        return value;
    }

    attackAnimationId1(): number {
        if (this.hasNoWeapons()) {
            return this.bareHandsAnimationId();
        } else {
            const weapons = this.weapons();
            return weapons[0] ? weapons[0].animationId : 0;
        }
    }

    attackAnimationId2(): number {
        const weapons = this.weapons();
        return weapons[1] ? weapons[1].animationId : 0;
    }

    bareHandsAnimationId(): number {
        return 1;
    }

    changeExp(exp: number, show: boolean): void {
        this._exp[this._classId] = Math.max(exp, 0);
        const lastLevel = this._level;
        const lastSkills = this.skills();
        while (!this.isMaxLevel() && this.currentExp() >= this.nextLevelExp()) {
            this.levelUp();
        }
        while (this.currentExp() < this.currentLevelExp()) {
            this.levelDown();
        }
        if (show && this._level > lastLevel) {
            this.displayLevelUp(this.findNewSkills(lastSkills));
        }
        this.refresh();
    }

    levelUp(): void {
        this._level++;
        this.currentClass().learnings.forEach((learning: any) => {
            if (learning.level === this._level) {
                this.learnSkill(learning.skillId);
            }
        });
    }

    levelDown(): void {
        this._level--;
    }

    findNewSkills(lastSkills: any[]): any[] {
        const newSkills = this.skills();
        for (let i = 0; i < lastSkills.length; i++) {
            const index = newSkills.indexOf(lastSkills[i]);
            if (index >= 0) {
                newSkills.splice(index, 1);
            }
        }
        return newSkills;
    }

    displayLevelUp(newSkills: any[]): void {
        const text = format(TextManager.levelUp, this._name, TextManager.level, this._level);
        $gameMessage.newPage();
        $gameMessage.add(text);
        newSkills.forEach(skill => {
            $gameMessage.add(format(TextManager.obtainSkill, skill.name));
        });
    }

    gainExp(exp: number): void {
        const newExp = this.currentExp() + Math.round(exp * this.finalExpRate());
        this.changeExp(newExp, this.shouldDisplayLevelUp());
    }

    finalExpRate(): number {
        return this.exr * (this.isBattleMember() ? 1 : this.benchMembersExpRate());
    }

    benchMembersExpRate(): number {
        return $dataSystem.optExtraExp ? 1 : 0;
    }

    shouldDisplayLevelUp(): boolean {
        return true;
    }

    changeLevel(level: number, show: boolean): void {
        level = clamp(level, 1, this.maxLevel());
        this.changeExp(this.expForLevel(level), show);
    }

    learnSkill(skillId: number): void {
        if (!this.isLearnedSkill(skillId)) {
            this._skills.push(skillId);
            this._skills.sort((a, b) => a - b);
        }
    }

    forgetSkill(skillId: number): void {
        const index = this._skills.indexOf(skillId);
        if (index >= 0) {
            this._skills.splice(index, 1);
        }
    }

    isLearnedSkill(skillId: number): boolean {
        return this._skills.includes(skillId);
    }

    hasSkill(skillId: number): boolean {
        return this.skills().includes($dataSkills[skillId]);
    }

    changeClass(classId: number, keepExp: boolean): void {
        if (keepExp) {
            this._exp[classId] = this.currentExp();
        }
        this._classId = classId;
        this.changeExp(this._exp[this._classId] || 0, false);
        this.refresh();
    }

    setCharacterImage(characterName: string, characterIndex: number): void {
        this._characterName = characterName;
        this._characterIndex = characterIndex;
    }

    setFaceImage(faceName: string, faceIndex: number): void {
        this._faceName = faceName;
        this._faceIndex = faceIndex;
    }

    setBattlerImage(battlerName: string): void {
        this._battlerName = battlerName;
    }

    isSpriteVisible(): boolean {
        return $gameSystem.isSideView();
    }

    startAnimation(animationId: number, mirror: boolean, delay: number): void {
        mirror = !mirror;
        super.startAnimation(animationId, mirror, delay);
    }

    performActionStart(action: any): void {
        super.performActionStart(action);
    }

    performAction(action: any): void {
        super.performAction(action);
        if (action.isAttack()) {
            this.performAttack();
        } else if (action.isGuard()) {
            this.requestMotion('guard');
        } else if (action.isMagicSkill()) {
            this.requestMotion('spell');
        } else if (action.isSkill()) {
            this.requestMotion('skill');
        } else if (action.isItem()) {
            this.requestMotion('item');
        }
    }

    performActionEnd(): void {
        super.performActionEnd();
    }

    performAttack(): void {
        const weapons = this.weapons();
        const wtypeId = weapons[0] ? weapons[0].wtypeId : 0;
        const attackMotion = $dataSystem.attackMotions[wtypeId];
        if (attackMotion) {
            if (attackMotion.type === 0) {
                this.requestMotion('thrust');
            } else if (attackMotion.type === 1) {
                this.requestMotion('swing');
            } else if (attackMotion.type === 2) {
                this.requestMotion('missile');
            }
            this.startWeaponAnimation(attackMotion.weaponImageId);
        }
    }

    performDamage(): void {
        super.performDamage();
        if (this.isSpriteVisible()) {
            this.requestMotion('damage');
        } else {
            $gameScreen.startShake(5, 5, 10);
        }
        SoundManager.playActorDamage();
    }

    performEvasion(): void {
        super.performEvasion();
        this.requestMotion('evade');
    }

    performMagicEvasion(): void {
        super.performMagicEvasion();
        this.requestMotion('evade');
    }

    performCounter(): void {
        super.performCounter();
        this.performAttack();
    }

    performCollapse(): void {
        super.performCollapse();
        if ($gameParty.inBattle()) {
            SoundManager.playActorCollapse();
        }
    }

    performVictory(): void {
        if (this.canMove()) {
            this.requestMotion('victory');
        }
    }

    performEscape(): void {
        if (this.canMove()) {
            this.requestMotion('escape');
        }
    }

    makeActionList(): any[] {
        const list: any[] = [];
        let action = new Game_Action(this);
        action.setAttack();
        list.push(action);
        this.usableSkills().forEach(skill => {
            action = new Game_Action(this);
            action.setSkill(skill.id);
            list.push(action);
        });
        return list;
    }

    makeAutoBattleActions(): void {
        for (let i = 0; i < this.numActions(); i++) {
            const list = this.makeActionList();
            let maxValue = Number.MIN_VALUE;
            for (let j = 0; j < list.length; j++) {
                const value = list[j].evaluate();
                if (value > maxValue) {
                    maxValue = value;
                    this.setAction(i, list[j]);
                }
            }
        }
        this.setActionState('waiting');
    }

    makeConfusionActions(): void {
        for (let i = 0; i < this.numActions(); i++) {
            this.action(i).setConfusion();
        }
        this.setActionState('waiting');
    }

    makeActions(): void {
        super.makeActions();
        if (this.numActions() > 0) {
            this.setActionState('undecided');
        } else {
            this.setActionState('waiting');
        }
        if (this.isAutoBattle()) {
            this.makeAutoBattleActions();
        } else if (this.isConfused()) {
            this.makeConfusionActions();
        }
    }

    onPlayerWalk(): void {
        this.clearResult();
        this.checkFloorEffect();
        if ($gamePlayer.isNormal()) {
            this.turnEndOnMap();
            this.states().forEach(state => {
                this.updateStateSteps(state);
            });
            this.showAddedStates();
            this.showRemovedStates();
        }
    }

    updateStateSteps(state: any): void {
        if (state.removeByWalking) {
            if (this._stateSteps[state.id] > 0) {
                if (--this._stateSteps[state.id] === 0) {
                    this.removeState(state.id);
                }
            }
        }
    }

    showAddedStates(): void {
        this.result().addedStateObjects().forEach((state: any) => {
            if (state.message1) {
                $gameMessage.add(this._name + state.message1);
            }
        });
    }

    showRemovedStates(): void {
        this.result().removedStateObjects().forEach((state: any) => {
            if (state.message4) {
                $gameMessage.add(this._name + state.message4);
            }
        });
    }

    stepsForTurn(): number {
        return 20;
    }

    turnEndOnMap(): void {
        if ($gameParty.steps() % this.stepsForTurn() === 0) {
            this.onTurnEnd();
            if (this.result().hpDamage > 0) {
                this.performMapDamage();
            }
        }
    }

    checkFloorEffect(): void {
        if ($gamePlayer.isOnDamageFloor()) {
            this.executeFloorDamage();
        }
    }

    executeFloorDamage(): void {
        let damage = Math.floor(this.basicFloorDamage() * this.fdr);
        damage = Math.min(damage, this.maxFloorDamage());
        this.gainHp(-damage);
        if (damage > 0) {
            this.performMapDamage();
        }
    }

    basicFloorDamage(): number {
        return 10;
    }

    maxFloorDamage(): number {
        return $dataSystem.optFloorDeath ? this.hp : Math.max(this.hp - 1, 0);
    }

    performMapDamage(): void {
        if (!$gameParty.inBattle()) {
            $gameScreen.startFlashForDamage();
        }
    }

    clearActions(): void {
        super.clearActions();
        this._actionInputIndex = 0;
    }

    inputtingAction(): any {
        return this.action(this._actionInputIndex);
    }

    selectNextCommand(): boolean {
        if (this._actionInputIndex < this.numActions() - 1) {
            this._actionInputIndex++;
            return true;
        } else {
            return false;
        }
    }

    selectPreviousCommand(): boolean {
        if (this._actionInputIndex > 0) {
            this._actionInputIndex--;
            return true;
        } else {
            return false;
        }
    }

    lastMenuSkill(): any {
        return this._lastMenuSkill.object();
    }

    setLastMenuSkill(skill: any): void {
        this._lastMenuSkill.setObject(skill);
    }

    lastBattleSkill(): any {
        return this._lastBattleSkill.object();
    }

    setLastBattleSkill(skill: any): void {
        this._lastBattleSkill.setObject(skill);
    }

    lastCommandSymbol(): string {
        return this._lastCommandSymbol;
    }

    setLastCommandSymbol(symbol: string): void {
        this._lastCommandSymbol = symbol;
    }

    testEscape(item: any): boolean {
        return item.effects.some((effect: any) => {
            return effect && effect.code === Game_Action.EFFECT_SPECIAL;
        });
    }

    meetsUsableItemConditions(item: any): boolean {
        if ($gameParty.inBattle() && !BattleManager.canEscape() && this.testEscape(item)) {
            return false;
        }
        return Game_BattlerBase.prototype.meetsUsableItemConditions.call(this, item);
    }
}

// Register with JsonEx for save/load compatibility
JsonEx.registerClass('Game_Actor', Game_Actor);
