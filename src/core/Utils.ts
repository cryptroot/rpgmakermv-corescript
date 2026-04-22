/**
 * The static class that defines utility methods.
 */
export class Utils {
    static readonly RPGMAKER_NAME = 'MV';
    static readonly RPGMAKER_VERSION = '1.6.1';
    static readonly RPGMAKER_ENGINE = 'community-1.3b';

    private static _id = 1;
    private static _supportPassiveEvent: boolean | null = null;

    constructor() {
        throw new Error('This is a static class');
    }

    static isOptionValid(name: string): boolean {
        if (location.search.slice(1).split('&').includes(name)) {
            return true;
        }
        if (
            typeof (window as any).nw !== 'undefined' &&
            (window as any).nw.App.argv.length > 0 &&
            (window as any).nw.App.argv[0].split('&').includes(name)
        ) {
            return true;
        }
        return false;
    }

    static isNwjs(): boolean {
        return typeof (globalThis as any).require === 'function' && typeof (globalThis as any).process === 'object';
    }

    static isMobileDevice(): boolean {
        const r = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
        return !!navigator.userAgent.match(r);
    }

    static isMobileSafari(): boolean {
        const agent = navigator.userAgent;
        return !!(
            agent.match(/iPhone|iPad|iPod/) &&
            agent.match(/AppleWebKit/) &&
            !agent.match('CriOS')
        );
    }

    static isAndroidChrome(): boolean {
        const agent = navigator.userAgent;
        return !!(agent.match(/Android/) && agent.match(/Chrome/));
    }

    static canReadGameFiles(): boolean {
        const scripts = document.getElementsByTagName('script');
        const lastScript = scripts[scripts.length - 1];
        const xhr = new XMLHttpRequest();
        try {
            xhr.open('GET', lastScript.src);
            xhr.overrideMimeType('text/javascript');
            xhr.send();
            return true;
        } catch (e) {
            return false;
        }
    }

    static rgbToCssColor(r: number, g: number, b: number): string {
        r = Math.round(r);
        g = Math.round(g);
        b = Math.round(b);
        return 'rgb(' + r + ',' + g + ',' + b + ')';
    }

    static generateRuntimeId(): number {
        return Utils._id++;
    }

    static isSupportPassiveEvent(): boolean {
        if (typeof Utils._supportPassiveEvent === 'boolean') {
            return Utils._supportPassiveEvent;
        }
        let passive = false;
        const options = Object.defineProperty({}, 'passive', {
            get: function () {
                passive = true;
            },
        });
        window.addEventListener('test', null as any, options);
        Utils._supportPassiveEvent = passive;
        return passive;
    }
}
