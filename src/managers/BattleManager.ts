//-----------------------------------------------------------------------------
// BattleManager
//
// The static class that manages battle progress.

import { format } from '@utils';
import { AudioManager } from './AudioManager';
import { SceneManager } from './SceneManager';
import { SoundManager } from './SoundManager';
import { TextManager } from './TextManager';

export class BattleManager {
    static _phase: string | null        = 'init';
    static _canEscape: boolean          = false;
    static _canLose: boolean            = false;
    static _battleTest: boolean         = false;
    static _eventCallback: ((result: number) => void) | null = null;
    static _preemptive: boolean         = false;
    static _surprise: boolean           = false;
    static _actorIndex: number          = -1;
    static _actionForcedBattler: any    = null;
    static _mapBgm: any                 = null;
    static _mapBgs: any                 = null;
    static _actionBattlers: any[]       = [];
    static _subject: any                = null;
    static _action: any                 = null;
    static _targets: any[]              = [];
    static _logWindow: any              = null;
    static _statusWindow: any           = null;
    static _spriteset: any              = null;
    static _escapeRatio: number         = 0;
    static _escaped: boolean            = false;
    static _rewards: Record<string, any> = {};
    static _turnForced: boolean         = false;

    static setup(troopId: number, canEscape: boolean, canLose: boolean): void {
        this.initMembers();
        this._canEscape = canEscape;
        this._canLose = canLose;
        $gameTroop.setup(troopId);
        $gameScreen.onBattleStart();
        this.makeEscapeRatio();
    }

    static initMembers(): void {
        this._phase = 'init';
        this._canEscape = false;
        this._canLose = false;
        this._battleTest = false;
        this._eventCallback = null;
        this._preemptive = false;
        this._surprise = false;
        this._actorIndex = -1;
        this._actionForcedBattler = null;
        this._mapBgm = null;
        this._mapBgs = null;
        this._actionBattlers = [];
        this._subject = null;
        this._action = null;
        this._targets = [];
        this._logWindow = null;
        this._statusWindow = null;
        this._spriteset = null;
        this._escapeRatio = 0;
        this._escaped = false;
        this._rewards = {};
        this._turnForced = false;
    }

    static isBattleTest(): boolean {
        return this._battleTest;
    }

    static setBattleTest(battleTest: boolean): void {
        this._battleTest = battleTest;
    }

    static setEventCallback(callback: (result: number) => void): void {
        this._eventCallback = callback;
    }

    static setLogWindow(logWindow: any): void {
        this._logWindow = logWindow;
    }

    static setStatusWindow(statusWindow: any): void {
        this._statusWindow = statusWindow;
    }

    static setSpriteset(spriteset: any): void {
        this._spriteset = spriteset;
    }

    static onEncounter(): void {
        this._preemptive = (Math.random() < this.ratePreemptive());
        this._surprise = (Math.random() < this.rateSurprise() && !this._preemptive);
    }

    static ratePreemptive(): number {
        return $gameParty.ratePreemptive($gameTroop.agility());
    }

    static rateSurprise(): number {
        return $gameParty.rateSurprise($gameTroop.agility());
    }

    static saveBgmAndBgs(): void {
        this._mapBgm = AudioManager.saveBgm();
        this._mapBgs = AudioManager.saveBgs();
    }

    static playBattleBgm(): void {
        AudioManager.playBgm($gameSystem.battleBgm());
        AudioManager.stopBgs();
    }

    static playVictoryMe(): void {
        AudioManager.playMe($gameSystem.victoryMe());
    }

    static playDefeatMe(): void {
        AudioManager.playMe($gameSystem.defeatMe());
    }

    static replayBgmAndBgs(): void {
        if (this._mapBgm) {
            AudioManager.replayBgm(this._mapBgm);
        } else {
            AudioManager.stopBgm();
        }
        if (this._mapBgs) {
            AudioManager.replayBgs(this._mapBgs);
        }
    }

    static makeEscapeRatio(): void {
        this._escapeRatio = 0.5 * $gameParty.agility() / $gameTroop.agility();
    }

    static update(): void {
        if (!this.isBusy() && !this.updateEvent()) {
            switch (this._phase) {
            case 'start':
                this.startInput();
                break;
            case 'turn':
                this.updateTurn();
                break;
            case 'action':
                this.updateAction();
                break;
            case 'turnEnd':
                this.updateTurnEnd();
                break;
            case 'battleEnd':
                this.updateBattleEnd();
                break;
            }
        }
    }

