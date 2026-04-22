//-----------------------------------------------------------------------------
// SceneManager
//
// The static class that manages scene transitions.

import { Bitmap } from '../core/Bitmap';
import { Graphics } from '../core/Graphics';
import { Input } from '../core/Input';
import { ProgressWatcher } from '../core/ProgressWatcher';
import { TouchInput } from '../core/TouchInput';
import { Utils } from '../core/Utils';
import { WebAudio } from '../core/WebAudio';
import { AudioManager } from './AudioManager';
import { ImageManager } from './ImageManager';
import { PluginManager } from './PluginManager';

export class SceneManager {
    /*
     * Gets the current time in ms without on iOS Safari.
     * @private
     */
    static _getTimeInMsWithoutMobileSafari(): number {
        return performance.now();
    }

    static _scene: any                          = null;
    static _nextScene: any                      = null;
    static _stack: (new () => any)[]            = [];
    static _stopped: boolean                    = false;
    static _sceneStarted: boolean               = false;
    static _exiting: boolean                    = false;
    static _previousClass: (new () => any) | null = null;
    static _backgroundBitmap: Bitmap | null     = null;
    static _screenWidth: number                 = 816;
    static _screenHeight: number                = 624;
    static _boxWidth: number                    = 816;
    static _boxHeight: number                   = 624;
    static _deltaTime: number                   = 1.0 / 60.0;
    static _currentTime: number | undefined = Utils.isMobileSafari()
        ? undefined
        : SceneManager._getTimeInMsWithoutMobileSafari();
    static _accumulator: number  = 0.0;
    static _frameCount: number   = 0;

    static run(sceneClass: new () => any): void {
        try {
            this.initialize();
            this.goto(sceneClass);
            this.requestUpdate();
        } catch (e) {
            this.catchException(e);
        }
    }

    static initialize(): void {
        this.initProgressWatcher();
        this.initGraphics();
        this.checkFileAccess();
        this.initAudio();
        this.initInput();
        this.initNwjs();
        this.checkPluginErrors();
        this.setupErrorHandlers();
    }

    static initProgressWatcher(): void {
        ProgressWatcher.initialize();
    }

    static initGraphics(): void {
        const type = this.preferableRendererType();
        Graphics.initialize(this._screenWidth, this._screenHeight, type);
        Graphics.boxWidth = this._boxWidth;
        Graphics.boxHeight = this._boxHeight;
        Graphics.setLoadingImage('img/system/Loading.png');
        if (Utils.isOptionValid('showfps')) {
            Graphics.showFps();
        }
        if (type === 'webgl') {
            this.checkWebGL();
        }
    }

    static preferableRendererType(): string {
        if (Utils.isOptionValid('canvas')) {
            return 'canvas';
        } else if (Utils.isOptionValid('webgl')) {
            return 'webgl';
        } else {
            return 'auto';
        }
    }

    static shouldUseCanvasRenderer(): boolean {
        return Utils.isMobileDevice();
    }

    static checkWebGL(): void {
        if (!Graphics.hasWebGL()) {
            throw new Error('Your browser does not support WebGL.');
        }
    }

    static checkFileAccess(): void {
        if (!Utils.canReadGameFiles()) {
            throw new Error('Your browser does not allow to read local files.');
        }
    }

    static initAudio(): void {
        const noAudio = Utils.isOptionValid('noaudio');
        if (!WebAudio.initialize(noAudio) && !noAudio) {
            throw new Error('Your browser does not support Web Audio API.');
        }
    }

    static initInput(): void {
        Input.initialize();
        TouchInput.initialize();
    }

    static initNwjs(): void {
        if (Utils.isNwjs()) {
            const gui = (window as any).require('nw.gui');
            const win = gui.Window.get();
            if ((window as any).process.platform === 'darwin' && !win.menu) {
                const menubar = new gui.Menu({ type: 'menubar' });
                const option = { hideEdit: true, hideWindow: true };
                menubar.createMacBuiltin('Game', option);
                win.menu = menubar;
            }
        }
    }

    static checkPluginErrors(): void {
        PluginManager.checkErrors();
    }

    static setupErrorHandlers(): void {
        window.addEventListener('error', this.onError.bind(this));
        document.addEventListener('keydown', this.onKeyDown.bind(this));
    }

    static frameCount(): number {
        return this._frameCount;
    }

    static setFrameCount(frameCount: number): void {
        this._frameCount = frameCount;
    }

    static resetFrameCount(): void {
        this._frameCount = 0;
    }

    static requestUpdate(): void {
        if (!this._stopped) {
            requestAnimationFrame(this.update.bind(this));
        }
    }

    static update(): void {
        try {
            this.tickStart();
            if (Utils.isMobileSafari()) {
                this.updateInputData();
            }
            this.updateManagers();
            this.updateMain();
            this.tickEnd();
        } catch (e) {
            this.catchException(e);
        }
    }

    static terminate(): void {
        window.close();
    }

    static onError(e: ErrorEvent): void {
        console.error(e.message);
        if (e.filename || e.lineno) {
            console.error(e.filename, e.lineno);
            try {
                this.stop();
                Graphics.printError('Error', e.message);
                AudioManager.stopAll();
            } catch (e2) {
                // ignore
            }
        }
    }

