import { padZero } from '@utils';
import { Rectangle } from './Rectangle';
import { ResourceHandler } from './ResourceHandler';
import { Decrypter } from './Decrypter';

// Forward ref to Graphics (phase-3 will replace with direct import)
// TODO(phase-3): replace (window as any).Graphics with imported Graphics

/**
 * Bitmap loading states:
 *  none           – empty bitmap
 *  pending        – URL requested but pending until startRequest called
 *  purged         – URL request completed and purged
 *  requesting     – actively requesting the URI
 *  requestCompleted – request completed
 *  decrypting     – requesting/decrypting encrypted data
 *  decryptCompleted – decrypt completed
 *  loaded         – ready; isReady() === true
 *  error          – an error occurred
 */
type BitmapLoadingState =
    | 'none'
    | 'pending'
    | 'purged'
    | 'requesting'
    | 'requestCompleted'
    | 'decrypting'
    | 'decryptCompleted'
    | 'loaded'
    | 'error';

export class Bitmap {
    // -----------------------------------------------------------------------
    // Static members
    // -----------------------------------------------------------------------
    static _reuseImages: HTMLImageElement[] = [];

    static minFontSize: number = 21;
    static drawSmallTextBitmap: Bitmap = new Bitmap(1632, Bitmap.minFontSize);

    // -----------------------------------------------------------------------
    // Static factory methods
    // -----------------------------------------------------------------------

    /**
     * Loads an image file and returns a new Bitmap object.
     */
    static load(url: string): Bitmap {
        const bitmap = Object.create(Bitmap.prototype) as Bitmap;
        bitmap._defer = true;
        bitmap.initialize();
        bitmap._decodeAfterRequest = true;
        bitmap._requestImage(url);
        return bitmap;
    }

    /**
     * Takes a snapshot of the game screen and returns a new Bitmap object.
     */
    static snap(stage: PIXI.Container): Bitmap {
        const Graphics = (window as any).Graphics; // TODO(phase-3)
        const width: number = Graphics.width;
        const height: number = Graphics.height;
        const bitmap = new Bitmap(width, height);
        const context = bitmap._context;
        const renderTexture = PIXI.RenderTexture.create(width, height);
        if (stage) {
            Graphics._renderer.render(stage, renderTexture);
            stage.worldTransform.identity();
            let canvas: HTMLCanvasElement | null = null;
            if (Graphics.isWebGL()) {
                canvas = Graphics._renderer.extract.canvas(renderTexture);
            } else {
                canvas = (renderTexture.baseTexture as any)._canvasRenderTarget.canvas;
            }
            context.drawImage(canvas!, 0, 0);
        }
        renderTexture.destroy({ destroyBase: true } as any);
        bitmap._setDirty();
        return bitmap;
    }

    /**
     * Creates a Bitmap in 'pending' state (URL is stored but not yet fetched).
     */
    static request(url: string): Bitmap {
        const bitmap = Object.create(Bitmap.prototype) as Bitmap;
        bitmap._defer = true;
        bitmap.initialize();
        bitmap._url = url;
        bitmap._loadingState = 'pending';
        return bitmap;
    }

    // -----------------------------------------------------------------------
    // Instance fields
    // -----------------------------------------------------------------------

    // Backing fields for lazy-created canvas/context/baseTexture
    /** @private */ __canvas: HTMLCanvasElement | null = null;
    /** @private */ __context: CanvasRenderingContext2D | null = null;
    /** @private */ __baseTexture: PIXI.BaseTexture | null = null;

    // Deferred creation flag (set by static factory methods before initialize)
    /** @private */ _defer: boolean = false;

    _image: HTMLImageElement | null = null;
    _url: string = '';
    _paintOpacity: number = 255;
    _smooth: boolean = false;
    _loadListeners: Array<(bitmap: Bitmap) => void> = [];
    _loadingState: BitmapLoadingState = 'none';
    _decodeAfterRequest: boolean = false;
    _dirty: boolean = false;

