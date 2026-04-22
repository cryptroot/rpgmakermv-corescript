interface QueueEntry {
    key: string;
    value: any;
}

export class RequestQueue {
    _queue: QueueEntry[];

    constructor() {
        this._queue = [];
    }

    enqueue(key: string, value: any): void {
        this._queue.push({ key, value });
    }

    update(): void {
        if (this._queue.length === 0) return;
        const top = this._queue[0];
        if (top.value.isRequestReady()) {
            this._queue.shift();
            if (this._queue.length !== 0) {
                this._queue[0].value.startRequest();
            }
        } else {
            top.value.startRequest();
        }
    }

    raisePriority(key: string): void {
        for (let n = 0; n < this._queue.length; n++) {
            const item = this._queue[n];
            if (item.key === key) {
                this._queue.splice(n, 1);
                this._queue.unshift(item);
                break;
            }
        }
    }

    clear(): void {
        this._queue.splice(0);
    }
}
