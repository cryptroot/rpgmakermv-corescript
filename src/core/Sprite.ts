import { clamp } from '@utils';
import { arrayEquals } from '@utils';
import { Bitmap } from './Bitmap';
import { Rectangle } from './Rectangle';

/**
 * The basic object that is rendered to the game screen.
 */
export class Sprite extends PIXI.Sprite {
    static _counter: number = 0;
    static voidFilter: PIXI.filters.AlphaFilter = new PIXI.filters.AlphaFilter();

    protected _bitmap: Bitmap | null = null;
    protected _frame: Rectangle;
    protected _realFrame: Rectangle;
    protected _blendColor: number[];
    protected _colorTone: number[];
    protected _canvas: HTMLCanvasElement | null = null;
    protected _context: CanvasRenderingContext2D | null = null;
    protected _tintTexture: PIXI.BaseTexture | null = null;
    protected _refreshFrame: boolean = false;
    protected _isPicture: boolean = false;

    spriteId: number;
    opaque: boolean;

    // Keep references to PIXI base render methods
    protected _renderCanvas_PIXI: (renderer: any) => void;
    protected _renderWebGL_PIXI: (renderer: any) => void;

    constructor(bitmap?: Bitmap) {
        const texture = new PIXI.Texture(new PIXI.BaseTexture());
        super(texture);

        this._frame = new Rectangle();
        this._realFrame = new Rectangle();
        this._blendColor = [0, 0, 0, 0];
        this._colorTone = [0, 0, 0, 0];

        this._isPicture = false;
        this.spriteId = Sprite._counter++;
        this.opaque = false;

        this._renderCanvas_PIXI = (PIXI.Sprite.prototype as any)._renderCanvas;
        this._renderWebGL_PIXI = (PIXI.Sprite.prototype as any)._renderWebGL;

        this.bitmap = bitmap || null;
    }

    get bitmap(): Bitmap | null {
        return this._bitmap;
    }

    set bitmap(value: Bitmap | null) {
        if (this._bitmap !== value) {
            this._bitmap = value;
            if (value) {
                this._refreshFrame = true;
                value.addLoadListener(this._onBitmapLoad.bind(this));
            } else {
                this._refreshFrame = false;
                this.texture.frame = (Rectangle as any).emptyRectangle;
            }
        }
    }

    // @ts-ignore
    get width(): number {
        return this._frame.width;
    }

    // @ts-ignore
    set width(value: number) {
        this._frame.width = value;
        this._refresh();
    }

    // @ts-ignore
    get height(): number {
        return this._frame.height;
    }

    // @ts-ignore
    set height(value: number) {
        this._frame.height = value;
        this._refresh();
    }

    get opacity(): number {
        return this.alpha * 255;
    }

    set opacity(value: number) {
        this.alpha = clamp(value, 0, 255) / 255;
    }

    update(): void {
        (this.children as any[]).forEach((child) => {
            if (child.update) {
                child.update();
            }
        });
    }

    move(x: number, y: number): void {
        this.x = x;
        this.y = y;
    }

    setFrame(x: number, y: number, width: number, height: number): void {
        this._refreshFrame = false;
        const frame = this._frame;
        if (x !== frame.x || y !== frame.y ||
                width !== frame.width || height !== frame.height) {
            frame.x = x;
            frame.y = y;
            frame.width = width;
            frame.height = height;
            this._refresh();
        }
    }

    getBlendColor(): number[] {
        return [...this._blendColor];
    }

    setBlendColor(color: number[]): void {
        if (!(color instanceof Array)) {
            throw new Error('Argument must be an array');
        }
        if (!arrayEquals(this._blendColor, color)) {
            this._blendColor = [...color];
            this._refresh();
        }
    }

    getColorTone(): number[] {
        return [...this._colorTone];
    }

    setColorTone(tone: number[]): void {
        if (!(tone instanceof Array)) {
            throw new Error('Argument must be an array');
        }
        if (!arrayEquals(this._colorTone, tone)) {
            this._colorTone = [...tone];
            this._refresh();
        }
    }

