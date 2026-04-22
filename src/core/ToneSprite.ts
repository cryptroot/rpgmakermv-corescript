import { clamp } from '@utils';
import { Utils } from './Utils';
import { Graphics } from './Graphics';

/**
 * The sprite which changes the screen color in 2D canvas mode.
 */
export class ToneSprite extends PIXI.Container {
    _red!: number;
    _green!: number;
    _blue!: number;
    _gray!: number;

    constructor() {
        super();
        this.clear();
    }

    clear(): void {
        this._red = 0;
        this._green = 0;
        this._blue = 0;
        this._gray = 0;
    }

    setTone(r: number, g: number, b: number, gray: number): void {
        this._red = clamp(Math.round(r || 0), -255, 255);
        this._green = clamp(Math.round(g || 0), -255, 255);
        this._blue = clamp(Math.round(b || 0), -255, 255);
        this._gray = clamp(Math.round(gray || 0), 0, 255);
    }

    _renderCanvas(renderer: any): void {
        if (this.visible) {
            const context = renderer.context;
            const t = this.worldTransform;
            const r = renderer.resolution;
            const width = Graphics.width;
            const height = Graphics.height;
            context.save();
            context.setTransform(t.a, t.b, t.c, t.d, t.tx * r, t.ty * r);
            if (Graphics.canUseSaturationBlend() && this._gray > 0) {
                context.globalCompositeOperation = 'saturation';
                context.globalAlpha = this._gray / 255;
                context.fillStyle = '#ffffff';
                context.fillRect(0, 0, width, height);
            }
            context.globalAlpha = 1;
            const r1 = Math.max(0, this._red);
            const g1 = Math.max(0, this._green);
            const b1 = Math.max(0, this._blue);
            if (r1 || g1 || b1) {
                context.globalCompositeOperation = 'lighter';
                context.fillStyle = Utils.rgbToCssColor(r1, g1, b1);
                context.fillRect(0, 0, width, height);
            }
            if (Graphics.canUseDifferenceBlend()) {
                const r2 = Math.max(0, -this._red);
                const g2 = Math.max(0, -this._green);
                const b2 = Math.max(0, -this._blue);
                if (r2 || g2 || b2) {
                    context.globalCompositeOperation = 'difference';
                    context.fillStyle = '#ffffff';
                    context.fillRect(0, 0, width, height);
                    context.globalCompositeOperation = 'lighter';
                    context.fillStyle = Utils.rgbToCssColor(r2, g2, b2);
                    context.fillRect(0, 0, width, height);
                    context.globalCompositeOperation = 'difference';
                    context.fillStyle = '#ffffff';
                    context.fillRect(0, 0, width, height);
                }
            }
            context.restore();
        }
    }

    _renderWebGL(_renderer: any): void {
        // Not supported
    }
}
