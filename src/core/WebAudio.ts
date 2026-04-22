import { Decrypter } from './Decrypter';
import { Utils } from './Utils';

/**
 * The audio object of Web Audio API.
 */
export class WebAudio {
    // -------------------------------------------------------------------------
    // Static members
    // -------------------------------------------------------------------------
    static _masterVolume: number = 1;
    static _context: AudioContext | null = null;
    static _masterGainNode: GainNode | null = null;
    static _initialized: boolean = false;
    static _unlocked: boolean = false;
    static _canPlayOgg: string | boolean = false;
    static _canPlayM4a: string | boolean = false;

    static _standAlone: boolean = (function(top: any) {
        return !top.ResourceHandler;
    })(typeof window !== 'undefined' ? window : {});

    /**
     * Initializes the audio system.
     */
    static initialize(noAudio?: boolean): boolean {
        if (!this._initialized) {
            if (!noAudio) {
                this._createContext();
                this._detectCodecs();
                this._createMasterGainNode();
                this._setupEventHandlers();
            }
            this._initialized = true;
        }
        return !!this._context;
    }

    /**
     * Checks whether the browser can play ogg files.
     */
    static canPlayOgg(): boolean {
        if (!this._initialized) {
            this.initialize();
        }
        return !!this._canPlayOgg;
    }

    /**
     * Checks whether the browser can play m4a files.
     */
    static canPlayM4a(): boolean {
        if (!this._initialized) {
            this.initialize();
        }
        return !!this._canPlayM4a;
    }

    /**
     * Sets the master volume of all audio.
     */
    static setMasterVolume(value: number): void {
        this._masterVolume = value;
        if (this._masterGainNode) {
            this._masterGainNode.gain.setValueAtTime(this._masterVolume, this._context!.currentTime);
        }
    }

    static _createContext(): void {
        try {
            if (typeof AudioContext !== 'undefined') {
                this._context = new AudioContext();
            } else if (typeof (window as any).webkitAudioContext !== 'undefined') {
                this._context = new (window as any).webkitAudioContext();
            }
        } catch (e) {
            this._context = null;
        }
    }

    static _detectCodecs(): void {
        const audio = document.createElement('audio');
        if (audio.canPlayType) {
            this._canPlayOgg = audio.canPlayType('audio/ogg');
            this._canPlayM4a = audio.canPlayType('audio/mp4');
        }
    }

    static _createMasterGainNode(): void {
        const context = WebAudio._context;
        if (context) {
            this._masterGainNode = context.createGain();
            this._masterGainNode.gain.setValueAtTime(this._masterVolume, context.currentTime);
            this._masterGainNode.connect(context.destination);
        }
    }

    static _setupEventHandlers(): void {
        const resumeHandler = function() {
            const context = WebAudio._context;
            if (context && context.state === 'suspended' && typeof context.resume === 'function') {
                context.resume().then(function() {
                    WebAudio._onTouchStart();
                });
            } else {
                WebAudio._onTouchStart();
            }
        };
        document.addEventListener('keydown', resumeHandler);
        document.addEventListener('mousedown', resumeHandler);
        document.addEventListener('touchend', resumeHandler);
        document.addEventListener('touchstart', this._onTouchStart.bind(this));
        document.addEventListener('visibilitychange', this._onVisibilityChange.bind(this));
    }

    static _onTouchStart(): void {
        const context = WebAudio._context;
        if (context && !this._unlocked) {
            // Unlock Web Audio on iOS
            const node = context.createBufferSource();
            node.start(0);
            this._unlocked = true;
        }
    }

    static _onVisibilityChange(): void {
        if (document.visibilityState === 'hidden') {
            this._onHide();
        } else {
            this._onShow();
        }
    }

    static _onHide(): void {
        if (this._shouldMuteOnHide()) {
            this._fadeOut(1);
        }
    }

    static _onShow(): void {
        if (this._shouldMuteOnHide()) {
            this._fadeIn(0.5);
        }
    }

    static _shouldMuteOnHide(): boolean {
        return Utils.isMobileDevice();
    }

    static _fadeIn(duration: number): void {
        if (this._masterGainNode) {
            const gain = this._masterGainNode.gain;
            const currentTime = WebAudio._context!.currentTime;
            gain.setValueAtTime(0, currentTime);
            gain.linearRampToValueAtTime(this._masterVolume, currentTime + duration);
        }
    }

