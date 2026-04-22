import { CacheEntry } from './CacheEntry';

/**
 * Cache for images, audio, or any other kind of resource.
 */
export class CacheMap {
    manager: any;
    _inner: Record<string, CacheEntry>;
    _lastRemovedEntries: CacheEntry[];
    updateTicks: number;
    lastCheckTTL: number;
    delayCheckTTL: number;
    updateSeconds: number;

    constructor(manager: any) {
        this.manager = manager;
        this._inner = {};
        this._lastRemovedEntries = [];
        this.updateTicks = 0;
        this.lastCheckTTL = 0;
        this.delayCheckTTL = 100.0;
        this.updateSeconds = Date.now();
    }

    checkTTL(): void {
        const cache = this._inner;
        let temp = this._lastRemovedEntries;
        if (!temp) {
            temp = [];
            this._lastRemovedEntries = temp;
        }
        for (const key in cache) {
            const entry = cache[key];
            if (!entry.isStillAlive()) {
                temp.push(entry);
            }
        }
        for (let i = 0; i < temp.length; i++) {
            temp[i].free(true);
        }
        temp.length = 0;
    }

    getItem(key: string): any {
        const entry = this._inner[key];
        if (entry) {
            return entry.item;
        }
        return null;
    }

    clear(): void {
        const keys = Object.keys(this._inner);
        for (let i = 0; i < keys.length; i++) {
            this._inner[keys[i]].free();
        }
    }

    setItem(key: string, item: any): CacheEntry {
        return new CacheEntry(this, key, item).allocate();
    }

    update(ticks: number, delta: number): void {
        this.updateTicks += ticks;
        this.updateSeconds += delta;
        if (this.updateSeconds >= this.delayCheckTTL + this.lastCheckTTL) {
            this.lastCheckTTL = this.updateSeconds;
            this.checkTTL();
        }
    }
}
