export type Size = { width: number; height: number };
export const MAX_EDGE = 4096;
export const MAX_PIXELS = 12_000_000;

export function validOutput({ width, height }: Size) {
  return [width, height].every((n) => Number.isInteger(n) && n >= 64 && n <= MAX_EDGE)
    && width * height <= MAX_PIXELS;
}

// Compute a single source rectangle for both the scaled preview and export.
// 0–100 positions map to the full available travel, never outside the image.
export function sourceRect(input: Size, output: Size, x: number, y: number, zoom: number) {
  const scale = Math.min(input.width / output.width, input.height / output.height)
    / Math.max(1, zoom);
  const width = output.width * scale;
  const height = output.height * scale;
  const fraction = (n: number) => Math.max(0, Math.min(100, n)) / 100;
  return {
    x: Math.max(0, input.width - width) * fraction(x),
    y: Math.max(0, input.height - height) * fraction(y),
    width, height, enlarged: scale < 1,
  };
}
