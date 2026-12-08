/**
 * An AssetPack is built IN THE BROWSER from files the player owns (e.g. an ASL/Squad Leader
 * VASSAL module). It lives only in memory / IndexedDB on the player's machine and is never uploaded.
 */
export interface CounterArt { id: string; name: string; frontImage: Blob; backImage?: Blob; }
export interface BoardArt {
  id: string; image: Blob;
  hex: { dx: number; dy: number; x0: number; y0: number; sideways: boolean }; // grid alignment
}
export interface AssetPack { source: string; counters: CounterArt[]; boards: BoardArt[]; }

/** Maps art to engine units, e.g. "German 4-6-7 squad" -> counter id. Editable in-app, saved locally. */
export type UnitArtMap = Record<string, string>;

export interface AssetImporter {
  readonly name: string;
  canImport(file: File): boolean;
  import(file: File): Promise<AssetPack>;
}
