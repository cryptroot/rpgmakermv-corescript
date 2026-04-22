import { clamp } from '@utils';
import { Bitmap } from './Bitmap';
import { Point } from './Point';
import { Rectangle } from './Rectangle';
import { Sprite } from './Sprite';

export class TilingSprite extends PIXI.extras.PictureTilingSprite {
    _bitmap: Bitmap | null = null;
    _width: number = 0;
    _height: number = 0;
    _frame: Rectangle;
    spriteId: number;
    origin: Point;

    constructor(bitmap?: Bitmap) {
        const texture = new PIXI.Texture(new PIXI.BaseTexture());
        super(texture);
        this._bitmap = null;
        this._width = 0;
        this._height = 0;
        this._frame = new Rectangle();
        this.spriteId = Sprite._counter++;
        this.origin = new Point();
        this.bitmap = bitmap || null;
    }

    // Store references to PIXI parent render methods
    _renderCanvas_PIXI = (PIXI.extras.PictureTilingSprite.prototype as any)._renderCanvas;
    _renderWebGL_PIXI = (PIXI.extras.PictureTilingSprite.prototype as any)._renderWebGL;
    updateTransformTS = (PIXI.extras.TilingSprite as any).prototype.updateTransform;

    get bitmap(): Bitmap | null {
        return this._bitmap;
    }

    set bitmap(value: Bitmap | null) {
        if (this._bitmap !== value) {
            this._bitmap = value;
            if (this._bitmap) {
                this._bitmap.addLoadListener(this._onBitmapLoad.bind(this));
            } else {
                this.texture.frame = Rectangle.emptyRectangle;
            }
        }
    }

    get opacity(): number {
        return this.alpha * 255;
    }

    set opacity(value: number) {
        this.alpha = clamp(value, 0, 255) / 255;
    }

    update(): void {
        this.children.forEach(function (child: any) {
            if (child.update) child.update();
        });
    }

    move(x?: number, y?: number, width?: number, height?: number): void {
        this.x = x || 0;
        this.y = y || 0;
        this._width = width || 0;
        this._height = height || 0;
    }

    setFrame(x: number, y: number, width: number, height: number): void {
        this._frame.x = x;
        this._frame.y = y;
        this._frame.width = width;
        this._frame.height = height;
        this._refresh();
    }

    updateTransform(): void {
        this.tilePosition.x = Math.round(-this.origin.x);
        this.tilePosition.y = Math.round(-this.origin.y);
        this.updateTransformTS();
    }

    _onBitmapLoad(): void {
        this.texture.baseTexture = this._bitmap!.baseTexture;
        this._refresh();
    }

    _refresh(): void {
        const frame = new Rectangle(this._frame.x, this._frame.y, this._frame.width, this._frame.height);
        if (frame.width === 0 && frame.height === 0 && this._bitmap) {
            frame.width = this._bitmap.width;
            frame.height = this._bitmap.height;
        }
        this.texture.frame = frame;
        (this.texture as any)._updateID++;
        (this as any).tilingTexture = null;
    }

    _speedUpCustomBlendModes = (Sprite.prototype as any)._speedUpCustomBlendModes;

    _renderCanvas(renderer: any): void {
        if (this._bitmap) {
            this._bitmap.touch();
        }
        if (this.texture.frame.width > 0 && this.texture.frame.height > 0) {
            this._renderCanvas_PIXI(renderer);
        }
    }

    _renderWebGL(renderer: any): void {
        if (this._bitmap) {
            this._bitmap.touch();
            this._bitmap.checkDirty();
        }
        this._speedUpCustomBlendModes(renderer);
        this._renderWebGL_PIXI(renderer);
    }
}
