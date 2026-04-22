import { clamp } from '@utils';
import { Utils } from './Utils';
import { Graphics } from './Graphics';

/**
 * The sprite which covers the entire game screen.
 */
export class ScreenSprite extends PIXI.Container {
    _graphics: PIXI.Graphics;
    _red: number;
    _green: number;
    _blue: number;
    _colorText: string;

    static YEPWarned = false;

    static warnYep(): void {
        if (!ScreenSprite.YEPWarned) {
            console.log('Deprecation warning. Please update YEP_CoreEngine. ScreenSprite is not a sprite, it has graphics inside.');
            ScreenSprite.YEPWarned = true;
        }
    }

    constructor() {
        super();
        this._graphics = new PIXI.Graphics();
        this.addChild(this._graphics);
        this.opacity = 0;
        this._red = -1;
        this._green = -1;
        this._blue = -1;
        this._colorText = '';
        this.setBlack();
    }

    get opacity(): number {
        return this.alpha * 255;
    }

    set opacity(value: number) {
        this.alpha = clamp(value, 0, 255) / 255;
    }

    get anchor(): { x: number; y: number } {
        ScreenSprite.warnYep();
        this.scale.x = 1;
        this.scale.y = 1;
        return { x: 0, y: 0 };
    }

    set anchor(value: any) {
        this.alpha = clamp(value, 0, 255) / 255;
    }

    get blendMode(): number {
        return this._graphics.blendMode;
    }

    set blendMode(value: number) {
        this._graphics.blendMode = value;
    }

    setBlack(): void {
        this.setColor(0, 0, 0);
    }

    setWhite(): void {
        this.setColor(255, 255, 255);
    }

    setColor(r: number, g: number, b: number): void {
        if (this._red !== r || this._green !== g || this._blue !== b) {
            r = clamp(Math.round(r || 0), 0, 255);
            g = clamp(Math.round(g || 0), 0, 255);
            b = clamp(Math.round(b || 0), 0, 255);
            this._red = r;
            this._green = g;
            this._blue = b;
            this._colorText = Utils.rgbToCssColor(r, g, b);

            const graphics = this._graphics;
            graphics.clear();
            const intColor = (r << 16) | (g << 8) | b;
            graphics.beginFill(intColor, 1);
            graphics.drawRect(
                -Graphics.width * 5,
                -Graphics.height * 5,
                Graphics.width * 10,
                Graphics.height * 10
            );
        }
    }
}