    /** @private */ _loader: (() => void) | null = null;
    /** @private */ _loadListener: (() => void) | null = null;
    /** @private */ _errorListener: (() => void) | null = null;

    /** Cache entry; in all cases _url === cacheEntry.key */
    cacheEntry: any = null;

    fontFace: string = 'GameFont';
    fontSize: number = 28;
    fontItalic: boolean = false;
    textColor: string = '#ffffff';
    outlineColor: string = 'rgba(0, 0, 0, 0.5)';
    outlineWidth: number = 4;

    // -----------------------------------------------------------------------
    // Constructor
    // -----------------------------------------------------------------------

    constructor(width?: number, height?: number) {
        this.initialize(width, height);
    }

    // -----------------------------------------------------------------------
    // Initialization
    // -----------------------------------------------------------------------

    initialize(width?: number, height?: number): void {
        if (!this._defer) {
            this._createCanvas(width, height);
        }

        this._image = null;
        this._url = '';
        this._paintOpacity = 255;
        this._smooth = false;
        this._loadListeners = [];
        this._loadingState = 'none';
        this._decodeAfterRequest = false;

        this.cacheEntry = null;

        this.fontFace = 'GameFont';
        this.fontSize = 28;
        this.fontItalic = false;
        this.textColor = '#ffffff';
        this.outlineColor = 'rgba(0, 0, 0, 0.5)';
        this.outlineWidth = 4;
    }

    // -----------------------------------------------------------------------
    // Private canvas/texture helpers
    // -----------------------------------------------------------------------

    /** @private */
    _createCanvas(width?: number, height?: number): void {
        this.__canvas = this.__canvas || document.createElement('canvas');
        this.__context = this.__canvas.getContext('2d')!;

        this.__canvas.width = Math.max(width || 0, 1);
        this.__canvas.height = Math.max(height || 0, 1);

        if (this._image) {
            const w = Math.max(this._image.width || 0, 1);
            const h = Math.max(this._image.height || 0, 1);
            this.__canvas.width = w;
            this.__canvas.height = h;
            this._createBaseTexture(this._canvas);
            this.__context.drawImage(this._image, 0, 0);
        }

        this._setDirty();
    }

    /** @private */
    _createBaseTexture(source: HTMLCanvasElement | HTMLImageElement): void {
        this.__baseTexture = new PIXI.BaseTexture(source);
        this.__baseTexture.mipmap = false;
        this.__baseTexture.width = (source as HTMLCanvasElement).width;
        this.__baseTexture.height = (source as HTMLCanvasElement).height;

        if (this._smooth) {
            this._baseTexture.scaleMode = PIXI.SCALE_MODES.LINEAR;
        } else {
            this._baseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
        }
    }

    /** @private */
    _clearImgInstance(): void {
        this._image!.src = '';
        this._image!.onload = null;
        this._image!.onerror = null;
        this._errorListener = null;
        this._loadListener = null;

        Bitmap._reuseImages.push(this._image!);
        this._image = null;
    }

    /** @private */
    _renewCanvas(): void {
        const newImage = this._image;
        if (
            newImage &&
            this.__canvas &&
            (this.__canvas.width < newImage.width || this.__canvas.height < newImage.height)
        ) {
            this._createCanvas();
        }
    }

    // -----------------------------------------------------------------------
    // Lazy property accessors (_canvas, _context, _baseTexture)
    // -----------------------------------------------------------------------

    get _canvas(): HTMLCanvasElement {
        if (!this.__canvas) this._createCanvas();
        return this.__canvas!;
    }

    get _context(): CanvasRenderingContext2D {
        if (!this.__context) this._createCanvas();
        return this.__context!;
    }

    get _baseTexture(): PIXI.BaseTexture {
        if (!this.__baseTexture) this._createBaseTexture(this._image || this.__canvas!);
        return this.__baseTexture!;
    }

