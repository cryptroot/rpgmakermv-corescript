/**
 * The static class that monitors the progress of resource loading.
 *
 * TODO(phase-3): properly hook ImageManager/AudioManager once converted.
 */
export class ProgressWatcher {
    private static _countLoading = 0;
    private static _countLoaded = 0;
    private static _progressListener: ((loaded: number, loading: number) => void) | null = null;

    constructor() {
        throw new Error('This is a static class');
    }

    static initialize(): void {
        ProgressWatcher.clearProgress();
        // TODO(phase-3): import ImageManager and AudioManager properly
        (window as any).ImageManager?.setCreationHook(ProgressWatcher._bitmapListener.bind(ProgressWatcher));
        (window as any).AudioManager?.setCreationHook(ProgressWatcher._audioListener.bind(ProgressWatcher));
    }

    static _bitmapListener(bitmap: any): void {
        ProgressWatcher._countLoading++;
        bitmap.addLoadListener(() => {
            ProgressWatcher._countLoaded++;
            if (ProgressWatcher._progressListener) {
                ProgressWatcher._progressListener(ProgressWatcher._countLoaded, ProgressWatcher._countLoading);
            }
        });
    }

    static _audioListener(audio: any): void {
        ProgressWatcher._countLoading++;
        audio.addLoadListener(() => {
            ProgressWatcher._countLoaded++;
            if (ProgressWatcher._progressListener) {
                ProgressWatcher._progressListener(ProgressWatcher._countLoaded, ProgressWatcher._countLoading);
            }
        });
    }

    static setProgressListener(progressListener: (loaded: number, loading: number) => void): void {
        ProgressWatcher._progressListener = progressListener;
    }

    static clearProgress(): void {
        ProgressWatcher._countLoading = 0;
        ProgressWatcher._countLoaded = 0;
    }

    static truncateProgress(): void {
        if (ProgressWatcher._countLoaded) {
            ProgressWatcher._countLoading -= ProgressWatcher._countLoaded;
            ProgressWatcher._countLoaded = 0;
        }
    }
}
