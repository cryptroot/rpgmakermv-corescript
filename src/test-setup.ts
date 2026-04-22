// Global test setup for vitest + jsdom
// This file is referenced by vitest.config.ts setupFiles.
// Add any global mocks, polyfills, or test utilities here.

// Ensure PIXI is available as a global stub in the test environment.
// The real PIXI library is a vendored browser script; in tests we provide
// a minimal stub so classes that extend PIXI types can be instantiated.
(globalThis as Record<string, unknown>).PIXI = {
  Point: class Point {
    constructor(public x = 0, public y = 0) {}
  },
  Rectangle: class Rectangle {
    constructor(public x = 0, public y = 0, public width = 0, public height = 0) {}
  },
  Sprite: class Sprite {
    children: unknown[] = [];
    addChild(...args: unknown[]) { this.children.push(...args); return args[0]; }
    removeChild(child: unknown) { const i = this.children.indexOf(child); if (i >= 0) this.children.splice(i, 1); }
    destroy() {}
  },
  Container: class Container {
    children: unknown[] = [];
    addChild(...args: unknown[]) { this.children.push(...args); return args[0]; }
    removeChild(child: unknown) { const i = this.children.indexOf(child); if (i >= 0) this.children.splice(i, 1); }
    destroy() {}
  },
  filters: {
    ColorMatrixFilter: class ColorMatrixFilter {
      matrix: number[] = [];
    },
  },
  extras: {
    PictureTilingSprite: class PictureTilingSprite {
      children: unknown[] = [];
    },
  },
};