    protected _onBitmapLoad(bitmapLoaded: Bitmap): void {
        if (bitmapLoaded === this._bitmap) {
            if (this._refreshFrame && this._bitmap) {
                this._refreshFrame = false;
                this._frame.width = this._bitmap.width;
                this._frame.height = this._bitmap.height;
            }
        }
        this._refresh();
    }

    protected _refresh(): void {
        const frameX = Math.floor(this._frame.x);
        const frameY = Math.floor(this._frame.y);
        const frameW = Math.floor(this._frame.width);
        const frameH = Math.floor(this._frame.height);
        const bitmapW = this._bitmap ? this._bitmap.width : 0;
        const bitmapH = this._bitmap ? this._bitmap.height : 0;
        const realX = clamp(frameX, 0, bitmapW);
        const realY = clamp(frameY, 0, bitmapH);
        const realW = clamp(frameW - realX + frameX, 0, bitmapW - realX);
        const realH = clamp(frameH - realY + frameY, 0, bitmapH - realY);

        this._realFrame.x = realX;
        this._realFrame.y = realY;
        this._realFrame.width = realW;
        this._realFrame.height = realH;
        this.pivot.x = frameX - realX;
        this.pivot.y = frameY - realY;

        if (realW > 0 && realH > 0) {
            if (this._needsTint()) {
                this._createTinter(realW, realH);
                this._executeTint(realX, realY, realW, realH);
                this._tintTexture!.update();
                this.texture.baseTexture = this._tintTexture!;
                this.texture.frame = new Rectangle(0, 0, realW, realH) as any;
            } else {
                if (this._bitmap) {
                    this.texture.baseTexture = this._bitmap.baseTexture;
                }
                this.texture.frame = this._realFrame as any;
            }
        } else if (this._bitmap) {
            this.texture.frame = (Rectangle as any).emptyRectangle;
        } else {
            this.texture.baseTexture.width = Math.max(this.texture.baseTexture.width, this._frame.x + this._frame.width);
            this.texture.baseTexture.height = Math.max(this.texture.baseTexture.height, this._frame.y + this._frame.height);
            this.texture.frame = this._frame as any;
        }
        (this.texture as any)._updateID++;
    }

    protected _isInBitmapRect(x: number, y: number, w: number, h: number): boolean {
        return !!(this._bitmap && x + w > 0 && y + h > 0 &&
                x < this._bitmap.width && y < this._bitmap.height);
    }

    protected _needsTint(): boolean {
        const tone = this._colorTone;
        return !!(tone[0] || tone[1] || tone[2] || tone[3] || this._blendColor[3] > 0);
    }

    protected _createTinter(w: number, h: number): void {
        if (!this._canvas) {
            this._canvas = document.createElement('canvas');
            this._context = this._canvas.getContext('2d');
        }

        this._canvas.width = w;
        this._canvas.height = h;

        if (!this._tintTexture) {
            this._tintTexture = new PIXI.BaseTexture(this._canvas);
        }

        this._tintTexture.width = w;
        this._tintTexture.height = h;
        this._tintTexture.scaleMode = this._bitmap!.baseTexture.scaleMode;
    }

