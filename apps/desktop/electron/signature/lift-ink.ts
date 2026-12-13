// takes a photo or scan of a signature on paper and keeps only the ink:
// the paper becomes see-through, so the signature sits cleanly on the
// transcript's signature line. it all runs on this computer.
//
// paper in a photo is never one even white: there are shadows and the
// light falls off at the edges. so each pixel is compared with the
// average brightness around it, not with white. ink is clearly darker
// than its surroundings; paper, however shaded, is about the same.

export type Pixels = {
  readonly width: number;
  readonly height: number;
  // four bytes a pixel, the last one alpha. the first three may be rgb or
  // bgr: the brightness below treats red and blue the same, and the
  // colour is kept as it was, so the order doesn't matter.
  readonly data: Uint8Array;
};

// how much darker than its surroundings a pixel must be to count as ink,
// fading in from faint to solid, on a 0 to 255 scale
const faintInk = 14;
const solidInk = 56;
// space kept around the signature after cropping
const margin = 6;

function brightnessOf(data: Uint8Array, width: number, height: number): Float32Array {
  const brightness = new Float32Array(width * height);
  for (let index = 0; index < width * height; index += 1) {
    const at = index * 4;
    const alpha = (data[at + 3] ?? 255) / 255;
    const shade = ((data[at] ?? 0) + 2 * (data[at + 1] ?? 0) + (data[at + 2] ?? 0)) / 4;
    // a see-through pixel counts as white paper
    brightness[index] = shade * alpha + 255 * (1 - alpha);
  }
  return brightness;
}

// the average brightness in a square around every pixel, quickly, from a
// running total of everything above and to the left
function surroundingsOf(brightness: Float32Array, width: number, height: number, radius: number): Float32Array {
  const totals = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    for (let x = 0; x < width; x += 1) {
      row += brightness[y * width + x] ?? 0;
      totals[(y + 1) * (width + 1) + x + 1] = (totals[y * (width + 1) + x + 1] ?? 0) + row;
    }
  }
  const average = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x += 1) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const sum =
        (totals[bottom * (width + 1) + right] ?? 0) -
        (totals[top * (width + 1) + right] ?? 0) -
        (totals[bottom * (width + 1) + left] ?? 0) +
        (totals[top * (width + 1) + left] ?? 0);
      average[y * width + x] = sum / ((bottom - top) * (right - left));
    }
  }
  return average;
}

// the ink alone, cropped close, or null if no ink was found
export function liftInk(image: Pixels): Pixels | null {
  const { width, height, data } = image;
  if (width < 8 || height < 8) return null;

  const brightness = brightnessOf(data, width, height);
  // paper around a pixel: a square about a tenth of the picture's short side
  const radius = Math.max(8, Math.round(Math.min(width, height) / 10));
  const surroundings = surroundingsOf(brightness, width, height, radius);

  const lifted = new Uint8Array(width * height * 4);
  const inkInRow = new Uint32Array(height);
  const inkInColumn = new Uint32Array(width);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      // ink is darker than the paper around it; a light paper's own
      // brightness also caps it, so a grey card isn't taken as ink
      const darker = Math.min(surroundings[index] ?? 0, 255) - (brightness[index] ?? 0);
      const strength = Math.min(1, Math.max(0, (darker - faintInk) / (solidInk - faintInk)));
      const at = index * 4;
      lifted[at] = data[at] ?? 0;
      lifted[at + 1] = data[at + 1] ?? 0;
      lifted[at + 2] = data[at + 2] ?? 0;
      lifted[at + 3] = Math.round(strength * ((data[at + 3] ?? 255) / 255) * 255);
      if (strength > 0.5) {
        inkInRow[y] = (inkInRow[y] ?? 0) + 1;
        inkInColumn[x] = (inkInColumn[x] ?? 0) + 1;
      }
    }
  }

  // crop to the ink. a row or column needs a few ink pixels to count, so
  // a speck of dust at the edge doesn't stretch the crop
  const counts = (line: Uint32Array, length: number) => {
    const needed = 2;
    let first = -1;
    let last = -1;
    for (let at = 0; at < length; at += 1) {
      if ((line[at] ?? 0) >= needed) {
        if (first < 0) first = at;
        last = at;
      }
    }
    return { first, last };
  };
  const rows = counts(inkInRow, height);
  const columns = counts(inkInColumn, width);
  if (rows.first < 0 || columns.first < 0) return null;

  const left = Math.max(0, columns.first - margin);
  const top = Math.max(0, rows.first - margin);
  const croppedWidth = Math.min(width, columns.last + margin + 1) - left;
  const croppedHeight = Math.min(height, rows.last + margin + 1) - top;
  const cropped = new Uint8Array(croppedWidth * croppedHeight * 4);
  for (let y = 0; y < croppedHeight; y += 1) {
    const from = ((top + y) * width + left) * 4;
    cropped.set(lifted.subarray(from, from + croppedWidth * 4), y * croppedWidth * 4);
  }
  return { width: croppedWidth, height: croppedHeight, data: cropped };
}
