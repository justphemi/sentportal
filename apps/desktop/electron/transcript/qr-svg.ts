import qrcode from "qrcode-generator";

// a qr code for a link, as an svg drawn in black squares, with the quiet
// border scanners need around it. medium error correction, so a little
// wear on a printed copy still scans.
export function qrSvg(text: string, sizeInPixels: number): string {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const count = code.getModuleCount();
  const border = 4;
  const side = count + border * 2;
  const squares: string[] = [];
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      if (code.isDark(row, column)) squares.push(`M${column + border} ${row + border}h1v1h-1z`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizeInPixels}" height="${sizeInPixels}" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges"><rect width="${side}" height="${side}" fill="#ffffff"/><path d="${squares.join("")}" fill="#0d0d0d"/></svg>`;
}
