import { clamp, format } from '@utils';
import { ProgressWatcher } from './ProgressWatcher';

// Forward refs – will be removed in phase-3
// TODO(phase-3): replace (window as any).SceneManager with imported SceneManager
// TODO(phase-3): replace (window as any).Utils with imported Utils
// TODO(phase-3): replace (window as any).ResourceHandler with imported ResourceHandler

/**
 * The static class that carries out graphics processing.
 * Constructor throws – use static methods only.
 */
export class Graphics {
    // -----------------------------------------------------------------------
    // Static constant-like properties
    // -----------------------------------------------------------------------

    /** Total frame count of the game screen. */
    static frameCount: number = 0;

    /** Alias of PIXI.blendModes.NORMAL */
    static readonly BLEND_NORMAL: number = 0;
    /** Alias of PIXI.blendModes.ADD */
    static readonly BLEND_ADD: number = 1;
    /** Alias of PIXI.blendModes.MULTIPLY */
    static readonly BLEND_MULTIPLY: number = 2;
    /** Alias of PIXI.blendModes.SCREEN */
    static readonly BLEND_SCREEN: number = 3;

    // -----------------------------------------------------------------------
    // Private static fields (initialised in initialize())
    // -----------------------------------------------------------------------

    static _cssFontLoading: boolean =
        !!(document.fonts && (document.fonts as any).ready && (document.fonts as any).ready.then);
    static _fontLoaded: FontFaceSet | null = null;
    static _videoVolume: number = 1;

    static _width: number = 0;
    static _height: number = 0;
    static _rendererType: string = 'auto';
    static _boxWidth: number = 0;
    static _boxHeight: number = 0;
    static _scale: number = 1;
    static _realScale: number = 1;

    static _errorShowed: boolean = false;
    static _errorPrinter: HTMLParagraphElement | null = null;
    static _canvas: HTMLCanvasElement | null = null;
    static _video: HTMLVideoElement | null = null;
    static _videoUnlocked: boolean = false;
    static _videoLoading: boolean = false;
    static _upperCanvas: HTMLCanvasElement | null = null;
    static _renderer: PIXI.SystemRenderer | null = null;
    static _fpsMeter: any = null;
    static _modeBox: HTMLDivElement | null = null;
    static _skipCount: number = 0;
    static _maxSkip: number = 3;
    static _rendered: boolean = false;
    static _loadingImage: HTMLImageElement | null = null;
    static _loadingCount: number = 0;
    static _fpsMeterToggled: boolean = false;
    static _stretchEnabled: boolean = false;
    static _canUseDifferenceBlend: boolean = false;
    static _canUseSaturationBlend: boolean = false;
    static _hiddenCanvas: HTMLCanvasElement | null = null;
    static _videoLoader: (() => void) | null = null;
    static _progressEnabled: boolean = false;
    static _progressElement: HTMLDivElement | null = null;
    static _barElement: HTMLDivElement | null = null;
    static _filledBarElement: HTMLDivElement | null = null;
    static _progressTimeout: ReturnType<typeof setTimeout> | null = null;
    static _errorMessage: string | null = null;
    static _showErrorDetail: boolean = false;

    // -----------------------------------------------------------------------
    // Constructor – not callable
    // -----------------------------------------------------------------------

    constructor() {
        throw new Error('This is a static class');
    }

    // -----------------------------------------------------------------------
    // Initialization
    // -----------------------------------------------------------------------

    /**
     * Initializes the graphics system.
     * @param width  The width of the game screen
     * @param height The height of the game screen
     * @param type   Renderer type: 'canvas', 'webgl', or 'auto'
     */
    static initialize(width: number, height: number, type: string): void {
        this._width = width || 800;
        this._height = height || 600;
        this._rendererType = type || 'auto';
        this._boxWidth = this._width;
        this._boxHeight = this._height;

        this._scale = 1;
        this._realScale = 1;

        this._errorShowed = false;
        this._errorPrinter = null;
        this._canvas = null;
        this._video = null;
        this._videoUnlocked = false;
        this._videoLoading = false;
        this._upperCanvas = null;
        this._renderer = null;
        this._fpsMeter = null;
        this._modeBox = null;
        this._skipCount = 0;
        this._maxSkip = 3;
        this._rendered = false;
        this._loadingImage = null;
        this._loadingCount = 0;
        this._fpsMeterToggled = false;
        this._stretchEnabled = this._defaultStretchMode();

        this._canUseDifferenceBlend = false;
        this._canUseSaturationBlend = false;
        this._hiddenCanvas = null;

        this._testCanvasBlendModes();
        this._modifyExistingElements();
        this._updateRealScale();
        this._createAllElements();
        this._disableTextSelection();
        this._disableContextMenu();
        this._setupEventHandlers();
        this._setupCssFontLoading();
        this._setupProgress();
    }

