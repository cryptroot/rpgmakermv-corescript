/**
 * The static class that handles HTML5 Audio.
 */
export class Html5Audio {
    constructor() {
        throw new Error('This is a static class');
    }

    static _initialized: boolean = false;
    static _unlocked: boolean = false;
    static _audioElement: HTMLAudioElement | null = null;
    static _gainTweenInterval: ReturnType<typeof setInterval> | null = null;
    static _tweenGain: number = 0;
    static _tweenTargetGain: number = 0;
    static _tweenGainStep: number = 0;
    static _staticSePath: string | null = null;
    static _url: string = '';
    static _volume: number = 1;
    static _loadListeners: Array<() => void> = [];
    static _hasError: boolean = false;
    static _autoPlay: boolean = false;
    static _isLoading: boolean = false;
    static _buffered: boolean = false;
    static _tweenInterval: ReturnType<typeof setInterval> | null = null;

    /**
     * Sets up the Html5 Audio.
     */
    static setup(url: string): void {
        if (!this._initialized) {
            this.initialize();
        }
        this.clear();

        if ((window as any).Decrypter && (window as any).Decrypter.hasEncryptedAudio && this._audioElement && this._audioElement.src) {
            window.URL.revokeObjectURL(this._audioElement.src);
        }
        this._url = url;
    }

    /**
     * Initializes the audio system.
     */
    static initialize(): boolean {
        if (!this._initialized) {
            if (!this._audioElement) {
                try {
                    this._audioElement = new Audio();
                } catch (e) {
                    this._audioElement = null;
                }
            }
            if (!!this._audioElement) this._setupEventHandlers();
            this._initialized = true;
        }
        return !!this._audioElement;
    }

    static _setupEventHandlers(): void {
        document.addEventListener('touchstart', this._onTouchStart.bind(this));
        document.addEventListener('visibilitychange', this._onVisibilityChange.bind(this));
        this._audioElement!.addEventListener('loadeddata', this._onLoadedData.bind(this));
        this._audioElement!.addEventListener('error', this._onError.bind(this));
        this._audioElement!.addEventListener('ended', this._onEnded.bind(this));
    }

    static _onTouchStart(): void {
        if (this._audioElement && !this._unlocked) {
            if (this._isLoading) {
                this._load(this._url);
                this._unlocked = true;
            } else {
                if (this._staticSePath) {
                    this._audioElement.src = this._staticSePath;
                    this._audioElement.volume = 0;
                    this._audioElement.loop = false;
                    this._audioElement.play();
                    this._unlocked = true;
                }
            }
        }
    }

    static _onVisibilityChange(): void {
        if (document.visibilityState === 'hidden') {
            this._onHide();
        } else {
            this._onShow();
        }
    }

    static _onLoadedData(): void {
        this._buffered = true;
        if (this._unlocked) this._onLoad();
    }

    static _onError(): void {
        this._hasError = true;
    }

    static _onEnded(): void {
        if (!this._audioElement!.loop) {
            this.stop();
        }
    }

    static _onHide(): void {
        this._audioElement!.volume = 0;
        this._tweenGain = 0;
    }

    static _onShow(): void {
        this.fadeIn(0.5);
    }

    /**
     * Clears the audio data.
     */
    static clear(): void {
        this.stop();
        this._volume = 1;
        this._loadListeners = [];
        this._hasError = false;
        this._autoPlay = false;
        this._isLoading = false;
        this._buffered = false;
    }

    /**
     * Set the URL of static se.
     */
    static setStaticSe(url: string): void {
        if (!this._initialized) {
            this.initialize();
            this.clear();
        }
        this._staticSePath = url;
    }

    static get url(): string {
        return Html5Audio._url;
    }

    static get volume(): number {
        return Html5Audio._volume;
    }
    static set volume(value: number) {
        Html5Audio._volume = value;
        if (Html5Audio._audioElement) {
            Html5Audio._audioElement.volume = Html5Audio._volume;
        }
    }

    /**
     * Checks whether the audio data is ready to play.
     */
    static isReady(): boolean {
        return this._buffered;
    }

    /**
     * Checks whether a loading error has occurred.
     */
    static isError(): boolean {
        return this._hasError;
    }

