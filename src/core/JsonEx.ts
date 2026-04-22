/**
 * The static class that handles JSON with object information.
 */
export class JsonEx {
    static maxDepth = 100;
    private static _id = 1;

    /**
     * Class registry for ES module compatibility.
     * Replaces the original `window[value['@']]` lookup.
     */
    static classMap = new Map<string, new (...args: any[]) => any>();

    static registerClass(name: string, ctor: new (...args: any[]) => any): void {
        JsonEx.classMap.set(name, ctor);
    }

    constructor() {
        throw new Error('This is a static class');
    }

    private static _generateId(): number {
        return JsonEx._id++;
    }

    static stringify(object: any): string {
        const circular: any[][] = [];
        JsonEx._id = 1;
        const json = JSON.stringify(JsonEx._encode(object, circular, 0));
        JsonEx._cleanMetadata(object);
        JsonEx._restoreCircularReference(circular);
        return json;
    }

    private static _restoreCircularReference(circulars: any[][]): void {
        circulars.forEach(function (circular) {
            const key = circular[0];
            const value = circular[1];
            const content = circular[2];
            value[key] = content;
        });
    }

    static parse(json: string): any {
        const circular: any[][] = [];
        const registry: Record<number, any> = {};
        const contents = JsonEx._decode(JSON.parse(json), circular, registry);
        JsonEx._cleanMetadata(contents);
        JsonEx._linkCircularReference(contents, circular, registry);
        return contents;
    }

    private static _linkCircularReference(_contents: any, circulars: any[][], registry: Record<number, any>): void {
        circulars.forEach(function (circular) {
            const key = circular[0];
            const value = circular[1];
            const id = circular[2];
            value[key] = registry[id];
        });
    }

    private static _cleanMetadata(object: any): void {
        if (!object) return;
        delete object['@'];
        delete object['@c'];
        if (typeof object === 'object') {
            Object.keys(object).forEach(function (key) {
                const value = object[key];
                if (typeof value === 'object') {
                    JsonEx._cleanMetadata(value);
                }
            });
        }
    }

    static makeDeepCopy(object: any): any {
        return JsonEx.parse(JsonEx.stringify(object));
    }

    static _encode(value: any, circular: any[][], depth: number): any {
        depth = depth || 0;
        if (++depth >= JsonEx.maxDepth) {
            throw new Error('Object too deep');
        }
        const type = Object.prototype.toString.call(value);
        if (type === '[object Object]' || type === '[object Array]') {
            value['@c'] = JsonEx._generateId();

            const constructorName = JsonEx._getConstructorName(value);
            if (constructorName !== 'Object' && constructorName !== 'Array') {
                value['@'] = constructorName;
            }
            for (const key in value) {
                if ((!value.hasOwnProperty || value.hasOwnProperty(key)) && !key.match(/^@./)) {
                    if (value[key] && typeof value[key] === 'object') {
                        if (value[key]['@c']) {
                            circular.push([key, value, value[key]]);
                            value[key] = { '@r': value[key]['@c'] };
                        } else {
                            value[key] = JsonEx._encode(value[key], circular, depth + 1);
                            if (value[key] instanceof Array) {
                                // wrap array
                                circular.push([key, value, value[key]]);
                                value[key] = {
                                    '@c': (value[key] as any)['@c'],
                                    '@a': value[key],
                                };
                            }
                        }
                    } else {
                        value[key] = JsonEx._encode(value[key], circular, depth + 1);
                    }
                }
            }
        }
        depth--;
        return value;
    }

    static _decode(value: any, circular: any[][], registry: Record<number, any>): any {
        const type = Object.prototype.toString.call(value);
        if (type === '[object Object]' || type === '[object Array]') {
            registry[value['@c']] = value;

            if (value['@'] === null) {
                value = JsonEx._resetPrototype(value, null);
            } else if (value['@']) {
                // Check class registry first, then fall back to window
                const constructor = JsonEx.classMap.get(value['@']) || (window as any)[value['@']];
                if (constructor) {
                    value = JsonEx._resetPrototype(value, constructor.prototype);
                }
            }
            for (const key in value) {
                if (!value.hasOwnProperty || value.hasOwnProperty(key)) {
                    if (value[key] && value[key]['@a']) {
                        // object is array wrapper
                        const body = value[key]['@a'];
                        body['@c'] = value[key]['@c'];
                        value[key] = body;
                    }
                    if (value[key] && value[key]['@r']) {
                        // object is reference
                        circular.push([key, value, value[key]['@r']]);
                    }
                    value[key] = JsonEx._decode(value[key], circular, registry);
                }
            }
        }
        return value;
    }

    private static _getConstructorName(value: any): string | null {
        if (!value.constructor) {
            return null;
        }
        let name = value.constructor.name;
        if (name === undefined) {
            const func = /^\s*function\s*([A-Za-z0-9_$]*)/;
            name = func.exec(value.constructor)![1];
        }
        return name;
    }

    static _resetPrototype(value: any, prototype: any): any {
        if (Object.setPrototypeOf !== undefined) {
            Object.setPrototypeOf(value, prototype);
        } else if ('__proto__' in value) {
            value.__proto__ = prototype;
        } else {
            const newValue = Object.create(prototype);
            for (const key in value) {
                if (value.hasOwnProperty(key)) {
                    newValue[key] = value[key];
                }
            }
            value = newValue;
        }
        return value;
    }
}