    /** @private */
    static _setupCssFontLoading(): void {
        if (Graphics._cssFontLoading) {
            (document.fonts as any).ready
                .then((fonts: FontFaceSet) => {
                    Graphics._fontLoaded = fonts;
                })
                .catch((error: Error) => {
                    (window as any).SceneManager.onError(error); // TODO(phase-3)
                });
        }
    }

    static canUseCssFontLoading(): boolean {
        return !!this._cssFontLoading;
    }

    // -----------------------------------------------------------------------
    // Width / height / boxWidth / boxHeight / scale (getters + setters)
    // -----------------------------------------------------------------------

    /** The width of the game screen. */
    static get width(): number {
        return this._width;
    }

    static set width(value: number) {
        if (this._width !== value) {
            this._width = value;
            this._updateAllElements();
        }
    }

    /** The height of the game screen. */
    static get height(): number {
        return this._height;
    }

    static set height(value: number) {
        if (this._height !== value) {
            this._height = value;
            this._updateAllElements();
        }
    }

    /** The width of the window display area. */
    static get boxWidth(): number {
        return this._boxWidth;
    }

    static set boxWidth(value: number) {
        this._boxWidth = value;
    }

    /** The height of the window display area. */
    static get boxHeight(): number {
        return this._boxHeight;
    }

    static set boxHeight(value: number) {
        this._boxHeight = value;
    }

    /** The zoom scale of the game screen. */
    static get scale(): number {
        return this._scale;
    }

    static set scale(value: number) {
        if (this._scale !== value) {
            this._scale = value;
            this._updateAllElements();
        }
    }

    // -----------------------------------------------------------------------
    // Per-frame methods
    // -----------------------------------------------------------------------

    /** Marks the beginning of each frame for FPSMeter. */
    static tickStart(): void {
        if (this._fpsMeter) {
            this._fpsMeter.tickStart();
        }
    }

    /** Marks the end of each frame for FPSMeter. */
    static tickEnd(): void {
        if (this._fpsMeter && this._rendered) {
            this._fpsMeter.tick();
        }
    }

    /**
     * Renders the stage to the game screen.
     */
    static render(stage?: PIXI.Container): void {
        if (this._skipCount <= 0) {
            const startTime = Date.now();
            if (stage) {
                this._renderer!.render(stage);
                const gl = (this._renderer as any).gl;
                if (gl && gl.flush) {
                    gl.flush();
                }
            }
            const endTime = Date.now();
            const elapsed = endTime - startTime;
            this._skipCount = Math.min(Math.floor(elapsed / 15), this._maxSkip);
            this._rendered = true;
        } else {
            this._skipCount--;
            this._rendered = false;
        }
        this.frameCount++;
    }

    // -----------------------------------------------------------------------
    // Renderer queries
    // -----------------------------------------------------------------------

    /** Checks whether the renderer type is WebGL. */
    static isWebGL(): boolean {
        return !!(this._renderer && (this._renderer as any).type === PIXI.RENDERER_TYPE.WEBGL);
    }

