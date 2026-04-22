import { randomInt } from '@utils';
import { Bitmap } from './Bitmap';
import { Graphics } from './Graphics';
import { Point } from './Point';
import { ScreenSprite } from './ScreenSprite';
import { Sprite } from './Sprite';

export class Weather extends PIXI.Container {
    _width: number = 0;
    _height: number = 0;
    _sprites: Sprite[] = [];
    _rainBitmap!: Bitmap;
    _stormBitmap!: Bitmap;
    _snowBitmap!: Bitmap;
    _dimmerSprite!: ScreenSprite;
    type: string;
    power: number;
    origin: Point;

    constructor() {
        super();
        this._width = Graphics.width;
        this._height = Graphics.height;
        this._sprites = [];
        this._createBitmaps();
        this._createDimmer();
        this.type = 'none';
        this.power = 0;
        this.origin = new Point();
    }

    update(): void {
        this._updateDimmer();
        this._updateAllSprites();
    }

    _createBitmaps(): void {
        this._rainBitmap = new Bitmap(1, 60);
        this._rainBitmap.fillAll('white');
        this._stormBitmap = new Bitmap(2, 100);
        this._stormBitmap.fillAll('white');
        this._snowBitmap = new Bitmap(9, 9);
        this._snowBitmap.drawCircle(4, 4, 4, 'white');
    }

    _createDimmer(): void {
        this._dimmerSprite = new ScreenSprite();
        this._dimmerSprite.setColor(80, 80, 80);
        this.addChild(this._dimmerSprite);
    }

    _updateDimmer(): void {
        this._dimmerSprite.opacity = Math.floor(this.power * 6);
    }

    _updateAllSprites(): void {
        const maxSprites = Math.floor(this.power * 10);
        while (this._sprites.length < maxSprites) {
            this._addSprite();
        }
        while (this._sprites.length > maxSprites) {
            this._removeSprite();
        }
        this._sprites.forEach(function (this: Weather, sprite: Sprite) {
            this._updateSprite(sprite);
            sprite.x = (sprite as any).ax - this.origin.x;
            sprite.y = (sprite as any).ay - this.origin.y;
        }, this);
    }

    _addSprite(): void {
        const sprite = new Sprite((this as any).viewport);
        sprite.opacity = 0;
        this._sprites.push(sprite);
        this.addChild(sprite);
    }

    _removeSprite(): void {
        this.removeChild(this._sprites.pop()!);
    }

    _updateSprite(sprite: Sprite): void {
        switch (this.type) {
            case 'rain':
                this._updateRainSprite(sprite);
                break;
            case 'storm':
                this._updateStormSprite(sprite);
                break;
            case 'snow':
                this._updateSnowSprite(sprite);
                break;
        }
        if (sprite.opacity < 40) {
            this._rebornSprite(sprite);
        }
    }

    _updateRainSprite(sprite: Sprite): void {
        sprite.bitmap = this._rainBitmap;
        sprite.rotation = Math.PI / 16;
        (sprite as any).ax -= 6 * Math.sin(sprite.rotation);
        (sprite as any).ay += 6 * Math.cos(sprite.rotation);
        sprite.opacity -= 6;
    }

    _updateStormSprite(sprite: Sprite): void {
        sprite.bitmap = this._stormBitmap;
        sprite.rotation = Math.PI / 8;
        (sprite as any).ax -= 8 * Math.sin(sprite.rotation);
        (sprite as any).ay += 8 * Math.cos(sprite.rotation);
        sprite.opacity -= 8;
    }

    _updateSnowSprite(sprite: Sprite): void {
        sprite.bitmap = this._snowBitmap;
        sprite.rotation = Math.PI / 16;
        (sprite as any).ax -= 3 * Math.sin(sprite.rotation);
        (sprite as any).ay += 3 * Math.cos(sprite.rotation);
        sprite.opacity -= 3;
    }

    _rebornSprite(sprite: Sprite): void {
        (sprite as any).ax = randomInt(Graphics.width + 100) - 100 + this.origin.x;
        (sprite as any).ay = randomInt(Graphics.height + 200) - 200 + this.origin.y;
        sprite.opacity = 160 + randomInt(60);
    }
}