    static _fadeOut(duration: number): void {
        if (this._masterGainNode) {
            const gain = this._masterGainNode.gain;
            const currentTime = WebAudio._context!.currentTime;
            gain.setValueAtTime(this._masterVolume, currentTime);
            gain.linearRampToValueAtTime(0, currentTime + duration);
        }
    }

    // -------------------------------------------------------------------------
    // Instance members
    // -------------------------------------------------------------------------
    _url: string = '';
    _buffer: AudioBuffer | null = null;
    _sourceNode: AudioBufferSourceNode | null = null;
    _gainNode: GainNode | null = null;
    _pannerNode: PannerNode | null = null;
    _totalTime: number = 0;
    _sampleRate: number = 0;
    _loopStart: number = 0;
    _loopLength: number = 0;
    _startTime: number = 0;
    _volume: number = 1;
    _pitch: number = 1;
    _pan: number = 0;
    _endTimer: ReturnType<typeof setTimeout> | null = null;
    _loadListeners: Array<() => void> = [];
    _stopListeners: Array<() => void> = [];
    _hasError: boolean = false;
    _autoPlay: boolean = false;
    _loader: (() => void) | null = null;

    constructor(url?: string) {
        if (!WebAudio._initialized) {
            WebAudio.initialize();
        }
        this.clear();

        if (!WebAudio._standAlone) {
            this._loader = (window as any).ResourceHandler.createLoader(url ?? '', this._load.bind(this, url ?? ''), () => {
                this._hasError = true;
            });
        }
        if (url !== undefined) {
            this._load(url);
            this._url = url;
        }
    }

    /**
     * Clears the audio data.
     */
    clear(): void {
        this.stop();
        this._buffer = null;
        this._sourceNode = null;
        this._gainNode = null;
        this._pannerNode = null;
        this._totalTime = 0;
        this._sampleRate = 0;
        this._loopStart = 0;
        this._loopLength = 0;
        this._startTime = 0;
        this._volume = 1;
        this._pitch = 1;
        this._pan = 0;
        this._endTimer = null;
        this._loadListeners = [];
        this._stopListeners = [];
        this._hasError = false;
        this._autoPlay = false;
    }

    get url(): string {
        return this._url;
    }

    get volume(): number {
        return this._volume;
    }
    set volume(value: number) {
        this._volume = value;
        if (this._gainNode) {
            this._gainNode.gain.setValueAtTime(this._volume, WebAudio._context!.currentTime);
        }
    }

    get pitch(): number {
        return this._pitch;
    }
    set pitch(value: number) {
        if (this._pitch !== value) {
            this._pitch = value;
            if (this.isPlaying()) {
                this.play(this._sourceNode!.loop, 0);
            }
        }
    }

    get pan(): number {
        return this._pan;
    }
    set pan(value: number) {
        this._pan = value;
        this._updatePanner();
    }

    /**
     * Checks whether the audio data is ready to play.
     */
    isReady(): boolean {
        return !!this._buffer;
    }

    /**
     * Checks whether a loading error has occurred.
     */
    isError(): boolean {
        return this._hasError;
    }

    /**
     * Checks whether the audio is playing.
     */
    isPlaying(): boolean {
        return !!this._sourceNode;
    }

    /**
     * Plays the audio.
     */
    play(loop: boolean, offset?: number): void {
        if (this.isReady()) {
            offset = offset || 0;
            this._startPlaying(loop, offset);
        } else if (WebAudio._context) {
            this._autoPlay = true;
            this.addLoadListener(() => {
                if (this._autoPlay) {
                    this.play(loop, offset);
                }
            });
        }
    }

    /**
     * Stops the audio.
     */
    stop(): void {
        this._autoPlay = false;
        this._removeEndTimer();
        this._removeNodes();
        if (this._stopListeners) {
            while (this._stopListeners.length > 0) {
                const listener = this._stopListeners.shift()!;
                listener();
            }
        }
    }

