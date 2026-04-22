export class Stage extends PIXI.Container {
    constructor() {
        super();
        // The interactive flag causes a memory leak.
        this.interactive = false;
    }
}
