//-----------------------------------------------------------------------------
// AudioManager
//
// The static class that handles BGM, BGS, ME and SE.

import { Graphics } from '../core/Graphics';
import { Html5Audio } from '../core/Html5Audio';
import { Utils } from '../core/Utils';
import { WebAudio } from '../core/WebAudio';
import type { AudioObject } from '../types/managers';

export class AudioManager {
    static _masterVolume: number   = 1;   // (min: 0, max: 1)
    static _bgmVolume: number      = 100;
    static _bgsVolume: number      = 100;
    static _meVolume: number       = 100;
    static _seVolume: number       = 100;
    static _currentBgm: AudioObject | null  = null;
    static _currentBgs: AudioObject | null  = null;
    static _bgmBuffer: any        = null;
    static _bgsBuffer: any        = null;
    static _meBuffer: any         = null;
    static _seBuffers: any[]      = [];
    static _staticBuffers: any[]  = [];
    static _replayFadeTime: number = 0.5;
    static _path: string           = 'audio/';
    static _blobUrl: string | null = null;
    static _creationHook: ((audio: any) => void) | null = null;

    static get masterVolume(): number { return this._masterVolume; }
    static set masterVolume(value: number) {
        this._masterVolume = value;
        WebAudio.setMasterVolume(this._masterVolume);
        Graphics.setVideoVolume(this._masterVolume);
    }

    static get bgmVolume(): number { return this._bgmVolume; }
    static set bgmVolume(value: number) {
        this._bgmVolume = value;
        this.updateBgmParameters(this._currentBgm);
    }

    static get bgsVolume(): number { return this._bgsVolume; }
    static set bgsVolume(value: number) {
        this._bgsVolume = value;
        this.updateBgsParameters(this._currentBgs);
    }

    static get meVolume(): number { return this._meVolume; }
    static set meVolume(value: number) {
        this._meVolume = value;
        this.updateMeParameters(this._currentMe);
    }

    static get seVolume(): number { return this._seVolume; }
    static set seVolume(value: number) {
        this._seVolume = value;
    }

    // _currentMe is not tracked as a separate property in original - accessed via _meBuffer playback
    static _currentMe: AudioObject | null = null;

    static playBgm(bgm: AudioObject, pos?: number): void {
        if (this.isCurrentBgm(bgm)) {
            this.updateBgmParameters(bgm);
        } else {
            this.stopBgm();
            if (bgm.name) {
                if (Decrypter.hasEncryptedAudio && this.shouldUseHtml5Audio()) {
                    this.playEncryptedBgm(bgm, pos);
                } else {
                    this._bgmBuffer = this.createBuffer('bgm', bgm.name);
                    this.updateBgmParameters(bgm);
                    if (!this._meBuffer) {
                        this._bgmBuffer.play(true, pos || 0);
                    }
                }
            }
        }
        this.updateCurrentBgm(bgm, pos);
    }

    static playEncryptedBgm(bgm: AudioObject, pos?: number): void {
        const ext = this.audioFileExt();
        let url = this._path + 'bgm/' + encodeURIComponent(bgm.name) + ext;
        url = Decrypter.extToEncryptExt(url);
        Decrypter.decryptHTML5Audio(url, bgm, pos);
    }

    static createDecryptBuffer(url: string, bgm: AudioObject, pos?: number): void {
        this._blobUrl = url;
        this._bgmBuffer = this.createBuffer('bgm', bgm.name);
        this.updateBgmParameters(bgm);
        if (!this._meBuffer) {
            this._bgmBuffer.play(true, pos || 0);
        }
        this.updateCurrentBgm(bgm, pos);
    }

    static replayBgm(bgm: AudioObject): void {
        if (this.isCurrentBgm(bgm)) {
            this.updateBgmParameters(bgm);
        } else {
            this.playBgm(bgm, bgm.pos);
            if (this._bgmBuffer) {
                this._bgmBuffer.fadeIn(this._replayFadeTime);
            }
        }
    }

    static isCurrentBgm(bgm: AudioObject): boolean {
        return !!(this._currentBgm && this._bgmBuffer &&
                this._currentBgm.name === bgm.name);
    }

    static updateBgmParameters(bgm: AudioObject | null): void {
        this.updateBufferParameters(this._bgmBuffer, this._bgmVolume, bgm);
    }

    static updateCurrentBgm(bgm: AudioObject, pos?: number): void {
        this._currentBgm = {
            name: bgm.name,
            volume: bgm.volume,
            pitch: bgm.pitch,
            pan: bgm.pan,
            pos: pos
        };
    }

