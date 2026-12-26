// What pasting does. Text that may have lost something on the way is refused, because the answer to
// another sum is worse than no answer. docs/adr/0005-typing-and-pasting.md says why it is this strict.
import { press, toNarrow, type Calculator } from './calculator';
import { MAX_SUM_LENGTH } from './math/calculate';

/** Stands for text that was left out. The math cannot read it, so no answer can come of the rest. */
const LEFT_OUT = '…';

/**
 * What may stand around a copied text: the page, tables, paragraphs, and ordinary ways of writing.
 * A picture or anything unknown is not in this list on purpose, because it may show a sign.
 */
const WRAPPING =
  /<\/?(html|body|meta|link|table|thead|tbody|tfoot|tr|td|th|col|colgroup|p|div|h[1-6]|ul|ol|li|dl|dt|dd|br|span|b|strong|i|em|u|a|font|code|pre|label|output|o:p|google-sheets-html-origin)(?=[\s/>])[^<>]*>/gi;

/**
 * Whether the looks change somewhere inside a copied text. `html` is the text with its looks.
 *
 * Plain text does not tell: 2³ can arrive as 23, a price of 12 with small cents behind it as 1299, and
 * a sign that is a picture not at all. In text that is all in one piece, nothing of that can hide.
 */
function looksChange(html: string): boolean {
  // None of this is shown: the title and settings of the page, rules for the looks, and remarks.
  const copied = html.replace(/<(head|style)\b.*?<\/\1>|<!--.*?-->|<![^<>]*>/gis, '');
  // Many pages draw icons with something empty: −5 can be <i class="minus"></i>5, and arrives as 5.
  // Empty table cells and paragraphs are common, and show nothing.
  if (/<(?!t[dh]\b|p\b)(\w+)\b[^<>]*>\s*<\/\1>/i.test(copied)) return true;
  // Without the wrapping, one piece of text must be left. A | stands where something was.
  const pieces = copied.replace(WRAPPING, '|').split('|');
  return pieces.filter((piece) => piece.trim() !== '').length > 1 || /[<>]/.test(pieces.join(''));
}

/**
 * The same for RTF, which is older than HTML, and the only thing some programs offer. There, \super
 * comes before raised text, and { } go around a part of the text.
 *
 * So the text is in one piece if it stands somewhere between two of those by itself. RTF writes signs
 * such as × in a code of its own. Text with those is refused as well, because reading the codes would
 * be a lot of work for a few old programs.
 */
function looksChangeInRtf(rtf: string, text: string): boolean {
  const pieces = rtf.split(/\\[a-z]+-?\d* ?|[{}\r\n]/i);
  return /\\(pict|object)\b/.test(rtf) || !pieces.some((piece) => piece.trim() === text);
}

/**
 * Gives the screen as it is after pasting `text`. `html` and `rtf` are the same text with its looks,
 * if there are any. Whatever tootee cannot read goes into the sum too, so that the math refuses it.
 */
export function paste(now: Calculator, text: string, html = '', rtf = ''): Calculator {
  // After an answer this is a sum by itself: carrying on with -5+2 would answer another one.
  const before = now.answer === undefined ? now.sum : '';
  const refuse = (problem: string) => ({ sum: before + LEFT_OUT, problem });

  if (text.length > MAX_SUM_LENGTH) return refuse('That text is too long for a sum. Press C.');
  const line = toNarrow(text).trim();
  if (/[\t\n\v\f\r\u2028\u2029]/.test(line)) {
    return refuse('That text has several lines or cells. Press C and paste one sum.');
  }
  // Most programs offer both. HTML says it more clearly.
  if (html ? looksChange(html) : rtf && looksChangeInRtf(rtf, line)) {
    return refuse('Part of that text looks different from the rest. Press C and type the sum.');
  }

  // Leaves the = to the person, who can see first how the text was read.
  const sum = line.replace(/\s*=$/, '');
  if (sum === '') return press(now, ' ');
  // Two numbers never become one: 12 and 10+2 is not 1210+2.
  const gap = /[\d.]$/.test(before) && /^[\d.]/.test(sum) ? ' ' : '';
  return { sum: before + gap + sum };
}
