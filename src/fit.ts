// How large the texts on the dial are written. The dial is round, so a text has less room the higher or
// lower it stands. No part of an answer may ever be hidden: a long one gets more lines and smaller
// letters, and is never cut off.
//
// All lengths here count in dials: 1 is from the middle of the dial to its edge. So one calculation is
// right for every screen, and nothing on the page has to be measured while a person types.

/** How far from the middle a text may reach. The engraved ring begins at 0.7. */
const EDGE = 0.655;

/** The widest line that stays inside the dial when its far corner is `y` above or below the middle. */
const widthAt = (y: number) => 2 * Math.sqrt(Math.max(0, EDGE ** 2 - y ** 2));

/** How wide each character is in our font, Jost, in hundredths of the letter size. */
const WIDTHS = new Map(
  Object.entries({
    ...{ 0: 60, 1: 45, 2: 56.9, 3: 54.6, 4: 58.3, 5: 56.4, 6: 57.6, 7: 52.5, 8: 54.6, 9: 57.6 },
    ...{ '+': 61.5, '−': 59, '×': 59.6, '÷': 62.3, '.': 30, '(': 31, ')': 31, ' ': 30 },
    // Jost does not have these, so each device takes them from another font. There is room here for the
    // widest of the usual ones, DejaVu Sans on Linux.
    ...{ '≈': 85, '⁻': 54 },
  }),
);

/** Other characters are only in messages and typing mistakes, where a good guess is enough. */
function widthOf(character: string): number {
  const known = WIDTHS.get(character);
  if (known !== undefined) return known / 100;
  if (/[⁰¹²³⁴-⁹]/.test(character)) return 0.41;
  return character < '\u007f' ? 0.52 : 1;
}

/** What a kind of text needs. `cornerAt` tells how far up or down a text of some height reaches. */
type Place = {
  largest: number;
  /** One line is easier to read than two larger ones, as long as its letters have at least this size. */
  comfortable: number;
  smallest: number;
  lineHeight: number;
  /** The tallest the text may get. Beyond it, a sum scrolls. */
  tallest: number;
  cornerAt: (height: number) => number;
};

/**
 * `ems` is the width once more, counted in letters. App.svelte uses it when the letters come out a
 * little smaller or larger than planned, up to `room`, which is safe for the tallest text.
 */
export type Fit = { size: number; width: number; height: number; ems: number; room: number };

const MOST_LINES = 10;

/** How many lines the parts take. A part moves to the next line as a whole, if it fits on one. */
function linesFor(parts: number[][], width: number): number {
  let lines = 1;
  let used = 0;
  for (const part of parts) {
    const whole = part.reduce((sum, each) => sum + each, 0);
    if (used + whole <= width) {
      used += whole;
      continue;
    }
    if (used > 0) {
      lines += 1;
      used = 0;
    }
    if (whole <= width) {
      used = whole;
      continue;
    }
    for (const each of part) {
      if (used + each > width) {
        lines += 1;
        used = 0;
      }
      used += each;
    }
  }
  return lines;
}

/** Finds the largest letters for a text. `parts` are the pieces that should each stay on one line. */
export function fit(parts: string[], place: Place): Fit {
  const { largest, comfortable, smallest, lineHeight, tallest, cornerAt } = place;
  const widths = parts.map((part) => [...part].map(widthOf));
  const total = widths.flat().reduce((sum, each) => sum + each, 0);
  const room = widthAt(cornerAt(tallest));
  const full = { size: smallest, width: room, height: tallest, ems: room / smallest, room };
  // Even without any gaps it would not fit, so trying is a waste of time. It scrolls.
  if (total * smallest * smallest * lineHeight > tallest * 2 * EDGE) return full;

  let best: Fit | undefined;
  for (let lines = 1; lines <= MOST_LINES; lines++) {
    // The narrowest the text can be, in letter sizes, without needing one line more.
    let narrowest = Math.max(total / lines, 1);
    while (linesFor(widths, narrowest) > lines) narrowest += 0.1;
    // A little more, because browsers round widths, and one line too many would push the text around.
    narrowest += 0.05;
    // Try sizes half as far apart each time. After 14 steps the difference cannot be seen.
    let size = 0;
    for (let step = largest; step > largest / 2 ** 14; step /= 2) {
      const height = lines * lineHeight * (size + step);
      const isInside = narrowest * (size + step) <= widthAt(cornerAt(height));
      if (isInside && height <= tallest && size + step <= largest) size += step;
    }
    // More lines are harder to read, so they have to earn it with clearly larger letters.
    if (!best || size > best.size * 1.1) {
      const height = lines * lineHeight * size;
      best = { size, width: narrowest * size, height, ems: narrowest, room };
    }
    if (lines === 1 && size >= comfortable) break;
  }
  return best && best.size >= smallest ? best : full;
}

/** Where a line of a sum may end: before a sign, as on paper. The minus of −2 stays with its 2. */
export const partsOfSum = (shown: string) => shown.split(/(?<=[\d.)])(?=[+×÷−])/);

/** ×10⁴⁰ stays in one piece. The digits before it may be cut anywhere. */
export const partsOfAnswer = (answer: string) => answer.split(/(?=×10)/);

const partsOfMessage = (problem: string) => problem.split(/(?<= )/);

/** Without an answer or a message, the sum has the whole dial. */
const fitAlone = (parts: string[]) =>
  fit(parts, {
    largest: 0.24,
    comfortable: 0.14,
    smallest: 0.065,
    lineHeight: 1.25,
    tallest: 0.86,
    cornerAt: (height) => height / 2,
  });

/** `border` is how far above the middle the sum ends and the answer may begin. */
const fitAbove = (parts: string[], border: number) =>
  fit(parts, {
    largest: 0.125,
    comfortable: 0.085,
    smallest: 0.065,
    lineHeight: 1.25,
    tallest: 0.52 - border,
    cornerAt: (height) => border + height,
  });

/** How much space is between the sum and the text under it. */
const GAP = 0.03;

/** In the middle of the dial, or lower if it would run into the sum above. */
const middleOf = (height: number, border: number) => Math.max(0, height / 2 - border + GAP);

const fitBelow = (parts: string[], border: number, largest: number, lineHeight: number) =>
  fit(parts, {
    largest,
    comfortable: 0.125,
    smallest: 0,
    lineHeight,
    tallest: 2,
    cornerAt: (height) => middleOf(height, border) + height / 2,
  });

export type Layout = {
  sum: Fit;
  /** How far above the middle the sum ends. Nothing if it has the dial for itself. */
  border?: number;
  /** The answer or the message, and how far its middle is below that of the dial. */
  result?: Fit & { middle: number };
};

/** Where everything on the dial goes. `shown` is the sum as it is on the screen. */
export function layOut(shown: string, answer?: string, problem?: string): Layout {
  const parts = partsOfSum(shown);
  if (answer === undefined && !problem) return { sum: fitAlone(parts) };

  // A long sum gets more room, and the answer moves down for it.
  let border = 0.25;
  let sum = fitAbove(parts, border);
  if (sum.size < 0.085) {
    border = 0.06;
    sum = fitAbove(parts, border);
  }
  const result = problem
    ? fitBelow(partsOfMessage(problem), border, 0.11, 1.35)
    : fitBelow(partsOfAnswer(answer ?? ''), border, 0.37, 1.12);
  return { sum, border, result: { ...result, middle: middleOf(result.height, border) } };
}
