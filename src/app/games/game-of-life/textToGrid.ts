import { type Grid } from "./engine";

const ALPHA_THRESHOLD = 128;
const HORIZONTAL_MARGIN_RATIO = 0.92;
const MAX_FONT_SIZE_RATIO = 0.8;
const MIN_FONT_SIZE = 4;

// Rasterizes text onto an offscreen canvas sized exactly cols x rows (one
// pixel per grid cell), then reads back which pixels got painted to decide
// which cells should start alive. Font size auto-shrinks so each line fits
// within the grid width. Multi-word text is split one word per row, each
// row getting an equal share of the grid height.
export function textToGrid(grid: Grid, text: string): Grid {
  const { cols, rows } = grid;
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines = words.length > 1 ? words : [text];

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
  const lineHeight = rows / lines.length;

  lines.forEach((line, i) => {
    let fontSize = lineHeight * MAX_FONT_SIZE_RATIO;
    ctx.font = `bold ${fontSize}px sans-serif`;
    const textWidth = ctx.measureText(line).width;
    if (textWidth > maxWidth) {
      fontSize = Math.max(MIN_FONT_SIZE, fontSize * (maxWidth / textWidth));
      ctx.font = `bold ${fontSize}px sans-serif`;
    }
    const centerY = lineHeight * i + lineHeight / 2;
    ctx.fillText(line, cols / 2, centerY + 1);
  });

  const { data } = ctx.getImageData(0, 0, cols, rows);
  const cells = new Uint8Array(cols * rows);
  for (let i = 0; i < cells.length; i++) {
    cells[i] = data[i * 4 + 3] > ALPHA_THRESHOLD ? 1 : 0;
  }
  return { ...grid, cells };
}
