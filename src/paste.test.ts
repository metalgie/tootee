// What pasting does, tested without a page.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { press, START, type Calculator } from './calculator';
import { MAX_SUM_LENGTH } from './math/calculate';
import { paste } from './paste';

const pressAll = (keys: string, from: Calculator = START) =>
  [...keys].reduce((now, key) => press(now, key), from);

test.each([
  ['0.1+0.2', '0.3'],
  [' 0.1 + 0.2 \r\n', '0.3'], // spreadsheets put a line break behind a cell
  ['１＋２', '3'], // the wide letters of Chinese and Japanese keyboards
  ['1+2=', '3'],
  ['1+2 =', '3'],
])('%j is read as a sum', (text, answer) => {
  expect(press(paste(START, text), '=')).toHaveProperty('answer', answer);
});

// Plain text can have lost something on the way that tootee cannot know about, such as the raised 3
// of 10³ in a PDF. So nobody gets an answer before they have seen the sum.
test('nothing is worked out until the person presses =', () => {
  expect(paste(START, '103+1 =\n')).toEqual({ sum: '103+1' });
  expect(paste(pressAll('1+2'), '=')).not.toHaveProperty('answer');
});

test.each([
  ...['1,5+2,5', '1 000+1', '$5+1', '2^3+1', '2³+1', '1+2=3', '=1+2', '1–2', '2\u200b3'],
  // Several lines or cells are several sums or numbers. Read as one, the first is answered with 4.
  ...['1+2\n-3+4', '1+2\r\n+3', '5\t-3', '5\v-3', '5\u2028-3'],
])('%j is refused, never turned into another sum', (text) => {
  for (const before of ['', '5', '5×', '1+1=', '1÷3=', '5÷0=']) {
    const pasted = paste(pressAll(before), text);
    expect(press(pasted, '='), before).toHaveProperty('problem');
    // Also when the person goes on with it.
    expect(pressAll('+1=', pasted), before).toHaveProperty('problem');
  }
});

test('several lines get a message of their own', () => {
  const problem = expect.stringContaining('several lines or cells');
  expect(paste(pressAll('5×'), '1+2\n-3+4')).toEqual({ sum: '5×…', problem });
});

test('it goes on with an unfinished sum', () => {
  expect(paste(pressAll('5×'), '2+1')).toEqual({ sum: '5×2+1' });
  expect(paste(pressAll('12'), '+3')).toEqual({ sum: '12+3' });
  expect(paste(pressAll('1÷3=×'), '3')).toEqual({ sum: '1÷3\n×3' });
});

test('it never makes one number out of two', async () => {
  // 12 and 10+2 is not 1210+2, and after the message about 5÷0, 1+2 does not make it 5÷01+2.
  expect(press(paste(pressAll('12'), '10+2'), '=')).toHaveProperty('problem');
  expect(press(paste(pressAll('5÷0='), '1+2'), '=')).toHaveProperty('problem');

  const numbers = (text: string) => text.match(/[\d.]+/g) ?? [];
  const typed = fc.string({ unit: fc.constantFrom(...'0123456789.+-×÷ ') });
  await fc.assert(
    fc.property(typed, typed, (sum, text) => {
      expect(numbers(paste({ sum }, text).sum)).toEqual([...numbers(sum), ...numbers(text)]);
    }),
  );
});

test('after an answer it is a sum by itself', () => {
  // Carrying on would answer 2-5+2.
  expect(paste(pressAll('1+1='), '-5+2')).toEqual({ sum: '-5+2' });
  expect(paste(pressAll('1+1='), '7')).toEqual({ sum: '7' });
});

test('blank text changes nothing after an answer, and keeps two numbers apart in a sum', () => {
  expect(paste(pressAll('1+1='), ' \n')).toEqual(pressAll('1+1='));
  expect(pressAll('2=', paste(pressAll('1'), ' '))).toHaveProperty('problem');
});

test('far too much is not taken in, and says so in the sum, so that nothing can be answered', () => {
  // Cut off, or left out without a trace, it could be answered as another sum.
  const longest = '1'.repeat(MAX_SUM_LENGTH);
  expect(paste(START, longest)).toEqual({ sum: longest });
  const stuck = paste(pressAll('12'), `${longest}1`);
  expect(stuck).toEqual({ sum: '12…', problem: expect.stringContaining('too long') });
  expect(pressAll('+1=', stuck)).toHaveProperty('problem');
  expect(press(stuck, 'Backspace')).toEqual({ sum: '12' });
});