    /**
     * Performs the audio fade-in.
     */
    fadeIn(duration: number): void {
        if (this.isReady()) {
            if (this._gainNode) {
                const gain = this._gainNode.gain;
                const currentTime = WebAudio._context!.currentTime;
                gain.setValueAtTime(0, currentTime);
                gain.linearRampToValueAtTime(this._volume, currentTime + duration);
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
    fadeOut(duration: number): void {
        if (this._gainNode) {
            const gain = this._gainNode.gain;
            const currentTime = WebAudio._context!.currentTime;
            gain.setValueAtTime(this._volume, currentTime);
            gain.linearRampToValueAtTime(0, currentTime + duration);
        }
        this._autoPlay = false;
    }

    /**
     * Gets the seek position of the audio.
     */
    seek(): number {
        if (WebAudio._context) {
            let pos = (WebAudio._context.currentTime - this._startTime) * this._pitch;
            if (this._loopLength > 0) {
                while (pos >= this._loopStart + this._loopLength) {
                    pos -= this._loopLength;
                }
            }
            return pos;
        } else {
            return 0;
        }
    }

    /**
     * Add a callback function that will be called when the audio data is loaded.
     */
    addLoadListener(listener: () => void): void {
        this._loadListeners.push(listener);
    }

    /**
     * Add a callback function that will be called when the playback is stopped.
     */
    addStopListener(listener: () => void): void {
        this._stopListeners.push(listener);
    }

    _load(url: string): void {
        if (WebAudio._context) {
            const xhr = new XMLHttpRequest();
            let loadUrl = url;
            if (Decrypter.hasEncryptedAudio) loadUrl = Decrypter.extToEncryptExt(url);
            xhr.open('GET', loadUrl);
            xhr.responseType = 'arraybuffer';
            xhr.onload = () => {
                if (xhr.status < 400) {
                    this._onXhrLoad(xhr);
                }
            };
            xhr.onerror = this._loader || (() => { this._hasError = true; });
            xhr.send();
        }
    }

    _onXhrLoad(xhr: XMLHttpRequest): void {
        let array: ArrayBuffer | null = xhr.response as ArrayBuffer;
        if (Decrypter.hasEncryptedAudio) array = Decrypter.decryptArrayBuffer(array as ArrayBuffer);
        this._readLoopComments(new Uint8Array(array!));
        WebAudio._context!.decodeAudioData(array!, (buffer) => {
            this._buffer = buffer;
            this._totalTime = buffer.duration;
            if (this._loopLength > 0 && this._sampleRate > 0) {
                this._loopStart /= this._sampleRate;
                this._loopLength /= this._sampleRate;
            } else {
                this._loopStart = 0;
                this._loopLength = this._totalTime;
            }
            this._onLoad();
        });
    }

    _startPlaying(loop: boolean, offset: number): void {
        if (this._loopLength > 0) {
            while (offset >= this._loopStart + this._loopLength) {
                offset -= this._loopLength;
            }
        }
        this._removeEndTimer();
        this._removeNodes();
        this._createNodes();
        this._connectNodes();
        this._sourceNode!.loop = loop;
        this._sourceNode!.start(0, offset);
        this._startTime = WebAudio._context!.currentTime - offset / this._pitch;
        this._createEndTimer();
    }

    _createNodes(): void {
        const context = WebAudio._context!;
        this._sourceNode = context.createBufferSource();
        this._sourceNode.buffer = this._buffer;
        this._sourceNode.loopStart = this._loopStart;
        this._sourceNode.loopEnd = this._loopStart + this._loopLength;
        this._sourceNode.playbackRate.setValueAtTime(this._pitch, context.currentTime);
        this._gainNode = context.createGain();
        this._gainNode.gain.setValueAtTime(this._volume, context.currentTime);
        this._pannerNode = context.createPanner();
        this._pannerNode.panningModel = 'equalpower';
        this._updatePanner();
    }

    _connectNodes(): void {
        this._sourceNode!.connect(this._gainNode!);
        this._gainNode!.connect(this._pannerNode!);
        this._pannerNode!.connect(WebAudio._masterGainNode!);
    }

    _removeNodes(): void {
        if (this._sourceNode) {
            this._sourceNode.stop(0);
            this._sourceNode = null;
            this._gainNode = null;
            this._pannerNode = null;
        }
    }

    _createEndTimer(): void {
        if (this._sourceNode && !this._sourceNode.loop) {
            const endTime = this._startTime + this._totalTime / this._pitch;
            const delay = endTime - WebAudio._context!.currentTime;
            this._endTimer = setTimeout(() => {
                this.stop();
            }, delay * 1000);
        }
    }

    _removeEndTimer(): void {
        if (this._endTimer) {
            clearTimeout(this._endTimer);
            this._endTimer = null;
        }
    }

    _updatePanner(): void {
        if (this._pannerNode) {
            const x = this._pan;
            const z = 1 - Math.abs(x);
            this._pannerNode.setPosition(x, 0, z);
        }
    }

    _onLoad(): void {
        while (this._loadListeners.length > 0) {
            const listener = this._loadListeners.shift()!;
            listener();
        }
    }

    _readLoopComments(array: Uint8Array): void {
        this._readOgg(array);
        this._readMp4(array);
    }

    _readOgg(array: Uint8Array): void {
        let index = 0;
        while (index < array.length) {
            if (this._readFourCharacters(array, index) === 'OggS') {
                index += 26;
                let vorbisHeaderFound = false;
                const numSegments = array[index++];
                const segments: number[] = [];
                for (let i = 0; i < numSegments; i++) {
                    segments.push(array[index++]);
                }
                for (let i = 0; i < numSegments; i++) {
                    if (this._readFourCharacters(array, index + 1) === 'vorb') {
                        const headerType = array[index];
                        if (headerType === 1) {
                            this._sampleRate = this._readLittleEndian(array, index + 12);
                        } else if (headerType === 3) {
                            let size = 0;
                            for (; i < numSegments; i++) {
                                size += segments[i];
                                if (segments[i] < 255) {
                                    break;
                                }
                            }
                            this._readMetaData(array, index, size);
                        }
                        vorbisHeaderFound = true;
                    }
                    index += segments[i];
                }
                if (!vorbisHeaderFound) {
                    break;
                }
            } else {
                break;
            }
        }
    }

    _readMp4(array: Uint8Array): void {
        if (this._readFourCharacters(array, 4) === 'ftyp') {
            let index = 0;
            while (index < array.length) {
                const size = this._readBigEndian(array, index);
                const name = this._readFourCharacters(array, index + 4);
                if (name === 'moov') {
                    index += 8;
                } else {
                    if (name === 'mvhd') {
                        this._sampleRate = this._readBigEndian(array, index + 20);
                    }
                    if (name === 'udta' || name === 'meta') {
                        this._readMetaData(array, index, size);
                    }
                    index += size;
                    if (size <= 1) {
                        break;
                    }
                }
            }
        }
    }

    _readMetaData(array: Uint8Array, index: number, size: number): void {
        for (let i = index; i < index + size - 10; i++) {
            if (this._readFourCharacters(array, i) === 'LOOP') {
                let text = '';
                while (array[i] > 0) {
                    text += String.fromCharCode(array[i++]);
                }
                if (text.match(/LOOPSTART=([0-9]+)/)) {
                    this._loopStart = parseInt(RegExp.$1);
                }
                if (text.match(/LOOPLENGTH=([0-9]+)/)) {
                    this._loopLength = parseInt(RegExp.$1);
                }
                if (text === 'LOOPSTART' || text === 'LOOPLENGTH') {
                    let text2 = '';
                    i += 16;
                    while (array[i] > 0) {
                        text2 += String.fromCharCode(array[i++]);
                    }
                    if (text === 'LOOPSTART') {
                        this._loopStart = parseInt(text2);
                    } else {
                        this._loopLength = parseInt(text2);
                    }
                }
            }
        }
    }

    _readLittleEndian(array: Uint8Array, index: number): number {
        return (array[index + 3] * 0x1000000 + array[index + 2] * 0x10000 +
                array[index + 1] * 0x100 + array[index + 0]);
    }

    _readBigEndian(array: Uint8Array, index: number): number {
        return (array[index + 0] * 0x1000000 + array[index + 1] * 0x10000 +
                array[index + 2] * 0x100 + array[index + 3]);
    }

    _readFourCharacters(array: Uint8Array, index: number): string {
        let string = '';
        for (let i = 0; i < 4; i++) {
            string += String.fromCharCode(array[index + i]);
        }
        return string;
    }
}
