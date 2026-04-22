import type { CacheMap } from './CacheMap';

/**
 * The resource class. Allows to be collected as garbage if not used for some time or ticks.
 */
export class CacheEntry {
    cache: CacheMap;
    key: string;
    item: any;
    cached: boolean;
    touchTicks: number;
    touchSeconds: number;
    ttlTicks: number;
    ttlSeconds: number;
    freedByTTL: boolean;

    constructor(cache: CacheMap, key: string, item: any) {
        this.cache = cache;
        this.key = key;
        this.item = item;
        this.cached = false;
        this.touchTicks = 0;
        this.touchSeconds = 0;
        this.ttlTicks = 0;
        this.ttlSeconds = 0;
        this.freedByTTL = false;
    }

    free(byTTL?: boolean): void {
        this.freedByTTL = byTTL || false;
        if (this.cached) {
            this.cached = false;
            delete this.cache._inner[this.key];
        }
    }

    allocate(): this {
        if (!this.cached) {
            this.cache._inner[this.key] = this;
            this.cached = true;
        }
        this.touch();
        return this;
    }

    setTimeToLive(ticks?: number, seconds?: number): this {
        this.ttlTicks = ticks || 0;
        this.ttlSeconds = seconds || 0;
        return this;
    }

    isStillAlive(): boolean {
        const cache = this.cache;
        return (
            (this.ttlTicks === 0 || this.touchTicks + this.ttlTicks < cache.updateTicks) &&
            (this.ttlSeconds === 0 || this.touchSeconds + this.ttlSeconds < cache.updateSeconds)
        );
    }

    touch(): void {
        const cache = this.cache;
        if (this.cached) {
            this.touchTicks = cache.updateTicks;
            this.touchSeconds = cache.updateSeconds;
        } else if (this.freedByTTL) {
            this.freedByTTL = false;
            if (!cache._inner[this.key]) {
                cache._inner[this.key] = this;
            }
        }
    }
}
