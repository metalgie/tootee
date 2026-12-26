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
      'Excel in the browser',
      '<div><style>td {color:red}</style><table><td>1234.56</td></table></div>',
    ],
  ])('text in one piece is read: %s', (_, html) => {
    expect(paste(START, '1234.56\r\n', html)).toEqual({ sum: '1234.56' });
  });
});
