import { type Grid } from "./engine";

const ALPHA_THRESHOLD = 128;
const HORIZONTAL_MARGIN_RATIO = 0.92;
const MAX_FONT_SIZE_RATIO = 0.8;
const MIN_FONT_SIZE = 4;

// Rasterizes text onto an offscreen canvas sized exactly cols x rows (one
// pixel per grid cell), then reads back which pixels got painted to decide
// which cells should start alive. Font size auto-shrinks so the text fits
// within the grid width.
export function textToGrid(grid: Grid, text: string): Grid {
  const { cols, rows } = grid;
  const offscreen = document.createElement("canvas");
  offscreen.width = cols;
  offscreen.height = rows;
  const ctx = offscreen.getContext("2d");
  if (!ctx) return grid;

  ctx.clearRect(0, 0, cols, rows);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const maxWidth = cols * HORIZONTAL_MARGIN_RATIO;
  let fontSize = rows * MAX_FONT_SIZE_RATIO;
  ctx.font = `bold ${fontSize}px sans-serif`;
  const textWidth = ctx.measureText(text).width;
  if (textWidth > maxWidth) {
    fontSize = Math.max(MIN_FONT_SIZE, fontSize * (maxWidth / textWidth));
    ctx.font = `bold ${fontSize}px sans-serif`;
  }

  ctx.fillText(text, cols / 2, rows / 2 + 1);

  const { data } = ctx.getImageData(0, 0, cols, rows);
  const cells = new Uint8Array(cols * rows);
  for (let i = 0; i < cells.length; i++) {
    cells[i] = data[i * 4 + 3] > ALPHA_THRESHOLD ? 1 : 0;
  }
  return { ...grid, cells };
}