    static updateEvent(): boolean {
        switch (this._phase) {
            case 'start':
            case 'turn':
            case 'turnEnd':
                if (this.isActionForced()) {
                    this.processForcedAction();
                    return true;
                } else {
                    return this.updateEventMain();
                }
        }
        return this.checkAbort();
    }

    static updateEventMain(): boolean {
        $gameTroop.updateInterpreter();
        $gameParty.requestMotionRefresh();
        if ($gameTroop.isEventRunning() || this.checkBattleEnd()) {
            return true;
        }
        $gameTroop.setupBattleEvent();
        if ($gameTroop.isEventRunning() || SceneManager.isSceneChanging()) {
            return true;
        }
        return false;
    }

    static isBusy(): boolean {
        return ($gameMessage.isBusy() || this._spriteset.isBusy() ||
                this._logWindow.isBusy());
    }

    static isInputting(): boolean {
        return this._phase === 'input';
    }

    static isInTurn(): boolean {
        return this._phase === 'turn';
    }

    static isTurnEnd(): boolean {
        return this._phase === 'turnEnd';
    }

    static isAborting(): boolean {
        return this._phase === 'aborting';
    }

    static isBattleEnd(): boolean {
        return this._phase === 'battleEnd';
    }

    static canEscape(): boolean {
        return this._canEscape;
    }

    static canLose(): boolean {
        return this._canLose;
    }

    static isEscaped(): boolean {
        return this._escaped;
    }

    static actor(): any {
        return this._actorIndex >= 0 ? $gameParty.members()[this._actorIndex] : null;
    }

    static clearActor(): void {
        this.changeActor(-1, '');
    }

    static changeActor(newActorIndex: number, lastActorActionState: string): void {
        const lastActor = this.actor();
        this._actorIndex = newActorIndex;
        const newActor = this.actor();
        if (lastActor) {
            lastActor.setActionState(lastActorActionState);
        }
        if (newActor) {
            newActor.setActionState('inputting');
        }
    }

    static startBattle(): void {
        this._phase = 'start';
        $gameSystem.onBattleStart();
        $gameParty.onBattleStart();
        $gameTroop.onBattleStart();
        this.displayStartMessages();
    }

    static displayStartMessages(): void {
        $gameTroop.enemyNames().forEach(function(name: string) {
            $gameMessage.add(format(TextManager.emerge, name));
        });
        if (this._preemptive) {
            $gameMessage.add(format(TextManager.preemptive, $gameParty.name()));
        } else if (this._surprise) {
            $gameMessage.add(format(TextManager.surprise, $gameParty.name()));
        }
    }

    static startInput(): void {
        this._phase = 'input';
        $gameParty.makeActions();
        $gameTroop.makeActions();
        this.clearActor();
        if (this._surprise || !$gameParty.canInput()) {
            this.startTurn();
        }
    }

    static inputtingAction(): any {
        const actor = this.actor();
        return actor ? actor.inputtingAction() : null;
    }

    static selectNextCommand(): void {
        do {
            const actor = this.actor();
            if (!actor || !actor.selectNextCommand()) {
                this.changeActor(this._actorIndex + 1, 'waiting');
                if (this._actorIndex >= $gameParty.size()) {
                    this.startTurn();
                    break;
                }
            }
        } while (!this.actor().canInput());
    }

    static selectPreviousCommand(): void {
        do {
            const actor = this.actor();
            if (!actor || !actor.selectPreviousCommand()) {
                this.changeActor(this._actorIndex - 1, 'undecided');
                if (this._actorIndex < 0) {
                    return;
                }
            }
        } while (!this.actor().canInput());
    }

    static refreshStatus(): void {
        this._statusWindow.refresh();
    }

    static startTurn(): void {
        this._phase = 'turn';
        this.clearActor();
        $gameTroop.increaseTurn();
        this.makeActionOrders();
        $gameParty.requestMotionRefresh();
        this._logWindow.startTurn();
    }

    static updateTurn(): void {
        $gameParty.requestMotionRefresh();
        if (!this._subject) {
            this._subject = this.getNextSubject();
        }
        if (this._subject) {
            this.processTurn();
        } else {
            this.endTurn();
        }
    }

    static processTurn(): void {
        const subject = this._subject;
        const action = subject.currentAction();
        if (action) {
            action.prepare();
            if (action.isValid()) {
                this.startAction();
            }
            subject.removeCurrentAction();
        } else {
            subject.onAllActionsEnd();
            this.refreshStatus();
            this._logWindow.displayAutoAffectedStatus(subject);
            this._logWindow.displayCurrentState(subject);
            this._logWindow.displayRegeneration(subject);
            this._subject = this.getNextSubject();
        }
    }

