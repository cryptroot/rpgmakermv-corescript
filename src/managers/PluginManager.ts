//-----------------------------------------------------------------------------
// PluginManager
//
// The static class that manages the plugins.

import type { PluginSettings } from '../types/managers';

export class PluginManager {
    static _path: string = 'js/plugins/';
    static _scripts: string[] = [];
    static _errorUrls: string[] = [];
    static _parameters: Record<string, Record<string, string>> = {};

    static setup(plugins: PluginSettings[]): void {
        plugins.forEach(function(this: typeof PluginManager, plugin) {
            if (plugin.status && !this._scripts.includes(plugin.name)) {
                this.setParameters(plugin.name, plugin.parameters);
                this.loadScript(plugin.name + '.js');
                this._scripts.push(plugin.name);
            }
        }, this);
    }

    static checkErrors(): void {
        const url = this._errorUrls.shift();
        if (url) {
            throw new Error('Failed to load: ' + url);
        }
    }

    static parameters(name: string): Record<string, string> {
        return this._parameters[name.toLowerCase()] || {};
    }

    static setParameters(name: string, parameters: Record<string, string>): void {
        this._parameters[name.toLowerCase()] = parameters;
    }

    static loadScript(name: string): void {
        const url = this._path + name;
        const script = document.createElement('script');
        script.type = 'text/javascript';
        script.src = url;
        script.async = false;
        script.onerror = this.onError.bind(this);
        (script as any)._url = url;
        document.body.appendChild(script);
    }

    static onError(e: any): void {
        this._errorUrls.push((e.target as any)._url);
    }
}