    /**
     * Checks whether the audio is playing.
     */
    static isPlaying(): boolean {
        return !this._audioElement!.paused;
    }

    /**
     * Plays the audio.
     */
    static play(loop: boolean, offset?: number): void {
        if (this.isReady()) {
            offset = offset || 0;
            this._startPlaying(loop, offset);
        } else if (Html5Audio._audioElement) {
            this._autoPlay = true;
            this.addLoadListener(() => {
                if (this._autoPlay) {
                    this.play(loop, offset);
                    if (this._gainTweenInterval) {
                        clearInterval(this._gainTweenInterval);
                        this._gainTweenInterval = null;
                    }
                }
            });
            if (!this._isLoading) this._load(this._url);
        }
    }

    /**
     * Stops the audio.
     */
    static stop(): void {
        if (this._audioElement) this._audioElement.pause();
        this._autoPlay = false;
        if (this._tweenInterval) {
            clearInterval(this._tweenInterval);
            this._tweenInterval = null;
            this._audioElement!.volume = 0;
        }
    }

    /**
     * Performs the audio fade-in.
     */
    static fadeIn(duration: number): void {
        if (this.isReady()) {
            if (this._audioElement) {
                this._tweenTargetGain = this._volume;
                this._tweenGain = 0;
                this._startGainTween(duration);
            }
        } else if (this._autoPlay) {
            this.addLoadListener(() => {
                this.fadeIn(duration);
            });
        }
    }

    /**
     * Performs the audio fade-out.
     */
    static fadeOut(duration: number): void {
        if (this._audioElement) {
            this._tweenTargetGain = 0;
            this._tweenGain = this._volume;
            this._startGainTween(duration);
        }
    }

    /**
     * Gets the seek position of the audio.
     */
    static seek(): number {
        if (this._audioElement) {
            return this._audioElement.currentTime;
        } else {
            return 0;
        }
    }

    /**
     * Add a callback function that will be called when the audio data is loaded.
     */
    static addLoadListener(listener: () => void): void {
        this._loadListeners.push(listener);
    }

    static _load(url: string): void {
        if (this._audioElement) {
            this._isLoading = true;
            this._audioElement.src = url;
            this._audioElement.load();
        }
    }

    static _startPlaying(loop: boolean, offset: number): void {
        this._audioElement!.loop = loop;
        if (this._gainTweenInterval) {
            clearInterval(this._gainTweenInterval);
            this._gainTweenInterval = null;
        }
        if (this._audioElement) {
            this._audioElement.volume = this._volume;
            this._audioElement.currentTime = offset;
            this._audioElement.play();
        }
    }

    static _onLoad(): void {
        this._isLoading = false;
        while (this._loadListeners.length > 0) {
            const listener = this._loadListeners.shift()!;
            listener();
        }
    }

    static _startGainTween(duration: number): void {
        this._audioElement!.volume = this._tweenGain;
        if (this._gainTweenInterval) {
            clearInterval(this._gainTweenInterval);
            this._gainTweenInterval = null;
        }
        this._tweenGainStep = (this._tweenTargetGain - this._tweenGain) / (60 * duration);
        this._gainTweenInterval = setInterval(function() {
            Html5Audio._applyTweenValue(Html5Audio._tweenTargetGain);
        }, 1000 / 60);
    }

    static _applyTweenValue(volume: number): void {
        Html5Audio._tweenGain += Html5Audio._tweenGainStep;
        if (Html5Audio._tweenGain < 0 && Html5Audio._tweenGainStep < 0) {
            Html5Audio._tweenGain = 0;
        } else if (Html5Audio._tweenGain > volume && Html5Audio._tweenGainStep > 0) {
            Html5Audio._tweenGain = volume;
        }

        if (Math.abs(Html5Audio._tweenTargetGain - Html5Audio._tweenGain) < 0.01) {
            Html5Audio._tweenGain = Html5Audio._tweenTargetGain;
            clearInterval(Html5Audio._gainTweenInterval!);
            Html5Audio._gainTweenInterval = null;
        }

        Html5Audio._audioElement!.volume = Html5Audio._tweenGain;
    }
}