    static endTurn(): void {
        this._phase = 'turnEnd';
        this._preemptive = false;
        this._surprise = false;
        this.allBattleMembers().forEach(function(this: typeof BattleManager, battler: any) {
            battler.onTurnEnd();
            this.refreshStatus();
            this._logWindow.displayAutoAffectedStatus(battler);
            this._logWindow.displayRegeneration(battler);
        }, this);
        if (this.isForcedTurn()) {
            this._turnForced = false;
        }
    }

    static isForcedTurn(): boolean {
        return this._turnForced;
    }

    static updateTurnEnd(): void {
        this.startInput();
    }

    static getNextSubject(): any {
        for (;;) {
            const battler = this._actionBattlers.shift();
            if (!battler) {
                return null;
            }
            if (battler.isBattleMember() && battler.isAlive()) {
                return battler;
            }
        }
    }

    static allBattleMembers(): any[] {
        return $gameParty.members().concat($gameTroop.members());
    }

    static makeActionOrders(): void {
        let battlers: any[] = [];
        if (!this._surprise) {
            battlers = battlers.concat($gameParty.members());
        }
        if (!this._preemptive) {
            battlers = battlers.concat($gameTroop.members());
        }
        battlers.forEach(function(battler) {
            battler.makeSpeed();
        });
        battlers.sort(function(a, b) {
            return b.speed() - a.speed();
        });
        this._actionBattlers = battlers;
    }

    static startAction(): void {
        const subject = this._subject;
        const action = subject.currentAction();
        const targets = action.makeTargets();
        this._phase = 'action';
        this._action = action;
        this._targets = targets;
        subject.useItem(action.item());
        this._action.applyGlobal();
        this.refreshStatus();
        this._logWindow.startAction(subject, action, targets);
    }

    static updateAction(): void {
        const target = this._targets.shift();
        if (target) {
            this.invokeAction(this._subject, target);
        } else {
            this.endAction();
        }
    }

    static endAction(): void {
        this._logWindow.endAction(this._subject);
        this._phase = 'turn';
    }

    static invokeAction(subject: any, target: any): void {
        this._logWindow.push('pushBaseLine');
        if (Math.random() < this._action.itemCnt(target)) {
            this.invokeCounterAttack(subject, target);
        } else if (Math.random() < this._action.itemMrf(target)) {
            this.invokeMagicReflection(subject, target);
        } else {
            this.invokeNormalAction(subject, target);
        }
        subject.setLastTarget(target);
        this._logWindow.push('popBaseLine');
        this.refreshStatus();
    }

    static invokeNormalAction(subject: any, target: any): void {
        const realTarget = this.applySubstitute(target);
        this._action.apply(realTarget);
        this._logWindow.displayActionResults(subject, realTarget);
    }

    static invokeCounterAttack(subject: any, target: any): void {
        // TODO(phase-4): replace (window as any) with direct import of Game_Action
        const Game_Action = (window as any).Game_Action;
        const action = new Game_Action(target);
        action.setAttack();
        action.apply(subject);
        this._logWindow.displayCounter(target);
        this._logWindow.displayActionResults(target, subject);
    }

    static invokeMagicReflection(subject: any, target: any): void {
        this._action._reflectionTarget = target;
        this._logWindow.displayReflection(target);
        this._action.apply(subject);
        this._logWindow.displayActionResults(target, subject);
    }

    static applySubstitute(target: any): any {
        if (this.checkSubstitute(target)) {
            const substitute = target.friendsUnit().substituteBattler();
            if (substitute && target !== substitute) {
                this._logWindow.displaySubstitute(substitute, target);
                return substitute;
            }
        }
        return target;
    }

    static checkSubstitute(target: any): boolean {
        return target.isDying() && !this._action.isCertainHit();
    }

    static isActionForced(): boolean {
        return !!this._actionForcedBattler;
    }

    static forceAction(battler: any): void {
        this._actionForcedBattler = battler;
        const index = this._actionBattlers.indexOf(battler);
        if (index >= 0) {
            this._actionBattlers.splice(index, 1);
        }
    }

    static processForcedAction(): void {
        if (this._actionForcedBattler) {
            this._turnForced = true;
            this._subject = this._actionForcedBattler;
            this._actionForcedBattler = null;
            this.startAction();
            this._subject.removeCurrentAction();
        }
    }

    static abort(): void {
        this._phase = 'aborting';
    }

