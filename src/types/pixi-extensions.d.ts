/**
 * Minimal type declarations for the custom PIXI plugin libraries vendored in
 * js/libs/. These are hand-written to cover only the APIs actually used by the
 * RPG Maker MV corescript. They are NOT complete type definitions.
 *
 * Libraries declared here:
 *   - pixi-tilemap  (PIXI.tilemap namespace)
 *   - pixi-picture  (PIXI.extras.PictureTilingSprite)
 *
 * The main pixi.js v4 types come from @types/pixi.js.
 */

/// <reference types="pixi.js" />

declare namespace PIXI {
  namespace tilemap {
    class SquareTilemap extends PIXI.Container {
      constructor(baseTexture: PIXI.BaseTexture);
      clear(): void;
      addRect(
        textureIndex: number,
        u: number,
        v: number,
        x: number,
        y: number,
        tileWidth: number,
        tileHeight: number,
      ): void;
      renderWebGL(renderer: PIXI.WebGLRenderer): void;
      renderCanvas(renderer: PIXI.CanvasRenderer): void;
    }

    class CompositeRectTileLayer extends PIXI.Container {
      constructor(zIndex?: number, bitmaps?: PIXI.BaseTexture[], texPerChild?: number);
      clear(): void;
      addRect(
        textureIndex: number,
        u: number,
        v: number,
        x: number,
        y: number,
        tileWidth: number,
        tileHeight: number,
        animX?: number,
        animY?: number,
      ): boolean;
      setBitmaps(bitmaps: PIXI.BaseTexture[]): void;
      renderWebGL(renderer: PIXI.WebGLRenderer): void;
    }

    class RectTileLayer extends PIXI.Container {
      constructor(zIndex: number, texture: PIXI.BaseTexture);
      clear(): void;
      addRect(
        textureIndex: number,
        u: number,
        v: number,
        x: number,
        y: number,
        tileWidth: number,
        tileHeight: number,
      ): void;
    }

    /** Global WebGL tilemap renderer settings. */
    const TileRenderer: {
      SCALE_MODE: number;
      /**
       * Pre-renders common tilemap textures into the GPU atlas.
       */
      renderer: PIXI.WebGLRenderer | null;
    };
  }

  namespace extras {
    /**
     * pixi-picture overrides PictureTilingSprite to support custom blend modes
     * and filters required for RPG Maker picture objects.
     */
    class PictureTilingSprite extends PIXI.extras.TilingSprite {
      constructor(texture: PIXI.Texture, width?: number, height?: number);
      blendMode: number;
      shader: PIXI.Filter<{}> | null;
    }
  }
}
