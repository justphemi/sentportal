import { describe, expect, it } from "vitest";
import { liftInk } from "../signature/lift-ink";

// a stand-in photo: paper lit from the left (bright to dull grey), with a
// dark stroke across the middle and a speck of dust in a corner
function photo(width: number, height: number) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const paper = 235 - Math.round((x / width) * 70);
      const isStroke = y >= 48 && y <= 52 && x >= 40 && x <= 160;
      const shade = isStroke ? 40 : paper;
      const at = (y * width + x) * 4;
      data[at] = shade;
      data[at + 1] = shade;
      data[at + 2] = isStroke ? 120 : shade;
      data[at + 3] = 255;
    }
  }
  const dust = (3 * width + 3) * 4;
  data[dust] = data[dust + 1] = data[dust + 2] = 30;
  return { width, height, data };
}

const alphaAt = (image: { width: number; data: Uint8Array }, x: number, y: number) => image.data[(y * image.width + x) * 4 + 3];

describe("lifting the ink off a signature photo", () => {
  it("makes shaded paper see-through and keeps the stroke, cropped close", () => {
    const lifted = liftInk(photo(200, 100));
    if (!lifted) throw new Error("no ink found");
    // the stroke is 121 by 5, with 6 on every side
    expect(lifted.width).toBe(133);
    expect(lifted.height).toBe(17);
    expect(alphaAt(lifted, 66, 8)).toBe(255);
    expect(alphaAt(lifted, 2, 2)).toBe(0);
    expect(alphaAt(lifted, 130, 1)).toBe(0);
    // the ink keeps its own colour
    const at = (8 * lifted.width + 66) * 4;
    expect([lifted.data[at], lifted.data[at + 2]]).toEqual([40, 120]);
  });

  it("finds nothing on blank paper", () => {
    const blank = photo(200, 100);
    for (let at = 0; at < blank.data.length; at += 4) blank.data[at] = blank.data[at + 1] = blank.data[at + 2] = 220;
    expect(liftInk(blank)).toBeNull();
  });
});