    static stopBgm(): void {
        if (this._bgmBuffer) {
            this._bgmBuffer.stop();
            this._bgmBuffer = null;
            this._currentBgm = null;
        }
    }

    static fadeOutBgm(duration: number): void {
        if (this._bgmBuffer && this._currentBgm) {
            this._bgmBuffer.fadeOut(duration);
            this._currentBgm = null;
        }
    }

    static fadeInBgm(duration: number): void {
        if (this._bgmBuffer && this._currentBgm) {
            this._bgmBuffer.fadeIn(duration);
        }
    }

    static playBgs(bgs: AudioObject, pos?: number): void {
        if (this.isCurrentBgs(bgs)) {
            this.updateBgsParameters(bgs);
        } else {
            this.stopBgs();
            if (bgs.name) {
                this._bgsBuffer = this.createBuffer('bgs', bgs.name);
                this.updateBgsParameters(bgs);
                this._bgsBuffer.play(true, pos || 0);
            }
        }
        this.updateCurrentBgs(bgs, pos);
    }

    static replayBgs(bgs: AudioObject): void {
        if (this.isCurrentBgs(bgs)) {
            this.updateBgsParameters(bgs);
        } else {
            this.playBgs(bgs, bgs.pos);
            if (this._bgsBuffer) {
                this._bgsBuffer.fadeIn(this._replayFadeTime);
            }
        }
    }

    static isCurrentBgs(bgs: AudioObject): boolean {
        return !!(this._currentBgs && this._bgsBuffer &&
                this._currentBgs.name === bgs.name);
    }

    static updateBgsParameters(bgs: AudioObject | null): void {
        this.updateBufferParameters(this._bgsBuffer, this._bgsVolume, bgs);
    }

    static updateCurrentBgs(bgs: AudioObject, pos?: number): void {
        this._currentBgs = {
            name: bgs.name,
            volume: bgs.volume,
            pitch: bgs.pitch,
            pan: bgs.pan,
            pos: pos
        };
    }

    static stopBgs(): void {
        if (this._bgsBuffer) {
            this._bgsBuffer.stop();
            this._bgsBuffer = null;
            this._currentBgs = null;
        }
    }

    static fadeOutBgs(duration: number): void {
        if (this._bgsBuffer && this._currentBgs) {
            this._bgsBuffer.fadeOut(duration);
            this._currentBgs = null;
        }
    }

    static fadeInBgs(duration: number): void {
        if (this._bgsBuffer && this._currentBgs) {
            this._bgsBuffer.fadeIn(duration);
        }
    }

    static playMe(me: AudioObject): void {
        this.stopMe();
        if (me.name) {
            if (this._bgmBuffer && this._currentBgm) {
                this._currentBgm.pos = this._bgmBuffer.seek();
                this._bgmBuffer.stop();
            }
            this._meBuffer = this.createBuffer('me', me.name);
            this.updateMeParameters(me);
            this._meBuffer.play(false);
            this._meBuffer.addStopListener(this.stopMe.bind(this));
        }
    }

    static updateMeParameters(me: AudioObject | null): void {
        this.updateBufferParameters(this._meBuffer, this._meVolume, me);
    }

    static fadeOutMe(duration: number): void {
        if (this._meBuffer) {
            this._meBuffer.fadeOut(duration);
        }
    }

    static stopMe(): void {
        if (this._meBuffer) {
            this._meBuffer.stop();
            this._meBuffer = null;
            if (this._bgmBuffer && this._currentBgm && !this._bgmBuffer.isPlaying()) {
                this._bgmBuffer.play(true, this._currentBgm.pos);
                this._bgmBuffer.fadeIn(this._replayFadeTime);
            }
        }
    }

    static playSe(se: AudioObject): void {
        if (se.name) {
            this._seBuffers = this._seBuffers.filter(function(audio) {
                return audio.isPlaying();
            });
            const buffer = this.createBuffer('se', se.name);
            this.updateSeParameters(buffer, se);
            buffer.play(false);
            this._seBuffers.push(buffer);
        }
    }

    static updateSeParameters(buffer: any, se: AudioObject): void {
        this.updateBufferParameters(buffer, this._seVolume, se);
    }

    static stopSe(): void {
        this._seBuffers.forEach(function(buffer) {
            buffer.stop();
        });
        this._seBuffers = [];
    }

