import { Graphics } from './Graphics';

/**
 * The static class that handles resource loading.
 */
export class ResourceHandler {
    static _reloaders: Array<() => void> = [];
    static _defaultRetryInterval: number[] = [500, 1000, 3000];

    constructor() {
        throw new Error('This is a static class');
    }

    static createLoader(
        url: string,
        retryMethod: () => void,
        resignMethod?: (() => void) | null,
        retryInterval?: number[]
    ): () => void {
        retryInterval = retryInterval || ResourceHandler._defaultRetryInterval;
        const reloaders = ResourceHandler._reloaders;
        let retryCount = 0;
        return function () {
            if (retryCount < retryInterval!.length) {
                setTimeout(retryMethod, retryInterval![retryCount]);
                retryCount++;
            } else {
                if (resignMethod) {
                    resignMethod();
                }
                if (url) {
                    if (reloaders.length === 0) {
                        Graphics.printLoadingError(url);
                        // TODO(phase-3): SceneManager.stop()
                        (window as any).SceneManager?.stop();
                    }
                    reloaders.push(function () {
                        retryCount = 0;
                        retryMethod();
                    });
                }
            }
        };
    }

    static exists(): boolean {
        return ResourceHandler._reloaders.length > 0;
    }

    static retry(): void {
        if (ResourceHandler._reloaders.length > 0) {
            Graphics.eraseLoadingError();
            // TODO(phase-3): SceneManager.resume()
            (window as any).SceneManager?.resume();
            ResourceHandler._reloaders.forEach(function (reloader) {
                reloader();
            });
            ResourceHandler._reloaders.length = 0;
        }
    }
}