    protected _executeTint(x: number, y: number, w: number, h: number): void {
        const context = this._context!;
        const tone = this._colorTone;
        const color = this._blendColor;

        context.globalCompositeOperation = 'copy';
        context.drawImage((this._bitmap as any).canvas, x, y, w, h, 0, 0, w, h);

        if (tone[0] || tone[1] || tone[2] || tone[3]) {
            if ((window as any).Graphics.canUseSaturationBlend()) { // TODO(phase-3)
                const gray = Math.max(0, tone[3]);
                context.globalCompositeOperation = 'saturation';
                context.fillStyle = 'rgba(255,255,255,' + gray / 255 + ')';
                context.fillRect(0, 0, w, h);
            }

            const r1 = Math.max(0, tone[0]);
            const g1 = Math.max(0, tone[1]);
            const b1 = Math.max(0, tone[2]);
            context.globalCompositeOperation = 'lighter';
            context.fillStyle = (window as any).Utils.rgbToCssColor(r1, g1, b1); // TODO(phase-3)
            context.fillRect(0, 0, w, h);

            if ((window as any).Graphics.canUseDifferenceBlend()) { // TODO(phase-3)
                context.globalCompositeOperation = 'difference';
                context.fillStyle = 'white';
                context.fillRect(0, 0, w, h);

                const r2 = Math.max(0, -tone[0]);
                const g2 = Math.max(0, -tone[1]);
                const b2 = Math.max(0, -tone[2]);
                context.globalCompositeOperation = 'lighter';
                context.fillStyle = (window as any).Utils.rgbToCssColor(r2, g2, b2); // TODO(phase-3)
                context.fillRect(0, 0, w, h);

                context.globalCompositeOperation = 'difference';
                context.fillStyle = 'white';
                context.fillRect(0, 0, w, h);
            }
        }

        const r3 = Math.max(0, color[0]);
        const g3 = Math.max(0, color[1]);
        const b3 = Math.max(0, color[2]);
        const a3 = Math.max(0, color[3]);
        context.globalCompositeOperation = 'source-atop';
        context.fillStyle = (window as any).Utils.rgbToCssColor(r3, g3, b3); // TODO(phase-3)
        context.globalAlpha = a3 / 255;
        context.fillRect(0, 0, w, h);

        context.globalCompositeOperation = 'destination-in';
        context.globalAlpha = 1;
        context.drawImage((this._bitmap as any).canvas, x, y, w, h, 0, 0, w, h);
    }

    _renderCanvas(renderer: any /* TODO: PIXI renderer */): void {
        if (this.bitmap) {
            this.bitmap.touch();
        }
        if (this.bitmap && !this.bitmap.isReady()) {
            return;
        }
        if (this.texture.frame.width > 0 && this.texture.frame.height > 0) {
            this._renderCanvas_PIXI.call(this, renderer);
        }
    }

    protected _speedUpCustomBlendModes(renderer: any /* TODO: PIXI renderer */): void {
        const picture = renderer.plugins.picture;
        const blend = this.blendMode;
        if (renderer.renderingToScreen && renderer._activeRenderTarget.root) {
            if (picture.drawModes[blend]) {
                const stage = renderer._lastObjectRendered;
                const f = stage._filters;
                if (!f || !f[0]) {
                    setTimeout(() => {
                        const f2 = stage._filters;
                        if (!f2 || !f2[0]) {
                            stage.filters = [Sprite.voidFilter];
                            stage.filterArea = new PIXI.Rectangle(
                                0, 0,
                                (window as any).Graphics.width, // TODO(phase-3)
                                (window as any).Graphics.height  // TODO(phase-3)
                            );
                        }
                    }, 0);
                }
            }
        }
    }

    _renderWebGL(renderer: any /* TODO: PIXI renderer */): void {
        if (this.bitmap) {
            this.bitmap.touch();
        }
        if (this.bitmap && !this.bitmap.isReady()) {
            return;
        }
        if (this.texture.frame.width > 0 && this.texture.frame.height > 0) {
            if (this._bitmap) {
                this._bitmap.checkDirty();
            }

            // copy of pixi-v4 internal code
            (this as any).calculateVertices();

            if ((this as any).pluginName === 'sprite' && this._isPicture) {
                // use heavy renderer, which reduces artifacts and applies correct blendMode,
                // but does not use multitexture optimization
                this._speedUpCustomBlendModes(renderer);
                renderer.setObjectRenderer(renderer.plugins.picture);
                renderer.plugins.picture.render(this);
            } else {
                // use pixi super-speed renderer
                renderer.setObjectRenderer(renderer.plugins[(this as any).pluginName]);
                renderer.plugins[(this as any).pluginName].render(this);
            }
        }
    }
}