    /** Checks whether the current browser supports WebGL. */
    static hasWebGL(): boolean {
        try {
            const canvas = document.createElement('canvas');
            return !!(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
        } catch (e) {
            return false;
        }
    }

    /** Checks whether the canvas blend mode 'difference' is supported. */
    static canUseDifferenceBlend(): boolean {
        return this._canUseDifferenceBlend;
    }

    /** Checks whether the canvas blend mode 'saturation' is supported. */
    static canUseSaturationBlend(): boolean {
        return this._canUseSaturationBlend;
    }

    // -----------------------------------------------------------------------
    // Loading screen
    // -----------------------------------------------------------------------

    /** Sets the source of the "Now Loading" image. */
    static setLoadingImage(src: string): void {
        this._loadingImage = new Image();
        this._loadingImage.src = src;
    }

    /** Sets whether the progress bar is enabled. */
    static setProgressEnabled(enable: boolean): void {
        this._progressEnabled = enable;
    }

    /** Initialises the loading counter and shows the progress bar after a delay. */
    static startLoading(): void {
        this._loadingCount = 0;

        ProgressWatcher.truncateProgress();
        ProgressWatcher.setProgressListener(this._updateProgressCount.bind(this));
        this._progressTimeout = setTimeout(function () {
            Graphics._showProgress();
        }, 1500);
    }

    /** @private */
    static _setupProgress(): void {
        this._progressElement = document.createElement('div');
        this._progressElement.id = 'loading-progress';
        (this._progressElement as any).width = 600;
        (this._progressElement as any).height = 300;
        this._progressElement.style.visibility = 'hidden';

        this._barElement = document.createElement('div');
        this._barElement.id = 'loading-bar';
        this._barElement.style.width = '100%';
        this._barElement.style.height = '10%';
        this._barElement.style.background = 'linear-gradient(to top, gray, lightgray)';
        this._barElement.style.border = '5px solid white';
        this._barElement.style.borderRadius = '15px';
        this._barElement.style.marginTop = '40%';

        this._filledBarElement = document.createElement('div');
        this._filledBarElement.id = 'loading-filled-bar';
        this._filledBarElement.style.width = '0%';
        this._filledBarElement.style.height = '100%';
        this._filledBarElement.style.background = 'linear-gradient(to top, lime, honeydew)';
        this._filledBarElement.style.borderRadius = '10px';

        this._progressElement.appendChild(this._barElement);
        this._barElement.appendChild(this._filledBarElement);
        this._updateProgress();

        document.body.appendChild(this._progressElement);
    }

    /** @private */
    static _showProgress(): void {
        if (this._progressEnabled && this._progressElement) {
            (this._progressElement as any).value = 0;
            this._progressElement.style.visibility = 'visible';
            this._progressElement.style.zIndex = '98';
        }
    }

    /** @private */
    static _hideProgress(): void {
        if (this._progressElement) {
            this._progressElement.style.visibility = 'hidden';
        }
        if (this._progressTimeout !== null) {
            clearTimeout(this._progressTimeout);
        }
    }

    /** @private */
    static _updateProgressCount(countLoaded: number, countLoading: number): void {
        let progressValue: number;
        if (countLoading !== 0) {
            progressValue = (countLoaded / countLoading) * 100;
        } else {
            progressValue = 100;
        }
        if (this._filledBarElement) {
            this._filledBarElement.style.width = progressValue + '%';
        }
    }

    /** @private */
    static _updateProgress(): void {
        this._centerElement(this._progressElement!);
    }

    /** Increments the loading counter and paints the upper canvas. */
    static updateLoading(): void {
        this._loadingCount++;
        this._paintUpperCanvas();
        this._upperCanvas!.style.opacity = '1';
        this._updateProgress();
    }

    /** Erases the "Now Loading" image. */
    static endLoading(): void {
        this._clearUpperCanvas();
        this._upperCanvas!.style.opacity = '0';
        this._hideProgress();
    }

    // -----------------------------------------------------------------------
    // Error display
    // -----------------------------------------------------------------------

    /**
     * Displays a loading error on the screen.
     */
    static printLoadingError(url: string): void {
        const ResourceHandler = (window as any).ResourceHandler; // TODO(phase-3)
        if (this._errorPrinter && !this._errorShowed) {
            this._updateErrorPrinter();
            this._errorPrinter.innerHTML = this._makeErrorHtml(
                'Loading Error',
                'Failed to load: ' + url
            );
            this._errorPrinter.style.userSelect = 'text';
            (this._errorPrinter.style as any).webkitUserSelect = 'text';
            (this._errorPrinter.style as any).msUserSelect = 'text';
            (this._errorPrinter.style as any).mozUserSelect = 'text';
            this._errorPrinter.oncontextmenu = null; // enable context menu
            const button = document.createElement('button');
            button.innerHTML = 'Retry';
            button.style.fontSize = '24px';
            button.style.color = '#ffffff';
            button.style.backgroundColor = '#000000';
            button.addEventListener('touchstart', function (event) {
                event.stopPropagation();
            });
            button.addEventListener('click', function (_event) {
                ResourceHandler.retry();
            });
            this._errorPrinter.appendChild(button);
            this._loadingCount = -Infinity;
        }
    }

    /** Erases the loading error text. */
    static eraseLoadingError(): void {
        if (this._errorPrinter && !this._errorShowed) {
            this._errorPrinter.innerHTML = '';
            this._errorPrinter.style.userSelect = 'none';
            (this._errorPrinter.style as any).webkitUserSelect = 'none';
            (this._errorPrinter.style as any).msUserSelect = 'none';
            (this._errorPrinter.style as any).mozUserSelect = 'none';
            this._errorPrinter.oncontextmenu = function () {
                return false;
            };
            this.startLoading();
        }
    }

    /**
     * Displays the error text to the screen.
     */
    static printError(name: string, message: string): void {
        this._errorShowed = true;
        this._hideProgress();
        this.hideFps();
        if (this._errorPrinter) {
            this._updateErrorPrinter();
            this._errorPrinter.innerHTML = this._makeErrorHtml(name, message);
            this._errorPrinter.style.userSelect = 'text';
            (this._errorPrinter.style as any).webkitUserSelect = 'text';
            (this._errorPrinter.style as any).msUserSelect = 'text';
            (this._errorPrinter.style as any).mozUserSelect = 'text';
            this._errorPrinter.oncontextmenu = null; // enable context menu
            if (this._errorMessage) {
                this._makeErrorMessage();
            }
        }
        this._applyCanvasFilter();
        this._clearUpperCanvas();
    }

    /**
     * Shows the detail of an error.
     */
    static printErrorDetail(error: any): void {
        if (this._errorPrinter && this._showErrorDetail) {
            const eventInfo = this._formatEventInfo(error);
            const eventCommandInfo = this._formatEventCommandInfo(error);
            const info = eventCommandInfo ? eventInfo + ', ' + eventCommandInfo : eventInfo;
            const stack = this._formatStackTrace(error);
            this._makeErrorDetail(info, stack);
        }
    }

    /** Sets the error message shown below the main error. */
    static setErrorMessage(message: string): void {
        this._errorMessage = message;
    }

    /** Sets whether the detail of the error is shown. */
    static setShowErrorDetail(showErrorDetail: boolean): void {
        this._showErrorDetail = showErrorDetail;
    }

    // -----------------------------------------------------------------------
    // FPS meter
    // -----------------------------------------------------------------------

    /** Shows the FPSMeter element. */
    static showFps(): void {
        if (this._fpsMeter) {
            this._fpsMeter.show();
            this._modeBox!.style.opacity = '1';
        }
    }

    /** Hides the FPSMeter element. */
    static hideFps(): void {
        if (this._fpsMeter) {
            this._fpsMeter.hide();
            this._modeBox!.style.opacity = '0';
        }
    }

    // -----------------------------------------------------------------------
    // Font loading
    // -----------------------------------------------------------------------

    /**
     * Loads a font file.
     */
    static loadFont(name: string, url: string): void {
        const style = document.createElement('style');
        const head = document.getElementsByTagName('head');
        const rule = '@font-face { font-family: "' + name + '"; src: url("' + url + '"); }';
        (style as any).type = 'text/css';
        head.item(0)!.appendChild(style);
        (style as any).sheet.insertRule(rule, 0);
        this._createFontLoader(name);
    }

    /**
     * Checks whether the font file is loaded.
     */
    static isFontLoaded(name: string): boolean {
        if (Graphics._cssFontLoading) {
            if (Graphics._fontLoaded) {
                return (Graphics._fontLoaded as any).check('10px "' + name + '"');
            }
            return false;
        } else {
            if (!this._hiddenCanvas) {
                this._hiddenCanvas = document.createElement('canvas');
            }
            const context = this._hiddenCanvas.getContext('2d')!;
            const text = 'abcdefghijklmnopqrstuvwxyz';
            context.font = '40px ' + name + ', sans-serif';
            const width1 = context.measureText(text).width;
            context.font = '40px sans-serif';
            const width2 = context.measureText(text).width;
            return width1 !== width2;
        }
    }

    // -----------------------------------------------------------------------
    // Video
    // -----------------------------------------------------------------------

    /**
     * Starts playback of a video.
     */
    static playVideo(src: string): void {
        const ResourceHandler = (window as any).ResourceHandler; // TODO(phase-3)
        this._videoLoader = ResourceHandler.createLoader(
            null,
            this._playVideo.bind(this, src),
            this._onVideoError.bind(this)
        );
        this._playVideo(src);
    }

    /** @private */
    static _playVideo(src: string): void {
        this._video!.src = src;
        this._video!.onloadeddata = this._onVideoLoad.bind(this) as any;
        this._video!.onerror = this._videoLoader as any;
        this._video!.onended = this._onVideoEnd.bind(this) as any;
        this._video!.load();
        this._videoLoading = true;
    }

    /** Checks whether the video is playing. */
    static isVideoPlaying(): boolean {
        return this._videoLoading || this._isVideoVisible();
    }

    /**
     * Checks whether the browser can play the specified video type.
     */
    static canPlayVideoType(type: string): CanPlayTypeResult | null {
        return this._video ? this._video.canPlayType(type) : null;
    }

    /**
     * Sets the volume of the video element.
     */
    static setVideoVolume(value: number): void {
        this._videoVolume = value;
        if (this._video) {
            this._video.volume = this._videoVolume;
        }
    }

    // -----------------------------------------------------------------------
    // Coordinate helpers
    // -----------------------------------------------------------------------

    /**
     * Converts a page x coordinate to the canvas coordinate space.
     */
    static pageToCanvasX(x: number): number {
        if (this._canvas) {
            const left = this._canvas.offsetLeft;
            return Math.round((x - left) / this._realScale);
        } else {
            return 0;
        }
    }

    /**
     * Converts a page y coordinate to the canvas coordinate space.
     */
    static pageToCanvasY(y: number): number {
        if (this._canvas) {
            const top = this._canvas.offsetTop;
            return Math.round((y - top) / this._realScale);
        } else {
            return 0;
        }
    }

    /**
     * Checks whether the specified point is inside the game canvas area.
     */
    static isInsideCanvas(x: number, y: number): boolean {
        return x >= 0 && x < this._width && y >= 0 && y < this._height;
    }

    /** Calls the PIXI garbage collector (WebGL only). */
    static callGC(): void {
        if (Graphics.isWebGL()) {
            (Graphics._renderer as any).textureGC.run();
        }
    }

    // -----------------------------------------------------------------------
    // Private element creation / update
    // -----------------------------------------------------------------------

    /** @private */
    static _createAllElements(): void {
        this._createErrorPrinter();
        this._createCanvas();
        this._createVideo();
        this._createUpperCanvas();
        this._createRenderer();
        this._createFPSMeter();
        this._createModeBox();
        this._createGameFontLoader();
    }

    /** @private */
    static _updateAllElements(): void {
        this._updateRealScale();
        this._updateErrorPrinter();
        this._updateCanvas();
        this._updateVideo();
        this._updateUpperCanvas();
        this._updateRenderer();
        this._paintUpperCanvas();
        this._updateProgress();
    }

    /** @private */
    static _updateRealScale(): void {
        if (this._stretchEnabled) {
            let h = window.innerWidth / this._width;
            let v = window.innerHeight / this._height;
            if (h >= 1 && h - 0.01 <= 1) h = 1;
            if (v >= 1 && v - 0.01 <= 1) v = 1;
            this._realScale = Math.min(h, v);
        } else {
            this._realScale = this._scale;
        }
    }

    /** @private */
    static _makeErrorHtml(name: string, message: string): string {
        return (
            '<font color="yellow"><b>' +
            name +
            '</b></font><br>' +
            '<font color="white">' +
            decodeURIComponent(message) +
            '</font><br>'
        );
    }

    /** @private */
    static _defaultStretchMode(): boolean {
        const Utils = (window as any).Utils; // TODO(phase-3)
        return Utils.isNwjs() || Utils.isMobileDevice();
    }

    /** @private */
    static _testCanvasBlendModes(): void {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const context = canvas.getContext('2d')!;
        context.globalCompositeOperation = 'source-over';
        context.fillStyle = 'white';
        context.fillRect(0, 0, 1, 1);
        context.globalCompositeOperation = 'difference';
        context.fillStyle = 'white';
        context.fillRect(0, 0, 1, 1);
        const imageData1 = context.getImageData(0, 0, 1, 1);
        context.globalCompositeOperation = 'source-over';
        context.fillStyle = 'black';
        context.fillRect(0, 0, 1, 1);
        context.globalCompositeOperation = 'saturation';
        context.fillStyle = 'white';
        context.fillRect(0, 0, 1, 1);
        const imageData2 = context.getImageData(0, 0, 1, 1);
        this._canUseDifferenceBlend = imageData1.data[0] === 0;
        this._canUseSaturationBlend = imageData2.data[0] === 0;
    }

    /** @private */
    static _modifyExistingElements(): void {
        const elements = document.getElementsByTagName('*');
        for (let i = 0; i < elements.length; i++) {
            if ((elements[i] as HTMLElement).style.zIndex > '0') {
                (elements[i] as HTMLElement).style.zIndex = '0';
            }
        }
    }

    /** @private */
    static _createErrorPrinter(): void {
        this._errorPrinter = document.createElement('p');
        this._errorPrinter.id = 'ErrorPrinter';
        this._updateErrorPrinter();
        document.body.appendChild(this._errorPrinter);
    }

    /** @private */
    static _updateErrorPrinter(): void {
        if (!this._errorPrinter) return;
        (this._errorPrinter as any).width = this._width * 0.9;
        if (this._errorShowed && this._showErrorDetail) {
            (this._errorPrinter as any).height = this._height * 0.9;
        } else if (this._errorShowed && this._errorMessage) {
            (this._errorPrinter as any).height = 100;
        } else {
            (this._errorPrinter as any).height = 40;
        }
        this._errorPrinter.style.textAlign = 'center';
        this._errorPrinter.style.textShadow = '1px 1px 3px #000';
        this._errorPrinter.style.fontSize = '20px';
        this._errorPrinter.style.zIndex = '99';
        this._centerElement(this._errorPrinter);
    }

    /** @private */
    static _makeErrorMessage(): void {
        const mainMessage = document.createElement('div');
        const style = mainMessage.style;
        style.color = 'white';
        style.textAlign = 'left';
        style.fontSize = '18px';
        mainMessage.innerHTML = '<hr>' + this._errorMessage;
        this._errorPrinter!.appendChild(mainMessage);
    }

    /** @private */
    static _makeErrorDetail(info: string, stack: string): void {
        const detail = document.createElement('div');
        const style = detail.style;
        style.color = 'white';
        style.textAlign = 'left';
        style.fontSize = '18px';
        detail.innerHTML = '<br><hr>' + info + '<br><br>' + stack;
        this._errorPrinter!.appendChild(detail);
    }

    /** @private */
    static _formatEventInfo(error: any): string {
        switch (String(error.eventType)) {
            case 'map_event':
                return format(
                    'MapID: %1, MapEventID: %2, page: %3, line: %4',
                    error.mapId,
                    error.mapEventId,
                    error.page,
                    error.line
                );
            case 'common_event':
                return format('CommonEventID: %1, line: %2', error.commonEventId, error.line);
            case 'battle_event':
                return format(
                    'TroopID: %1, page: %2, line: %3',
                    error.troopId,
                    error.page,
                    error.line
                );
            case 'test_event':
                return format('TestEvent, line: %1', error.line);
            default:
                return 'No information';
        }
    }

    /** @private */
    static _formatEventCommandInfo(error: any): string {
        switch (String(error.eventCommand)) {
            case 'plugin_command':
                return '◆Plugin Command: ' + error.content;
            case 'script':
                return '◆Script: ' + error.content;
            case 'control_variables':
                return '◆Control Variables: Script: ' + error.content;
            case 'conditional_branch_script':
                return '◆If: Script: ' + error.content;
            case 'set_route_script':
                return '◆Set Movement Route: ◇Script: ' + error.content;
            case 'auto_route_script':
                return 'Autonomous Movement Custom Route: ◇Script: ' + error.content;
            case 'other':
            default:
                return '';
        }
    }

    /** @private */
    static _formatStackTrace(error: any): string {
        return decodeURIComponent(
            (error.stack || '')
                .replace(/file:.*js\//g, '')
                .replace(/http:.*js\//g, '')
                .replace(/https:.*js\//g, '')
                .replace(/chrome-extension:.*js\//g, '')
                .replace(/\n/g, '<br>')
        );
    }

    /** @private */
    static _createCanvas(): void {
        this._canvas = document.createElement('canvas');
        this._canvas.id = 'GameCanvas';
        this._updateCanvas();
        document.body.appendChild(this._canvas);
    }

    /** @private */
    static _updateCanvas(): void {
        this._canvas!.width = this._width;
        this._canvas!.height = this._height;
        this._canvas!.style.zIndex = '1';
        this._centerElement(this._canvas!);
    }

    /** @private */
    static _createVideo(): void {
        this._video = document.createElement('video');
        this._video.id = 'GameVideo';
        this._video.style.opacity = '0';
        this._video.setAttribute('playsinline', '');
        this._video.volume = this._videoVolume;
        this._updateVideo();
        (window as any).makeVideoPlayableInline(this._video);
        document.body.appendChild(this._video);
    }

    /** @private */
    static _updateVideo(): void {
        (this._video as any).width = this._width;
        (this._video as any).height = this._height;
        this._video!.style.zIndex = '2';
        this._centerElement(this._video!);
    }

    /** @private */
    static _createUpperCanvas(): void {
        this._upperCanvas = document.createElement('canvas');
        this._upperCanvas.id = 'UpperCanvas';
        this._updateUpperCanvas();
        document.body.appendChild(this._upperCanvas);
    }

    /** @private */
    static _updateUpperCanvas(): void {
        this._upperCanvas!.width = this._width;
        this._upperCanvas!.height = this._height;
        this._upperCanvas!.style.zIndex = '3';
        this._centerElement(this._upperCanvas!);
    }

    /** @private */
    static _clearUpperCanvas(): void {
        const context = this._upperCanvas!.getContext('2d')!;
        context.clearRect(0, 0, this._width, this._height);
    }

    /** @private */
    static _paintUpperCanvas(): void {
        this._clearUpperCanvas();
        if (this._loadingImage && this._loadingCount >= 20) {
            const context = this._upperCanvas!.getContext('2d')!;
            const dx = (this._width - this._loadingImage.width) / 2;
            const dy = (this._height - this._loadingImage.height) / 2;
            const alpha = clamp((this._loadingCount - 20) / 30, 0, 1);
            context.save();
            context.globalAlpha = alpha;
            context.drawImage(this._loadingImage, dx, dy);
            context.restore();
        }
    }

    /** @private */
    static _createRenderer(): void {
        (PIXI as any).dontSayHello = true;
        const width = this._width;
        const height = this._height;
        const options = { view: this._canvas! };
        try {
            switch (this._rendererType) {
                case 'canvas':
                    this._renderer = new PIXI.CanvasRenderer(width, height, options);
                    break;
                case 'webgl':
                    this._renderer = new (PIXI as any).WebGLRenderer(width, height, options);
                    break;
                default:
                    this._renderer = PIXI.autoDetectRenderer(width, height, options);
                    break;
            }
            if (this._renderer && (this._renderer as any).textureGC) {
                (this._renderer as any).textureGC.maxIdle = 1;
            }
        } catch (e) {
            this._renderer = null;
        }
    }

    /** @private */
    static _updateRenderer(): void {
        if (this._renderer) {
            this._renderer.resize(this._width, this._height);
        }
    }

    /** @private */
    static _createFPSMeter(): void {
        const options = { graph: 1, decimals: 0, theme: 'transparent', toggleOn: null };
        this._fpsMeter = new (window as any).FPSMeter(options);
        this._fpsMeter.hide();
    }

    /** @private */
    static _createModeBox(): void {
        const box = document.createElement('div');
        box.id = 'modeTextBack';
        box.style.position = 'absolute';
        box.style.left = '5px';
        box.style.top = '5px';
        box.style.width = '119px';
        box.style.height = '58px';
        box.style.background = 'rgba(0,0,0,0.2)';
        box.style.zIndex = '9';
        box.style.opacity = '0';

        const text = document.createElement('div');
        text.id = 'modeText';
        text.style.position = 'absolute';
        text.style.left = '0px';
        text.style.top = '41px';
        text.style.width = '119px';
        text.style.fontSize = '12px';
        text.style.fontFamily = 'monospace';
        text.style.color = 'white';
        text.style.textAlign = 'center';
        text.style.textShadow = '1px 1px 0 rgba(0,0,0,0.5)';
        text.innerHTML = this.isWebGL() ? 'WebGL mode' : 'Canvas mode';

        document.body.appendChild(box);
        box.appendChild(text);

        this._modeBox = box;
    }

    /** @private */
    static _createGameFontLoader(): void {
        this._createFontLoader('GameFont');
    }

    /** @private */
    static _createFontLoader(name: string): void {
        const div = document.createElement('div');
        const text = document.createTextNode('.');
        div.style.fontFamily = name;
        div.style.fontSize = '0px';
        div.style.color = 'transparent';
        div.style.position = 'absolute';
        div.style.margin = 'auto';
        div.style.top = '0px';
        div.style.left = '0px';
        div.style.width = '1px';
        div.style.height = '1px';
        div.appendChild(text);
        document.body.appendChild(div);
    }

    /** @private */
    static _centerElement(element: HTMLElement & { width?: number; height?: number }): void {
        const width = (element.width || 0) * this._realScale;
        const height = (element.height || 0) * this._realScale;
        element.style.position = 'absolute';
        element.style.margin = 'auto';
        element.style.top = '0';
        element.style.left = '0';
        element.style.right = '0';
        element.style.bottom = '0';
        element.style.width = width + 'px';
        element.style.height = height + 'px';
    }

    /** @private */
    static _disableTextSelection(): void {
        const body = document.body;
        body.style.userSelect = 'none';
        (body.style as any).webkitUserSelect = 'none';
        (body.style as any).msUserSelect = 'none';
        (body.style as any).mozUserSelect = 'none';
    }

    /** @private */
    static _disableContextMenu(): void {
        const elements = document.body.getElementsByTagName('*');
        const oncontextmenu = function () {
            return false;
        };
        for (let i = 0; i < elements.length; i++) {
            (elements[i] as HTMLElement).oncontextmenu = oncontextmenu;
        }
    }

    /** @private */
    static _applyCanvasFilter(): void {
        if (this._canvas) {
            this._canvas.style.opacity = '0.5';
            (this._canvas.style as any).filter = 'blur(8px)';
            (this._canvas.style as any).webkitFilter = 'blur(8px)';
        }
    }

    // -----------------------------------------------------------------------
    // Video event handlers
    // -----------------------------------------------------------------------

    /** @private */
    static _onVideoLoad(): void {
        this._video!.play();
        this._updateVisibility(true);
        this._videoLoading = false;
    }

    /** @private */
    static _onVideoError(): void {
        this._updateVisibility(false);
        this._videoLoading = false;
    }

    /** @private */
    static _onVideoEnd(): void {
        this._updateVisibility(false);
    }

    /** @private */
    static _updateVisibility(videoVisible: boolean): void {
        this._video!.style.opacity = videoVisible ? '1' : '0';
        this._canvas!.style.opacity = videoVisible ? '0' : '1';
    }

    /** @private */
    static _isVideoVisible(): boolean {
        return parseFloat(this._video!.style.opacity) > 0;
    }

    // -----------------------------------------------------------------------
    // Event handlers
    // -----------------------------------------------------------------------

    /** @private */
    static _setupEventHandlers(): void {
        window.addEventListener('resize', this._onWindowResize.bind(this));
        document.addEventListener('keydown', this._onKeyDown.bind(this));
        document.addEventListener('keydown', this._onTouchEnd.bind(this));
        document.addEventListener('mousedown', this._onTouchEnd.bind(this));
        document.addEventListener('touchend', this._onTouchEnd.bind(this));
    }

    /** @private */
    static _onWindowResize(): void {
        this._updateAllElements();
    }

    /** @private */
    static _onKeyDown(event: KeyboardEvent): void {
        if (!event.ctrlKey && !event.altKey) {
            switch (event.keyCode) {
                case 113: // F2
                    event.preventDefault();
                    this._switchFPSMeter();
                    break;
                case 114: // F3
                    event.preventDefault();
                    this._switchStretchMode();
                    break;
                case 115: // F4
                    event.preventDefault();
                    this._switchFullScreen();
                    break;
            }
        }
    }

    /** @private */
    static _onTouchEnd(_event: Event): void {
        if (!this._videoUnlocked) {
            this._video!.play();
            this._videoUnlocked = true;
        }
        if (this._isVideoVisible() && this._video!.paused) {
            this._video!.play();
        }
    }

    /** @private */
    static _switchFPSMeter(): void {
        if (this._fpsMeter.isPaused) {
            this.showFps();
            this._fpsMeter.showFps();
            this._fpsMeterToggled = false;
        } else if (!this._fpsMeterToggled) {
            this._fpsMeter.showDuration();
            this._fpsMeterToggled = true;
        } else {
            this.hideFps();
        }
    }

    /** @private */
    static _switchStretchMode(): void {
        this._stretchEnabled = !this._stretchEnabled;
        this._updateAllElements();
    }

    /** @private */
    static _switchFullScreen(): void {
        if (this._isFullScreen()) {
            this._cancelFullScreen();
        } else {
            this._requestFullScreen();
        }
    }

    /** @private */
    static _isFullScreen(): boolean {
        return !!(
            (document as any).fullscreenElement ||
            (document as any).mozFullScreen ||
            (document as any).webkitFullscreenElement ||
            (document as any).msFullscreenElement
        );
    }

    /** @private */
    static _requestFullScreen(): void {
        const element = document.body;
        if (element.requestFullscreen) {
            element.requestFullscreen();
        } else if ((element as any).mozRequestFullScreen) {
            (element as any).mozRequestFullScreen();
        } else if ((element as any).webkitRequestFullScreen) {
            (element as any).webkitRequestFullScreen((Element as any).ALLOW_KEYBOARD_INPUT);
        } else if ((element as any).msRequestFullscreen) {
            (element as any).msRequestFullscreen();
        }
    }

    /** @private */
    static _cancelFullScreen(): void {
        if (document.exitFullscreen) {
            document.exitFullscreen();
        } else if ((document as any).mozCancelFullScreen) {
            (document as any).mozCancelFullScreen();
        } else if ((document as any).webkitCancelFullScreen) {
            (document as any).webkitCancelFullScreen();
        } else if ((document as any).msExitFullscreen) {
            (document as any).msExitFullscreen();
        }
    }
}