    // -----------------------------------------------------------------------
    // Public property getters / setters
    // -----------------------------------------------------------------------

    /** [read-only] The url of the image file. */
    get url(): string {
        return this._url;
    }

    /** [read-only] The base texture that holds the image. */
    get baseTexture(): PIXI.BaseTexture {
        return this._baseTexture;
    }

    /** [read-only] The bitmap canvas. */
    get canvas(): HTMLCanvasElement {
        return this._canvas;
    }

    /** [read-only] The 2d context of the bitmap canvas. */
    get context(): CanvasRenderingContext2D {
        return this._context;
    }

    /** [read-only] The width of the bitmap. */
    get width(): number {
        if (this.isReady()) {
            return this._image ? this._image.width : this._canvas.width;
        }
        return 0;
    }

    /** [read-only] The height of the bitmap. */
    get height(): number {
        if (this.isReady()) {
            return this._image ? this._image.height : this._canvas.height;
        }
        return 0;
    }

    /** [read-only] The rectangle of the bitmap. */
    get rect(): Rectangle {
        return new Rectangle(0, 0, this.width, this.height);
    }

    /** Whether smooth scaling is applied. */
    get smooth(): boolean {
        return this._smooth;
    }

    set smooth(value: boolean) {
        if (this._smooth !== value) {
            this._smooth = value;
            if (this.__baseTexture) {
                if (this._smooth) {
                    this._baseTexture.scaleMode = PIXI.SCALE_MODES.LINEAR;
                } else {
                    this._baseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
                }
            }
        }
    }

    /** The opacity of the drawing object in the range (0, 255). */
    get paintOpacity(): number {
        return this._paintOpacity;
    }

    set paintOpacity(value: number) {
        if (this._paintOpacity !== value) {
            this._paintOpacity = value;
            this._context.globalAlpha = this._paintOpacity / 255;
        }
    }

    // -----------------------------------------------------------------------
    // Public loading-state queries
    // -----------------------------------------------------------------------

    isReady(): boolean {
        return this._loadingState === 'loaded' || this._loadingState === 'none';
    }

    isError(): boolean {
        return this._loadingState === 'error';
    }

    isRequestOnly(): boolean {
        return !(this._decodeAfterRequest || this.isReady());
    }

    isRequestReady(): boolean {
        return (
            this._loadingState !== 'pending' &&
            this._loadingState !== 'requesting' &&
            this._loadingState !== 'decrypting'
        );
    }

    /** Touch the resource (updates cache entry access time). */
    touch(): void {
        if (this.cacheEntry) {
            this.cacheEntry.touch();
        }
    }

    // -----------------------------------------------------------------------
    // Canvas operations
    // -----------------------------------------------------------------------

    /**
     * Resizes the bitmap.
     */
    resize(width: number, height: number): void {
        width = Math.max(width || 0, 1);
        height = Math.max(height || 0, 1);
        this._canvas.width = width;
        this._canvas.height = height;
        this._baseTexture.width = width;
        this._baseTexture.height = height;
    }

    /**
     * Performs a block transfer (source canvas).
     */
    blt(
        source: Bitmap,
        sx: number,
        sy: number,
        sw: number,
        sh: number,
        dx: number,
        dy: number,
        dw?: number,
        dh?: number
    ): void {
        dw = dw || sw;
        dh = dh || sh;
        if (
            sx >= 0 &&
            sy >= 0 &&
            sw > 0 &&
            sh > 0 &&
            dw > 0 &&
            dh > 0 &&
            sx + sw <= source.width &&
            sy + sh <= source.height
        ) {
            this._context.globalCompositeOperation = 'source-over';
            this._context.drawImage(source._canvas, sx, sy, sw, sh, dx, dy, dw, dh);
            this._setDirty();
        }
    }

