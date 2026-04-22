/**
 * Shared type interfaces for the managers module.
 */

/** Audio object structure used by AudioManager for BGM/BGS/ME/SE. */
export interface AudioObject {
    name: string;
    volume: number;
    pitch: number;
    pan?: number;
    pos?: number;
}

/** Plugin entry from the $plugins array injected by the RPG Maker editor. */
export interface PluginSettings {
    name: string;
    status: boolean;
    description: string;
    parameters: Record<string, string>;
}