describe('text whose looks change halfway', () => {
  // The plain text says nothing about any of this, and would be answered as another sum.
  test.each([
    ['raised', '10-3', '10<sup>-3</sup>'],
    ['raised, behind a space', '10 -3', '10 <sup>-3</sup>'],
    ['raised in another way', '10-3', '10<span style="position:relative;top:-.5em">-3</span>'],
    ['raised, with the styles of the page in between', '23', '2<style>i{top:1px}</style><i>3</i>'],
    ['a formula', '23', '<math><msup><mn>2</mn><mn>3</mn></msup></math>'],
    ['a price with small cents', '1299', '<b>12</b><small>99</small>'],
    ['a picture of a sign', '2+3', '2+<img src="minus.png">3'],
    ['crossed out', '1+5+6', '1+<del>5+</del>6'],
    // At the edge there is no text on the other side that gives it away.
    ['a picture of a minus in front', '5+2', '<p><img src="minus.png">5+2</p>'],
    ['a drawing behind', '5+2', '<p>5+2<svg><path d="M0 4h9" /></svg></p>'],
    ['an icon in front', '5+2', '<p><i class="icon-minus"> </i>5+2</p>'],
    // Text that once came from Word can have such a mark in the middle.
    [
      'raised, behind a second mark',
      '10-3',
      '<!--StartFragment-->10<!--StartFragment--><sup>-3</sup>',
    ],
    ['small, before such a mark', '10-3', '10<small>-</small><!--StartFragment-->3'],
    ['an icon in a span', '5+2', '<p><span class="icon-minus"><!-- --></span>5+2</p>'],
    ['something unknown', '5+2', '<p><my-minus size="9"/>5+2</p>'],
    ['something to fill in', '5+2', '5+2<input value="3">'],
    ['crossed out as a whole', '20', '<del>20</del>'],
  ])('is refused: %s', (_, text, html) => {
    const pasted = paste(pressAll('5×'), text, html);
    expect(pasted).toEqual({ sum: '5×…', problem: expect.stringContaining('looks different') });
    expect(pressAll('+1=', pasted)).toHaveProperty('problem');
  });

  // Each program wraps the text in its own way.
  test.each([
    ['a web page', '<meta charset="utf-8"><p style="top:1px"><b>1234.56</b></p><br>'],
    [
      'Chrome on Windows',
      '<html>\r\n<body>\r\n<!--StartFragment--><b>1234.56</b><!--EndFragment-->\r\n</body>\r\n</html>',
    ],
    [
      'Excel',
      '<html><head><style><!--table {color:red;}\n.a > b {top:1px;}--></style></head><body link=blue>' +
        '\n<table>\n <!--StartFragment-->\n <col width=64>\n <tr height=20>\n  <td>1234.56</td>\n </tr>' +
        '\n<!--EndFragment-->\n</table>\n</body></html>',
    ],
    [
      'Word',
      '<html><head><!--[if gte mso 9]><xml><w:View>Normal</w:View><w:Zoom>0</w:Zoom></xml><![endif]-->' +
        '<style>p {margin:0}</style></head><body lang=EN-US><!--StartFragment-->\n<p class=MsoNormal>' +
        '<span lang=EN-US>1234.56<o:p></o:p></span></p>\n<!--EndFragment--></body></html>',
    ],
    [
      'Google Sheets',
      '<meta charset="utf-8"><google-sheets-html-origin><style><!--td {top:1px;}br {top:1px;}--></style>' +
        '<table><colgroup><col width="100"/></colgroup><tbody><tr><td>1234.56</td><td></td></tr></tbody></table>',
    ],
    [
      'Google Docs',
      '<meta charset="utf-8"><b id="docs-internal-guid-1"><span style="top:1px">1234.56</span></b>',
    ],
    [
      'Excel in the browser',
      '<div><style>td {color:red}</style><table><td>1234.56</td></table></div>',
    ],
  ])('text in one piece is read: %s', (_, html) => {
    expect(paste(START, '1234.56\r\n', html)).toEqual({ sum: '1234.56' });
  });
});

// Some programs, such as WordPad, describe the looks only in RTF, which is older than HTML.
describe('text with its looks in RTF', () => {
  const rtf = (text: string) =>
    '{\\rtf1\\ansi\\deflang1033{\\fonttbl{\\f0\\fnil Calibri;}}\r\n{\\*\\generator Riched20 10.0;}' +
    `\\viewkind4\\uc1 \r\n\\pard\\f0\\fs22 ${text}\\par\r\n}\r\n`;

  test.each([
    ['raised', '103+1', '10\\super 3\\nosupersub +1'],
    // The language of the text, 1033, must not pass for it.
    ['raised, and nothing else', '103', '10\\super 3\\nosupersub'],
    ['crossed out', '1+5+6', '1+{\\strike 5+}6'],
    ['a picture in front', '5+2', '{\\pict\\wmetafile8 0100}5+2'],
  ])('is refused: %s', (_, text, looks) => {
    const pasted = paste(pressAll('5×'), text, '', rtf(looks));
    expect(pasted).toEqual({ sum: '5×…', problem: expect.stringContaining('looks different') });
  });

  test('in one piece is read', () => {
    expect(paste(START, '103 + 1\r\n', '', rtf(' 103 + 1 '))).toEqual({ sum: '103 + 1' });
    expect(paste(START, '-5+2 =', '', rtf('\\b -5+2 =\\b0'))).toEqual({ sum: '-5+2' });
  });

  test('does not count when there is HTML, which says the same more clearly', () => {
    expect(paste(START, '5×2', '<b>5×2</b>', rtf("5\\'d72"))).toEqual({ sum: '5×2' });
  });
});