    static checkBattleEnd(): boolean {
        if (this._phase) {
            if (this.checkAbort()) {
                return true;
            } else if ($gameParty.isAllDead()) {
                this.processDefeat();
                return true;
            } else if ($gameTroop.isAllDead()) {
                this.processVictory();
                return true;
            }
        }
        return false;
    }

    static checkAbort(): boolean {
        if ($gameParty.isEmpty() || this.isAborting()) {
            SoundManager.playEscape();
            this._escaped = true;
            this.processAbort();
        }
        return false;
    }

    static processVictory(): void {
        $gameParty.removeBattleStates();
        $gameParty.performVictory();
        this.playVictoryMe();
        this.replayBgmAndBgs();
        this.makeRewards();
        this.displayVictoryMessage();
        this.displayRewards();
        this.gainRewards();
        this.endBattle(0);
    }

    static processEscape(): boolean {
        $gameParty.performEscape();
        SoundManager.playEscape();
        const success = this._preemptive ? true : (Math.random() < this._escapeRatio);
        if (success) {
            this.displayEscapeSuccessMessage();
            this._escaped = true;
            this.processAbort();
        } else {
            this.displayEscapeFailureMessage();
            this._escapeRatio += 0.1;
            $gameParty.clearActions();
            this.startTurn();
        }
        return success;
    }

    static processAbort(): void {
        $gameParty.removeBattleStates();
        this.replayBgmAndBgs();
        this.endBattle(1);
    }

    static processDefeat(): void {
        this.displayDefeatMessage();
        this.playDefeatMe();
        if (this._canLose) {
            this.replayBgmAndBgs();
        } else {
            AudioManager.stopBgm();
        }
        this.endBattle(2);
    }

    static endBattle(result: number): void {
        this._phase = 'battleEnd';
        if (this._eventCallback) {
            this._eventCallback(result);
        }
        if (result === 0) {
            $gameSystem.onBattleWin();
        } else if (this._escaped) {
            $gameSystem.onBattleEscape();
        }
    }

    static updateBattleEnd(): void {
        if (this.isBattleTest()) {
            AudioManager.stopBgm();
            SceneManager.exit();
        } else if (!this._escaped && $gameParty.isAllDead()) {
            if (this._canLose) {
                $gameParty.reviveBattleMembers();
                SceneManager.pop();
            } else {
                // TODO(phase-5): SceneManager.goto(Scene_Gameover)
                SceneManager.goto((window as any).Scene_Gameover);
            }
        } else {
            SceneManager.pop();
        }
        this._phase = null;
    }

    static makeRewards(): void {
        this._rewards = {};
        this._rewards.gold  = $gameTroop.goldTotal();
        this._rewards.exp   = $gameTroop.expTotal();
        this._rewards.items = $gameTroop.makeDropItems();
    }

    static displayVictoryMessage(): void {
        $gameMessage.add(format(TextManager.victory, $gameParty.name()));
    }

    static displayDefeatMessage(): void {
        $gameMessage.add(format(TextManager.defeat, $gameParty.name()));
    }

    static displayEscapeSuccessMessage(): void {
        $gameMessage.add(format(TextManager.escapeStart, $gameParty.name()));
    }

    static displayEscapeFailureMessage(): void {
        $gameMessage.add(format(TextManager.escapeStart, $gameParty.name()));
        $gameMessage.add('\\.' + TextManager.escapeFailure);
    }

    static displayRewards(): void {
        this.displayExp();
        this.displayGold();
        this.displayDropItems();
    }

    static displayExp(): void {
        const exp = this._rewards.exp;
        if (exp > 0) {
            const text = format(TextManager.obtainExp, exp, TextManager.exp);
            $gameMessage.add('\\.' + text);
        }
    }

    static displayGold(): void {
        const gold = this._rewards.gold;
        if (gold > 0) {
            $gameMessage.add('\\.' + format(TextManager.obtainGold, gold));
        }
    }

    static displayDropItems(): void {
        const items = this._rewards.items;
        if (items.length > 0) {
            $gameMessage.newPage();
            items.forEach(function(item: any) {
                $gameMessage.add(format(TextManager.obtainItem, item.name));
            });
        }
    }

    static gainRewards(): void {
        this.gainExp();
        this.gainGold();
        this.gainDropItems();
    }

    static gainExp(): void {
        const exp = this._rewards.exp;
        $gameParty.allMembers().forEach(function(actor: any) {
            actor.gainExp(exp);
        });
    }

    static gainGold(): void {
        $gameParty.gainGold(this._rewards.gold);
    }

    static gainDropItems(): void {
        const items = this._rewards.items;
        items.forEach(function(item: any) {
            $gameParty.gainItem(item, 1);
        });
    }
}