    static onKeyDown(event: KeyboardEvent): void {
        if (!event.ctrlKey && !event.altKey) {
            switch (event.keyCode) {
            case 116:   // F5
                if (Utils.isNwjs()) {
                    location.reload();
                }
                break;
            case 119:   // F8
                if (Utils.isNwjs() && Utils.isOptionValid('test')) {
                    (window as any).require('nw.gui').Window.get().showDevTools();
                }
                break;
            }
        }
    }

    static catchException(e: any): void {
        if (e instanceof Error) {
            Graphics.printError(e.name, e.message);
            Graphics.printErrorDetail(e);
            console.error(e.stack);
        } else {
            Graphics.printError('UnknownError', e);
        }
        AudioManager.stopAll();
        this.stop();
    }

    static tickStart(): void {
        Graphics.tickStart();
    }

    static tickEnd(): void {
        Graphics.tickEnd();
    }

    static updateInputData(): void {
        Input.update();
        TouchInput.update();
    }

    static updateMain(): void {
        if (Utils.isMobileSafari()) {
            this.changeScene();
            this.updateScene();
        } else {
            const newTime = this._getTimeInMsWithoutMobileSafari();
            if (this._currentTime === undefined) { this._currentTime = newTime; }
            let fTime = (newTime - this._currentTime) / 1000;
            if (fTime > 0.25) { fTime = 0.25; }
            this._currentTime = newTime;
            this._accumulator += fTime;
            while (this._accumulator >= this._deltaTime) {
                this.updateInputData();
                this.changeScene();
                this.updateScene();
                this._accumulator -= this._deltaTime;
            }
        }
        this.renderScene();
        this.requestUpdate();
    }

    static updateManagers(): void {
        ImageManager.update();
    }

    static changeScene(): void {
        if (this.isSceneChanging() && !this.isCurrentSceneBusy()) {
            if (this._scene) {
                this._scene.terminate();
                this._scene.detachReservation();
                this._previousClass = this._scene.constructor;
            }
            this._scene = this._nextScene;
            if (this._scene) {
                this._scene.attachReservation();
                this._scene.create();
                this._nextScene = null;
                this._sceneStarted = false;
                this.onSceneCreate();
            }
            if (this._exiting) {
                this.terminate();
            }
        }
    }

    static updateScene(): void {
        if (this._scene) {
            if (!this._sceneStarted && this._scene.isReady()) {
                this._scene.start();
                this._sceneStarted = true;
                this.onSceneStart();
            }
            if (this.isCurrentSceneStarted()) {
                this.updateFrameCount();
                this._scene.update();
            }
        }
    }

    static renderScene(): void {
        if (this.isCurrentSceneStarted()) {
            Graphics.render(this._scene);
        } else if (this._scene) {
            this.onSceneLoading();
        }
    }

    static updateFrameCount(): void {
        this._frameCount++;
    }

    static onSceneCreate(): void {
        Graphics.startLoading();
    }

    static onSceneStart(): void {
        Graphics.endLoading();
    }

    static onSceneLoading(): void {
        Graphics.updateLoading();
    }

    static isSceneChanging(): boolean {
        return this._exiting || !!this._nextScene;
    }

    static isCurrentSceneBusy(): boolean {
        return this._scene && this._scene.isBusy();
    }

    static isCurrentSceneStarted(): boolean {
        return this._scene && this._sceneStarted;
    }

    static isNextScene(sceneClass: new () => any): boolean {
        return this._nextScene && this._nextScene.constructor === sceneClass;
    }

    static isPreviousScene(sceneClass: new () => any): boolean {
        return this._previousClass === sceneClass;
    }

    static goto(sceneClass: (new () => any) | null): void {
        if (sceneClass) {
            this._nextScene = new sceneClass();
        }
        if (this._scene) {
            this._scene.stop();
        }
    }

    static push(sceneClass: new () => any): void {
        this._stack.push(this._scene.constructor);
        this.goto(sceneClass);
    }

    static pop(): void {
        if (this._stack.length > 0) {
            this.goto(this._stack.pop()!);
        } else {
            this.exit();
        }
    }

    static exit(): void {
        this.goto(null);
        this._exiting = true;
    }

    static clearStack(): void {
        this._stack = [];
    }

    static stop(): void {
        this._stopped = true;
    }

    static prepareNextScene(...args: any[]): void {
        this._nextScene.prepare.apply(this._nextScene, args);
    }

    static snap(): Bitmap {
        return Bitmap.snap(this._scene);
    }

    static snapForBackground(): void {
        this._backgroundBitmap = this.snap();
        this._backgroundBitmap.blur();
    }

    static backgroundBitmap(): Bitmap | null {
        return this._backgroundBitmap;
    }

    static resume(): void {
        this._stopped = false;
        this.requestUpdate();
        if (!Utils.isMobileSafari()) {
            this._currentTime = this._getTimeInMsWithoutMobileSafari();
            this._accumulator = 0;
        }
    }
}
