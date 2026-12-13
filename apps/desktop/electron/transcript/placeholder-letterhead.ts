// placeholder letterhead. this whole file is a stand-in until the
// department's real letterhead and logos arrive: replace the lines and the
// two marks below (the marks can be any svg or an <img> with a data url).
// nothing else needs to change.

export type Letterhead = {
  // the lines in the middle, top to bottom; the first is the largest
  readonly lines: readonly string[];
  // html for the mark on the left (the university) and right (the department)
  readonly leftMark: string;
  readonly rightMark: string;
};

const green = "#0a993a";

// a plain round mark with letters in it, standing in for a logo
function placeholderMark(letters: string): string {
  return `<svg width="64" height="64" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
<circle cx="32" cy="32" r="30" fill="none" stroke="${green}" stroke-width="3"/>
<text x="32" y="37" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="${green}">${letters}</text>
</svg>`;
}

export const letterhead: Letterhead = {
  lines: ["Federal University of Technology, Owerri", "Department of Software Engineering", "Owerri, Imo State, Nigeria"],
  leftMark: placeholderMark("FUTO"),
  rightMark: placeholderMark("SE"),
};
