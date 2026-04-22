export class Rectangle extends PIXI.Rectangle {
    static emptyRectangle: Rectangle = new Rectangle(0, 0, 0, 0);

    constructor(x?: number, y?: number, width?: number, height?: number) {
        super(x, y, width, height);
    }
}