    /**
     * Performs a block transfer using the source _image (no hue applied).
     */
    bltImage(
        source: Bitmap,
        sx: number,
        sy: number,
        sw: number,
        sh: number,
        dx: number,
        dy: number,
        dw?: number,
        dh?: number
    ): void {
        dw = dw || sw;
        dh = dh || sh;
        if (
            sx >= 0 &&
            sy >= 0 &&
            sw > 0 &&
            sh > 0 &&
            dw > 0 &&
            dh > 0 &&
            sx + sw <= source.width &&
            sy + sh <= source.height
        ) {
            this._context.globalCompositeOperation = 'source-over';
            this._context.drawImage(source._image!, sx, sy, sw, sh, dx, dy, dw, dh);
            this._setDirty();
        }
    }

    /**
     * Returns pixel color at the specified point (hex format).
     */
    getPixel(x: number, y: number): string {
        const data = this._context.getImageData(x, y, 1, 1).data;
        let result = '#';
        for (let i = 0; i < 3; i++) {
            result += padZero(data[i].toString(16), 2);
        }
        return result;
    }

    /**
     * Returns the alpha value of the pixel at the specified point.
     */
    getAlphaPixel(x: number, y: number): number {
        const data = this._context.getImageData(x, y, 1, 1).data;
        return data[3];
    }

    /**
     * Clears the specified rectangle.
     */
    clearRect(x: number, y: number, width: number, height: number): void {
        this._context.clearRect(x, y, width, height);
        this._setDirty();
    }

    /**
     * Clears the entire bitmap.
     */
    clear(): void {
        this.clearRect(0, 0, this.width, this.height);
    }

    /**
     * Fills the specified rectangle.
     */
    fillRect(x: number, y: number, width: number, height: number, color: string): void {
        const context = this._context;
        context.save();
        context.fillStyle = color;
        context.fillRect(x, y, width, height);
        context.restore();
        this._setDirty();
    }

    /**
     * Fills the entire bitmap.
     */
    fillAll(color: string): void {
        this.fillRect(0, 0, this.width, this.height, color);
    }

    /**
     * Draws a gradient-filled rectangle.
     */
    gradientFillRect(
        x: number,
        y: number,
        width: number,
        height: number,
        color1: string,
        color2: string,
        vertical?: boolean
    ): void {
        const context = this._context;
        let grad: CanvasGradient;
        if (vertical) {
            grad = context.createLinearGradient(x, y, x, y + height);
        } else {
            grad = context.createLinearGradient(x, y, x + width, y);
        }
        grad.addColorStop(0, color1);
        grad.addColorStop(1, color2);
        context.save();
        context.fillStyle = grad;
        context.fillRect(x, y, width, height);
        context.restore();
        this._setDirty();
    }

