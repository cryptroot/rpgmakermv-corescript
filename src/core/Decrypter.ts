import { Bitmap } from './Bitmap';

/**
 * The static class that handles decryption of encrypted resources.
 */
export class Decrypter {
    static hasEncryptedImages = false;
    static hasEncryptedAudio = false;
    static _requestImgFile: any[] = [];
    static _headerlength = 16;
    static _xhrOk = 400;
    static _encryptionKey: string[] | string = '';
    static _ignoreList: string[] = ['img/system/Window.png'];
    static SIGNATURE = '5250474d56000000';
    static VER = '000301';
    static REMAIN = '0000000000';

    constructor() {
        throw new Error('This is a static class');
    }

    static checkImgIgnore(url: string): boolean {
        for (let cnt = 0; cnt < Decrypter._ignoreList.length; cnt++) {
            if (url === Decrypter._ignoreList[cnt]) return true;
        }
        return false;
    }

    static decryptImg(url: string, bitmap: any): void {
        url = Decrypter.extToEncryptExt(url);

        const requestFile = new XMLHttpRequest();
        requestFile.open('GET', url);
        requestFile.responseType = 'arraybuffer';
        requestFile.send();

        requestFile.onload = function (this: XMLHttpRequest) {
            if (this.status < Decrypter._xhrOk) {
                const arrayBuffer = Decrypter.decryptArrayBuffer(requestFile.response);
                bitmap._image.src = Decrypter.createBlobUrl(arrayBuffer);
                bitmap._image.addEventListener(
                    'load',
                    (bitmap._loadListener = Bitmap.prototype._onLoad.bind(bitmap))
                );
                bitmap._image.addEventListener(
                    'error',
                    (bitmap._errorListener = bitmap._loader || Bitmap.prototype._onError.bind(bitmap))
                );
            }
        };

        requestFile.onerror = function () {
            if (bitmap._loader) {
                bitmap._loader();
            } else {
                bitmap._onError();
            }
        };
    }

    static decryptHTML5Audio(url: string, bgm: any, pos: number): void {
        const requestFile = new XMLHttpRequest();
        requestFile.open('GET', url);
        requestFile.responseType = 'arraybuffer';
        requestFile.send();

        requestFile.onload = function (this: XMLHttpRequest) {
            if (this.status < Decrypter._xhrOk) {
                const arrayBuffer = Decrypter.decryptArrayBuffer(requestFile.response);
                const blobUrl = Decrypter.createBlobUrl(arrayBuffer);
                // TODO(phase-3): AudioManager.createDecryptBuffer(blobUrl, bgm, pos)
                (window as any).AudioManager?.createDecryptBuffer(blobUrl, bgm, pos);
            }
        };
    }

    static cutArrayHeader(arrayBuffer: ArrayBuffer, length: number): ArrayBuffer {
        return arrayBuffer.slice(length);
    }

    static decryptArrayBuffer(arrayBuffer: ArrayBuffer): ArrayBuffer | null {
        if (!arrayBuffer) return null;
        const header = new Uint8Array(arrayBuffer, 0, Decrypter._headerlength);

        let i: number;
        const ref = Decrypter.SIGNATURE + Decrypter.VER + Decrypter.REMAIN;
        const refBytes = new Uint8Array(16);
        for (i = 0; i < Decrypter._headerlength; i++) {
            refBytes[i] = parseInt('0x' + ref.substr(i * 2, 2), 16);
        }
        for (i = 0; i < Decrypter._headerlength; i++) {
            if (header[i] !== refBytes[i]) {
                throw new Error('Header is wrong');
            }
        }

        arrayBuffer = Decrypter.cutArrayHeader(arrayBuffer, Decrypter._headerlength);
        const view = new DataView(arrayBuffer);
        Decrypter.readEncryptionkey();
        if (arrayBuffer) {
            const byteArray = new Uint8Array(arrayBuffer);
            for (i = 0; i < Decrypter._headerlength; i++) {
                byteArray[i] = byteArray[i] ^ parseInt(Decrypter._encryptionKey[i], 16);
                view.setUint8(i, byteArray[i]);
            }
        }

        return arrayBuffer;
    }

    static createBlobUrl(arrayBuffer: ArrayBuffer | null): string {
        const blob = new Blob([arrayBuffer!]);
        return window.URL.createObjectURL(blob);
    }

    static extToEncryptExt(url: string): string {
        const ext = url.split('.').pop()!;
        let encryptedExt: string;

        if (ext === 'ogg') encryptedExt = '.rpgmvo';
        else if (ext === 'm4a') encryptedExt = '.rpgmvm';
        else if (ext === 'png') encryptedExt = '.rpgmvp';
        else encryptedExt = ext;

        return url.slice(0, url.lastIndexOf(ext) - 1) + encryptedExt;
    }

    static readEncryptionkey(): void {
        Decrypter._encryptionKey = $dataSystem.encryptionKey
            .split(/(.{2})/)
            .filter(Boolean);
    }
}
