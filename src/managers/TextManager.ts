//-----------------------------------------------------------------------------
// TextManager
//
// The static class that handles terms and messages.

export class TextManager {
    static basic(basicId: number): string {
        return $dataSystem.terms.basic[basicId] || '';
    }

    static param(paramId: number): string {
        return $dataSystem.terms.params[paramId] || '';
    }

    static command(commandId: number): string {
        return $dataSystem.terms.commands[commandId] || '';
    }

    static message(messageId: string): string {
        return $dataSystem.terms.messages[messageId] || '';
    }

    static getter(method: 'basic' | 'param' | 'command' | 'message', param: number | string): PropertyDescriptor {
        return {
            get: function(this: typeof TextManager) {
                return (this as any)[method](param);
            },
            configurable: true
        };
    }

    static get currencyUnit(): string { return $dataSystem.currencyUnit; }

    static get level(): string          { return TextManager.basic(0); }
    static get levelA(): string         { return TextManager.basic(1); }
    static get hp(): string             { return TextManager.basic(2); }
    static get hpA(): string            { return TextManager.basic(3); }
    static get mp(): string             { return TextManager.basic(4); }
    static get mpA(): string            { return TextManager.basic(5); }
    static get tp(): string             { return TextManager.basic(6); }
    static get tpA(): string            { return TextManager.basic(7); }
    static get exp(): string            { return TextManager.basic(8); }
    static get expA(): string           { return TextManager.basic(9); }
    static get fight(): string          { return TextManager.command(0); }
    static get escape(): string         { return TextManager.command(1); }
    static get attack(): string         { return TextManager.command(2); }
    static get guard(): string          { return TextManager.command(3); }
    static get item(): string           { return TextManager.command(4); }
    static get skill(): string          { return TextManager.command(5); }
    static get equip(): string          { return TextManager.command(6); }
    static get status(): string         { return TextManager.command(7); }
    static get formation(): string      { return TextManager.command(8); }
    static get save(): string           { return TextManager.command(9); }
    static get gameEnd(): string        { return TextManager.command(10); }
    static get options(): string        { return TextManager.command(11); }
    static get weapon(): string         { return TextManager.command(12); }
    static get armor(): string          { return TextManager.command(13); }
    static get keyItem(): string        { return TextManager.command(14); }
    static get equip2(): string         { return TextManager.command(15); }
    static get optimize(): string       { return TextManager.command(16); }
    static get clear(): string          { return TextManager.command(17); }
    static get newGame(): string        { return TextManager.command(18); }
    static get continue_(): string      { return TextManager.command(19); }
    static get toTitle(): string        { return TextManager.command(21); }
    static get cancel(): string         { return TextManager.command(22); }
    static get buy(): string            { return TextManager.command(24); }
    static get sell(): string           { return TextManager.command(25); }
    static get alwaysDash(): string     { return TextManager.message('alwaysDash'); }
    static get commandRemember(): string { return TextManager.message('commandRemember'); }
    static get bgmVolume(): string      { return TextManager.message('bgmVolume'); }
    static get bgsVolume(): string      { return TextManager.message('bgsVolume'); }
    static get meVolume(): string       { return TextManager.message('meVolume'); }
    static get seVolume(): string       { return TextManager.message('seVolume'); }
    static get possession(): string     { return TextManager.message('possession'); }
    static get expTotal(): string       { return TextManager.message('expTotal'); }
    static get expNext(): string        { return TextManager.message('expNext'); }
    static get saveMessage(): string    { return TextManager.message('saveMessage'); }
    static get loadMessage(): string    { return TextManager.message('loadMessage'); }
    static get file(): string           { return TextManager.message('file'); }
    static get partyName(): string      { return TextManager.message('partyName'); }
    static get emerge(): string         { return TextManager.message('emerge'); }
    static get preemptive(): string     { return TextManager.message('preemptive'); }
    static get surprise(): string       { return TextManager.message('surprise'); }
    static get escapeStart(): string    { return TextManager.message('escapeStart'); }
    static get escapeFailure(): string  { return TextManager.message('escapeFailure'); }
    static get victory(): string        { return TextManager.message('victory'); }
    static get defeat(): string         { return TextManager.message('defeat'); }
    static get obtainExp(): string      { return TextManager.message('obtainExp'); }
    static get obtainGold(): string     { return TextManager.message('obtainGold'); }
    static get obtainItem(): string     { return TextManager.message('obtainItem'); }
    static get levelUp(): string        { return TextManager.message('levelUp'); }
    static get obtainSkill(): string    { return TextManager.message('obtainSkill'); }
    static get useItem(): string        { return TextManager.message('useItem'); }
    static get criticalToEnemy(): string { return TextManager.message('criticalToEnemy'); }
    static get criticalToActor(): string { return TextManager.message('criticalToActor'); }
    static get actorDamage(): string    { return TextManager.message('actorDamage'); }
    static get actorRecovery(): string  { return TextManager.message('actorRecovery'); }
    static get actorGain(): string      { return TextManager.message('actorGain'); }
    static get actorLoss(): string      { return TextManager.message('actorLoss'); }
    static get actorDrain(): string     { return TextManager.message('actorDrain'); }
    static get actorNoDamage(): string  { return TextManager.message('actorNoDamage'); }
    static get actorNoHit(): string     { return TextManager.message('actorNoHit'); }
    static get enemyDamage(): string    { return TextManager.message('enemyDamage'); }
    static get enemyRecovery(): string  { return TextManager.message('enemyRecovery'); }
    static get enemyGain(): string      { return TextManager.message('enemyGain'); }
    static get enemyLoss(): string      { return TextManager.message('enemyLoss'); }
    static get enemyDrain(): string     { return TextManager.message('enemyDrain'); }
    static get enemyNoDamage(): string  { return TextManager.message('enemyNoDamage'); }
    static get enemyNoHit(): string     { return TextManager.message('enemyNoHit'); }
    static get evasion(): string        { return TextManager.message('evasion'); }
    static get magicEvasion(): string   { return TextManager.message('magicEvasion'); }
    static get magicReflection(): string { return TextManager.message('magicReflection'); }
    static get counterAttack(): string  { return TextManager.message('counterAttack'); }
    static get substitute(): string     { return TextManager.message('substitute'); }
    static get buffAdd(): string        { return TextManager.message('buffAdd'); }
    static get debuffAdd(): string      { return TextManager.message('debuffAdd'); }
    static get buffRemove(): string     { return TextManager.message('buffRemove'); }
    static get actionFailure(): string  { return TextManager.message('actionFailure'); }
}
