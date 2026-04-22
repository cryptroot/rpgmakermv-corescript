import { clamp } from '@utils';

export class ToneFilter extends PIXI.filters.ColorMatrixFilter {
    constructor() {
        super();
    }

    adjustHue(value: number): void {
        this.hue(value, true);
    }

    adjustSaturation(value: number): void {
        const v = clamp(value || 0, -255, 255) / 255;
        this.saturate(v, true);
    }

    adjustTone(r: number, g: number, b: number): void {
        const rv = clamp(r || 0, -255, 255) / 255;
        const gv = clamp(g || 0, -255, 255) / 255;
        const bv = clamp(b || 0, -255, 255) / 255;
        if (rv !== 0 || gv !== 0 || bv !== 0) {
            const matrix = [
                1, 0, 0, rv, 0,
                0, 1, 0, gv, 0,
                0, 0, 1, bv, 0,
                0, 0, 0, 1,  0
            ];
            this._loadMatrix(matrix, true);
        }
    }
}