    static playStaticSe(se: AudioObject): void {
        if (se.name) {
            this.loadStaticSe(se);
            for (let i = 0; i < this._staticBuffers.length; i++) {
                const buffer = this._staticBuffers[i];
                if (buffer._reservedSeName === se.name) {
                    buffer.stop();
                    this.updateSeParameters(buffer, se);
                    buffer.play(false);
                    break;
                }
            }
        }
    }

    static loadStaticSe(se: AudioObject): void {
        if (se.name && !this.isStaticSe(se)) {
            const buffer = this.createBuffer('se', se.name);
            buffer._reservedSeName = se.name;
            this._staticBuffers.push(buffer);
            if (this.shouldUseHtml5Audio()) {
                Html5Audio.setStaticSe(buffer._url);
            }
        }
    }

    static isStaticSe(se: AudioObject): boolean {
        for (let i = 0; i < this._staticBuffers.length; i++) {
            const buffer = this._staticBuffers[i];
            if (buffer._reservedSeName === se.name) {
                return true;
            }
        }
        return false;
    }

    static stopAll(): void {
        this.stopMe();
        this.stopBgm();
        this.stopBgs();
        this.stopSe();
    }

    static saveBgm(): AudioObject {
        if (this._currentBgm) {
            const bgm = this._currentBgm;
            return {
                name: bgm.name,
                volume: bgm.volume,
                pitch: bgm.pitch,
                pan: bgm.pan,
                pos: this._bgmBuffer ? this._bgmBuffer.seek() : 0
            };
        } else {
            return this.makeEmptyAudioObject();
        }
    }

    static saveBgs(): AudioObject {
        if (this._currentBgs) {
            const bgs = this._currentBgs;
            return {
                name: bgs.name,
                volume: bgs.volume,
                pitch: bgs.pitch,
                pan: bgs.pan,
                pos: this._bgsBuffer ? this._bgsBuffer.seek() : 0
            };
        } else {
            return this.makeEmptyAudioObject();
        }
    }

    static makeEmptyAudioObject(): AudioObject {
        return { name: '', volume: 0, pitch: 0 };
    }

    static createBuffer(folder: string, name: string): any {
        const ext = this.audioFileExt();
        const url = this._path + folder + '/' + encodeURIComponent(name) + ext;
        if (this.shouldUseHtml5Audio() && folder === 'bgm') {
            if (this._blobUrl) Html5Audio.setup(this._blobUrl);
            else Html5Audio.setup(url);
            return Html5Audio;
        } else {
            const audio = new WebAudio(url);
            this._callCreationHook(audio);
            return audio;
        }
    }

    static updateBufferParameters(buffer: any, configVolume: number, audio: AudioObject | null): void {
        if (buffer && audio) {
            buffer.volume = configVolume * (audio.volume || 0) / 10000;
            buffer.pitch = (audio.pitch || 0) / 100;
            buffer.pan = (audio.pan || 0) / 100;
        }
    }

    static audioFileExt(): string {
        if (WebAudio.canPlayOgg() && !Utils.isMobileDevice()) {
            return '.ogg';
        } else {
            return '.m4a';
        }
    }

    static shouldUseHtml5Audio(): boolean {
        // The only case where we wanted html5audio was android/ no encrypt
        // Atsuma-ru asked to force webaudio there too, so just return false for ALL
        // return Utils.isAndroidChrome() && !Decrypter.hasEncryptedAudio;
        return false;
    }

    static checkErrors(): void {
        this.checkWebAudioError(this._bgmBuffer);
        this.checkWebAudioError(this._bgsBuffer);
        this.checkWebAudioError(this._meBuffer);
        this._seBuffers.forEach(function(this: typeof AudioManager, buffer: any) {
            this.checkWebAudioError(buffer);
        }.bind(this));
        this._staticBuffers.forEach(function(this: typeof AudioManager, buffer: any) {
            this.checkWebAudioError(buffer);
        }.bind(this));
    }

    static checkWebAudioError(webAudio: any): void {
        if (webAudio && webAudio.isError()) {
            throw new Error('Failed to load: ' + webAudio.url);
        }
    }

    static setCreationHook(hook: (audio: any) => void): void {
        this._creationHook = hook;
    }

    static _callCreationHook(audio: any): void {
        if (this._creationHook) this._creationHook(audio);
    }
}

// Forward reference to Decrypter (core module, loaded before managers)
declare const Decrypter: {
    hasEncryptedAudio: boolean;
    extToEncryptExt(url: string): string;
    decryptHTML5Audio(url: string, bgm: any, pos?: number): void;
};
