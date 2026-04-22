interface ImageCacheItem {
    bitmap: any;
    touch: number;
    key: string;
    reservationId?: number;
}

export class ImageCache {
    static limit: number = 10 * 1000 * 1000;

    _items: Record<string, ImageCacheItem>;

    constructor() {
        this._items = {};
    }

    add(key: string, value: any): void {
        this._items[key] = {
            bitmap: value,
            touch: Date.now(),
            key: key
        };
        this._truncateCache();
    }

    get(key: string): any {
        if (this._items[key]) {
            const item = this._items[key];
            item.touch = Date.now();
            return item.bitmap;
        }
        return null;
    }

    reserve(key: string, value: any, reservationId: number | undefined): void {
        if (!this._items[key]) {
            this._items[key] = {
                bitmap: value,
                touch: Date.now(),
                key: key
            };
        }
        this._items[key].reservationId = reservationId;
    }

    releaseReservation(reservationId: number): void {
        const items = this._items;
        Object.keys(items)
            .map(key => items[key])
            .filter(item => item.reservationId === reservationId)
            .forEach(item => { delete item.reservationId; });
    }

    _truncateCache(): void {
        const items = this._items;
        let sizeLeft = ImageCache.limit;

        Object.keys(items).map(key => items[key])
            .sort((a, b) => b.touch - a.touch)
            .forEach(item => {
                if (sizeLeft > 0 || this._mustBeHeld(item)) {
                    const bitmap = item.bitmap;
                    sizeLeft -= bitmap.width * bitmap.height;
                } else {
                    delete items[item.key];
                }
            });
    }

    _mustBeHeld(item: ImageCacheItem): boolean {
        if (item.bitmap.isRequestOnly()) return false;
        if (item.reservationId) return true;
        if (!item.bitmap.isReady()) return true;
        return false;
    }

    isReady(): boolean {
        const items = this._items;
        return !Object.keys(items).some(key =>
            !items[key].bitmap.isRequestOnly() && !items[key].bitmap.isReady()
        );
    }

    getErrorBitmap(): any {
        const items = this._items;
        let bitmap: any = null;
        if (Object.keys(items).some(key => {
            if (items[key].bitmap.isError()) {
                bitmap = items[key].bitmap;
                return true;
            }
            return false;
        })) {
            return bitmap;
        }
        return null;
    }
}
