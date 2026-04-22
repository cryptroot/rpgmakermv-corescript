import { Graphics } from './Graphics';

/**
 * The layer which contains game windows.
 */
export class WindowLayer extends PIXI.Container {
    _width: number;
    _height: number;
    _tempCanvas: HTMLCanvasElement | null;
    _translationMatrix: number[];
    _windowMask: PIXI.Graphics;
    _windowRect: any;
    _renderSprite: any;

    static voidFilter = new PIXI.filters.AlphaFilter();

    constructor() {
        super();
        this._width = 0;
        this._height = 0;
        this._tempCanvas = null;
        this._translationMatrix = [1, 0, 0, 0, 1, 0, 0, 0, 1];

        this._windowMask = new PIXI.Graphics();
        this._windowMask.beginFill(0xffffff, 1);
        this._windowMask.drawRect(0, 0, 0, 0);
        this._windowMask.endFill();
        this._windowRect = (this._windowMask as any).graphicsData[0].shape;

        this._renderSprite = null;
        this.filterArea = new PIXI.Rectangle();
        this.filters = [WindowLayer.voidFilter];

        // temporary fix for memory leak bug
        this.on('removed', this.onRemoveAsAChild);
    }

    onRemoveAsAChild(): void {
        this.removeChildren();
    }

    // @ts-ignore
    get width(): number {
        return this._width;
    }

    // @ts-ignore
    set width(value: number) {
        this._width = value;
    }

    // @ts-ignore
    get height(): number {
        return this._height;
    }

    // @ts-ignore
    set height(value: number) {
        this._height = value;
    }

    move(x: number, y: number, width: number, height: number): void {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
    }

    update(): void {
        this.children.forEach(function (child: any) {
            if (child.update) {
                child.update();
            }
        });
    }

    renderCanvas(renderer: any): void {
        if (!this.visible || !this.renderable) {
            return;
        }

        if (!this._tempCanvas) {
            this._tempCanvas = document.createElement('canvas');
        }

        this._tempCanvas.width = Graphics.width;
        this._tempCanvas.height = Graphics.height;

        const realCanvasContext = renderer.context;
        const context = this._tempCanvas.getContext('2d')!;

        context.save();
        context.clearRect(0, 0, Graphics.width, Graphics.height);
        context.beginPath();
        context.rect(this.x, this.y, this.width, this.height);
        context.closePath();
        context.clip();

        renderer.context = context;

        for (let i = 0; i < this.children.length; i++) {
            const child = this.children[i] as any;
            if (child._isWindow && child.visible && child.openness > 0) {
                this._canvasClearWindowRect(renderer, child);
                context.save();
                child.renderCanvas(renderer);
                context.restore();
            }
        }

        context.restore();

        renderer.context = realCanvasContext;
        renderer.context.setTransform(1, 0, 0, 1, 0, 0);
        renderer.context.globalCompositeOperation = 'source-over';
        renderer.context.globalAlpha = 1;
        renderer.context.drawImage(this._tempCanvas, 0, 0);

        for (let j = 0; j < this.children.length; j++) {
            if (!(this.children[j] as any)._isWindow) {
                (this.children[j] as any).renderCanvas(renderer);
            }
        }
    }

    _canvasClearWindowRect(renderSession: any, window: any): void {
        const rx = this.x + window.x;
        const ry = this.y + window.y + (window.height / 2) * (1 - window._openness / 255);
        const rw = window.width;
        const rh = (window.height * window._openness) / 255;
        renderSession.context.clearRect(rx, ry, rw, rh);
    }

    renderWebGL(renderer: any): void {
        if (!this.visible || !this.renderable) {
            return;
        }

        if (this.children.length === 0) {
            return;
        }

        renderer.flush();
        this.filterArea!.copy(this as any);
        renderer.filterManager.pushFilter(this, this.filters);
        renderer.currentRenderer.start();

        const shift = new PIXI.Point();
        const rt = renderer._activeRenderTarget;
        const projectionMatrix = rt.projectionMatrix;
        shift.x = Math.round((projectionMatrix.tx + 1) / 2 * rt.sourceFrame.width);
        shift.y = Math.round((projectionMatrix.ty + 1) / 2 * rt.sourceFrame.height);

        for (let i = 0; i < this.children.length; i++) {
            const child = this.children[i] as any;
            if (child._isWindow && child.visible && child.openness > 0) {
                this._maskWindow(child, shift);
                renderer.maskManager.pushScissorMask(this, this._windowMask);
                renderer.clear();
                renderer.maskManager.popScissorMask();
                renderer.currentRenderer.start();
                child.renderWebGL(renderer);
                renderer.currentRenderer.flush();
            }
        }

        renderer.flush();
        renderer.filterManager.popFilter();
        renderer.maskManager.popScissorMask();

        for (let j = 0; j < this.children.length; j++) {
            if (!(this.children[j] as any)._isWindow) {
                (this.children[j] as any).renderWebGL(renderer);
            }
        }
    }

    _maskWindow(window: any, shift: PIXI.Point): void {
        (this._windowMask as any)._currentBounds = null;
        (this._windowMask as any).boundsDirty = true;
        const rect = this._windowRect;
        rect.x = this.x + shift.x + window.x;
        rect.y = this.y + shift.y + window.y + (window.height / 2) * (1 - window._openness / 255);
        rect.width = window.width;
        rect.height = (window.height * window._openness) / 255;
    }
}