    /**
     * Draws a filled circle.
     */
    drawCircle(x: number, y: number, radius: number, color: string): void {
        const context = this._context;
        context.save();
        context.fillStyle = color;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2, false);
        context.fill();
        context.restore();
        this._setDirty();
    }

    /**
     * Draws outlined text to the bitmap.
     */
    drawText(
        text: string,
        x: number,
        y: number,
        maxWidth: number,
        lineHeight: number,
        align: CanvasTextAlign
    ): void {
        // Note: Firefox has a bug with textBaseline: Bug 737852
        //       So we use 'alphabetic' here.
        if (text !== undefined) {
            if (this.fontSize < Bitmap.minFontSize) {
                this.drawSmallText(text, x, y, maxWidth, lineHeight, align);
                return;
            }
            let tx = x;
            const ty = y + lineHeight - Math.round((lineHeight - this.fontSize * 0.7) / 2);
            const context = this._context;
            const alpha = context.globalAlpha;
            maxWidth = maxWidth || 0xffffffff;
            if (align === 'center') {
                tx += maxWidth / 2;
            }
            if (align === 'right') {
                tx += maxWidth;
            }
            context.save();
            context.font = this._makeFontNameText();
            context.textAlign = align;
            context.textBaseline = 'alphabetic';
            context.globalAlpha = 1;
            this._drawTextOutline(text, tx, ty, maxWidth);
            context.globalAlpha = alpha;
            this._drawTextBody(text, tx, ty, maxWidth);
            context.restore();
            this._setDirty();
        }
    }

    /**
     * Draws small text by rendering at minFontSize and scaling down.
     * Modern browsers are poor at drawing very small text directly.
     */
    drawSmallText(
        text: string,
        x: number,
        y: number,
        maxWidth: number,
        lineHeight: number,
        align: CanvasTextAlign
    ): void {
        const minFontSize = Bitmap.minFontSize;
        const bitmap = Bitmap.drawSmallTextBitmap;
        bitmap.fontFace = this.fontFace;
        bitmap.fontSize = minFontSize;
        bitmap.fontItalic = this.fontItalic;
        bitmap.textColor = this.textColor;
        bitmap.outlineColor = this.outlineColor;
        bitmap.outlineWidth = (this.outlineWidth * minFontSize) / this.fontSize;
        maxWidth = maxWidth || 816;
        const height = this.fontSize * 1.5;
        const scaledMaxWidth = (maxWidth * minFontSize) / this.fontSize;
        const scaledMaxWidthWithOutline = scaledMaxWidth + bitmap.outlineWidth * 2;
        const scaledHeight = (height * minFontSize) / this.fontSize;
        const scaledHeightWithOutline = scaledHeight + bitmap.outlineWidth * 2;

        let bitmapWidth = bitmap.width;
        let bitmapHeight = bitmap.height;
        while (scaledMaxWidthWithOutline > bitmapWidth) bitmapWidth *= 2;
        while (scaledHeightWithOutline > bitmapHeight) bitmapHeight *= 2;
        if (bitmap.width !== bitmapWidth || bitmap.height !== bitmapHeight) {
            bitmap.resize(bitmapWidth, bitmapHeight);
        }

        bitmap.drawText(
            text,
            bitmap.outlineWidth,
            bitmap.outlineWidth,
            scaledMaxWidth,
            minFontSize,
            align
        );
        this.blt(
            bitmap,
            0,
            0,
            scaledMaxWidthWithOutline,
            scaledHeightWithOutline,
            x - this.outlineWidth,
            y - this.outlineWidth + (lineHeight - this.fontSize) / 2,
            maxWidth + this.outlineWidth * 2,
            height + this.outlineWidth * 2
        );
        bitmap.clear();
    }

    /**
     * Returns the width of the specified text in pixels.
     */
    measureTextWidth(text: string): number {
        const context = this._context;
        context.save();
        context.font = this._makeFontNameText();
        const width = context.measureText(text).width;
        context.restore();
        return width;
    }

    /**
     * Changes the color tone of the entire bitmap.
     * @param r Red strength in the range (-255, 255)
     * @param g Green strength in the range (-255, 255)
     * @param b Blue strength in the range (-255, 255)
     */
    adjustTone(r: number, g: number, b: number): void {
        if ((r || g || b) && this.width > 0 && this.height > 0) {
            const context = this._context;
            const imageData = context.getImageData(0, 0, this.width, this.height);
            const pixels = imageData.data;
            for (let i = 0; i < pixels.length; i += 4) {
                pixels[i + 0] += r;
                pixels[i + 1] += g;
                pixels[i + 2] += b;
            }
            context.putImageData(imageData, 0, 0);
            this._setDirty();
        }
    }

    /**
     * Rotates the hue of the entire bitmap.
     * @param offset The hue offset in degrees (0-360)
     */
    rotateHue(offset: number): void {
        function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
            const cmin = Math.min(r, g, b);
            const cmax = Math.max(r, g, b);
            let h = 0;
            let s = 0;
            const l = (cmin + cmax) / 2;
            const delta = cmax - cmin;

            if (delta > 0) {
                if (r === cmax) {
                    h = 60 * (((g - b) / delta + 6) % 6);
                } else if (g === cmax) {
                    h = 60 * ((b - r) / delta + 2);
                } else {
                    h = 60 * ((r - g) / delta + 4);
                }
                s = delta / (255 - Math.abs(2 * l - 255));
            }
            return [h, s, l];
        }

        function hslToRgb(h: number, s: number, l: number): [number, number, number] {
            const c = (255 - Math.abs(2 * l - 255)) * s;
            const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
            const m = l - c / 2;
            const cm = c + m;
            const xm = x + m;

            if (h < 60) {
                return [cm, xm, m];
            } else if (h < 120) {
                return [xm, cm, m];
            } else if (h < 180) {
                return [m, cm, xm];
            } else if (h < 240) {
                return [m, xm, cm];
            } else if (h < 300) {
                return [xm, m, cm];
            } else {
                return [cm, m, xm];
            }
        }

        if (offset && this.width > 0 && this.height > 0) {
            offset = ((offset % 360) + 360) % 360;
            const context = this._context;
            const imageData = context.getImageData(0, 0, this.width, this.height);
            const pixels = imageData.data;
            for (let i = 0; i < pixels.length; i += 4) {
                const hsl = rgbToHsl(pixels[i + 0], pixels[i + 1], pixels[i + 2]);
                const h = (hsl[0] + offset) % 360;
                const s = hsl[1];
                const l = hsl[2];
                const rgb = hslToRgb(h, s, l);
                pixels[i + 0] = rgb[0];
                pixels[i + 1] = rgb[1];
                pixels[i + 2] = rgb[2];
            }
            context.putImageData(imageData, 0, 0);
            this._setDirty();
        }
    }

    /**
     * Applies a box blur effect to the bitmap.
     */
    blur(): void {
        for (let i = 0; i < 2; i++) {
            const w = this.width;
            const h = this.height;
            const canvas = this._canvas;
            const context = this._context;
            const tempCanvas = document.createElement('canvas');
            const tempContext = tempCanvas.getContext('2d')!;
            tempCanvas.width = w + 2;
            tempCanvas.height = h + 2;
            tempContext.drawImage(canvas, 0, 0, w, h, 1, 1, w, h);
            tempContext.drawImage(canvas, 0, 0, w, 1, 1, 0, w, 1);
            tempContext.drawImage(canvas, 0, 0, 1, h, 0, 1, 1, h);
            tempContext.drawImage(canvas, 0, h - 1, w, 1, 1, h + 1, w, 1);
            tempContext.drawImage(canvas, w - 1, 0, 1, h, w + 1, 1, 1, h);
            context.save();
            context.fillStyle = 'black';
            context.fillRect(0, 0, w, h);
            context.globalCompositeOperation = 'lighter';
            context.globalAlpha = 1 / 9;
            for (let y = 0; y < 3; y++) {
                for (let x = 0; x < 3; x++) {
                    context.drawImage(tempCanvas, x, y, w, h, 0, 0, w, h);
                }
            }
            context.restore();
        }
        this._setDirty();
    }

    /**
     * Adds a callback that fires when the bitmap has loaded.
     * If it is already ready the callback is invoked immediately.
     */
    addLoadListener(listener: (bitmap: Bitmap) => void): void {
        if (!this.isReady()) {
            this._loadListeners.push(listener);
        } else {
            listener(this);
        }
    }

    /**
     * Updates the underlying PIXI texture if the bitmap has been modified.
     */
    checkDirty(): void {
        if (this._dirty) {
            this._baseTexture.update();
            const baseTexture = this._baseTexture;
            setTimeout(function () {
                baseTexture.update();
            }, 0);
            this._dirty = false;
        }
    }

    /**
     * Starts the image request if state is 'pending'.
     */
    startRequest(): void {
        if (this._loadingState === 'pending') {
            this._decodeAfterRequest = false;
            this._requestImage(this._url);
        }
    }

    /**
     * Decodes a requestCompleted/decryptCompleted image into a usable bitmap.
     */
    decode(): void {
        switch (this._loadingState) {
            case 'requestCompleted':
            case 'decryptCompleted':
                this._loadingState = 'loaded';
                if (!this.__canvas) this._createBaseTexture(this._image!);
                this._setDirty();
                this._callLoadListeners();
                break;

            case 'requesting':
            case 'decrypting':
                this._decodeAfterRequest = true;
                if (!this._loader) {
                    this._loader = ResourceHandler.createLoader(
                        this._url,
                        this._requestImage.bind(this, this._url),
                        this._onError.bind(this)
                    );
                    this._image!.removeEventListener('error', this._errorListener as EventListener);
                    this._image!.addEventListener(
                        'error',
                        (this._errorListener = this._loader as any)
                    );
                }
                break;

            case 'pending':
            case 'purged':
            case 'error':
                this._decodeAfterRequest = true;
                this._requestImage(this._url);
                break;
        }
    }

    // -----------------------------------------------------------------------
    // Private helpers
    // -----------------------------------------------------------------------

    /** @private */
    _makeFontNameText(): string {
        return (this.fontItalic ? 'Italic ' : '') + this.fontSize + 'px ' + this.fontFace;
    }

    /** @private */
    _drawTextOutline(text: string, tx: number, ty: number, maxWidth: number): void {
        const context = this._context;
        context.strokeStyle = this.outlineColor;
        context.lineWidth = this.outlineWidth;
        context.lineJoin = 'round';
        context.strokeText(text, tx, ty, maxWidth);
    }

    /** @private */
    _drawTextBody(text: string, tx: number, ty: number, maxWidth: number): void {
        const context = this._context;
        context.fillStyle = this.textColor;
        context.fillText(text, tx, ty, maxWidth);
    }

    /** @private */
    _onLoad(): void {
        this._image!.removeEventListener('load', this._loadListener as EventListener);
        this._image!.removeEventListener('error', this._errorListener as EventListener);

        this._renewCanvas();

        switch (this._loadingState) {
            case 'requesting':
                this._loadingState = 'requestCompleted';
                if (this._decodeAfterRequest) {
                    this.decode();
                } else {
                    this._loadingState = 'purged';
                    this._clearImgInstance();
                }
                break;

            case 'decrypting':
                window.URL.revokeObjectURL(this._image!.src);
                this._loadingState = 'decryptCompleted';
                if (this._decodeAfterRequest) {
                    this.decode();
                } else {
                    this._loadingState = 'purged';
                    this._clearImgInstance();
                }
                break;
        }
    }

    /** @private */
    _callLoadListeners(): void {
        while (this._loadListeners.length > 0) {
            const listener = this._loadListeners.shift()!;
            listener(this);
        }
    }

    /** @private */
    _onError(): void {
        this._image!.removeEventListener('load', this._loadListener as EventListener);
        this._image!.removeEventListener('error', this._errorListener as EventListener);
        this._loadingState = 'error';
    }

    /** @private */
    _setDirty(): void {
        this._dirty = true;
    }

    /** @private */
    _requestImage(url: string): void {
        if (Bitmap._reuseImages.length !== 0) {
            this._image = Bitmap._reuseImages.pop()!;
        } else {
            this._image = new Image();
        }

        if (this._decodeAfterRequest && !this._loader) {
            this._loader = ResourceHandler.createLoader(
                url,
                this._requestImage.bind(this, url),
                this._onError.bind(this)
            );
        }

        this._url = url;
        this._loadingState = 'requesting';

        if (!Decrypter.checkImgIgnore(url) && Decrypter.hasEncryptedImages) {
            this._loadingState = 'decrypting';
            Decrypter.decryptImg(url, this);
        } else {
            this._image.src = url;
            this._image.addEventListener(
                'load',
                (this._loadListener = Bitmap.prototype._onLoad.bind(this) as any)
            );
            this._image.addEventListener(
                'error',
                (this._errorListener = (this._loader ||
                    Bitmap.prototype._onError.bind(this)) as any)
            );
        }
    }
}
