// The working calculator without any looks. All four designs share it.
//
// The rules come from the real code in `src/`: nothing about the math, the keys, pasting or the
// history is copied. What is repeated here is only how `App.svelte` listens to the browser. When a
// design is chosen, that stays in `App.svelte` and this file goes away.
import { tick } from 'svelte';
import { keyFor, keysIn, press, showSum, START, type Calculator } from '../../src/calculator';
import {
  addSum,
  clearHistory,
  isCleared,
  loadHistory,
  NOTHING_YET,
  type PastSum,
} from '../../src/history';
import { paste } from '../../src/paste';
import { storageFor } from './storage';

/** What a design may do when something happens. The screen has the new text already by then. */
export type Moments = {
  /** A key went down. `button` is the matching button, also when the keyboard was used. */
  key?: (key: string, button: HTMLElement | undefined) => void;
  /** An answer appeared. `isNew` is false for a past sum that was picked from the history. */
  answer?: (answer: string, sum: string, isNew: boolean) => void;
  problem?: () => void;
  /** The answer that was there is gone, because the next sum began. */
  leave?: () => void;
};

/** Characters on the keyboard that mean the same as a button. */
const SAME: Record<string, string> = { '*': '×', x: '×', '/': '÷', ':': '÷', '-': '−', Enter: '=' };

export class Tootee {
  #storage: () => Storage;
  #moments: Moments = {};
  history = $state.raw(NOTHING_YET);
  now = $state.raw<Calculator>(START);
  isAsking = $state(false);
  shownSum = $derived(showSum(this.now.sum));

  field: HTMLInputElement | undefined;
  /** What to bring into view when a past sum is picked on a small screen. */
  top: HTMLElement | undefined;
  clearButton: HTMLButtonElement | undefined;
  keepButton: HTMLButtonElement | undefined;
  /** Filled once, when the page is there. Nothing has to be redrawn for it. */
  readonly buttons: Record<string, HTMLElement> = {};

  constructor(design: string) {
    this.#storage = storageFor(design);
    this.history = loadHistory(undefined, this.#storage);
    const last = this.history.past[0];
    if (last) this.now = { sum: last.sum, answer: last.answer };
  }

  /** The design says here what it wants to do at each moment. */
  on(moments: Moments) {
    this.#moments = moments;
  }

  use = (key: string) => {
    const before = this.now;
    this.now = press(before, key);
    const { sum, answer, problem } = this.now;
    this.#moments.key?.(key, this.buttons[SAME[key] ?? key]);
    if (before.answer !== undefined && answer === undefined) this.#moments.leave?.();
    if (answer !== undefined && before.answer === undefined) {
      this.history = addSum(this.history, { sum, answer }, this.#storage);
      this.#moments.answer?.(answer, showSum(sum), true);
    }
    if (problem !== undefined) this.#moments.problem?.();
  };

  pick = (entry: PastSum) => {
    this.now = { sum: entry.sum, answer: entry.answer };
    this.#moments.answer?.(entry.answer, showSum(entry.sum), false);
    this.top?.scrollIntoView({ block: 'nearest' });
  };

  onfield = (event: Event) => {
    if (event instanceof InputEvent && event.isComposing) return;
    if (!this.field) return;
    const text = this.field.value;
    this.field.value = '';
    if (event instanceof InputEvent && event.inputType.startsWith('history')) return;
    keysIn(text).forEach(this.use);
  };

  listen = () => {
    if (matchMedia('(pointer: fine)').matches) this.field?.focus({ preventScroll: true });
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  #buttonAt = ({ target }: Event) => (target instanceof Element ? target.closest('button') : null);
  #clickedInHistory: HTMLButtonElement | null = null;
  #lastInHistory: MouseEvent | undefined;
  #isSecondHalf = (event: MouseEvent) =>
    event.detail > 1 &&
    this.#clickedInHistory !== null &&
    this.#buttonAt(event) !== this.#clickedInHistory;

  onmousedown = (event: MouseEvent) => {
    if (this.#buttonAt(event) || this.#isSecondHalf(event)) event.preventDefault();
  };

  onclickcapture = (event: MouseEvent) => {
    if (this.#isSecondHalf(event)) {
      event.stopPropagation();
      return;
    }
    const clicked = this.#buttonAt(event);
    this.#clickedInHistory = clicked?.closest('.history') ? clicked : null;
    if (this.#clickedInHistory) this.#lastInHistory = event;
  };

  onclick = (event: MouseEvent) => {
    const onButton = this.#buttonAt(event) !== null;
    if (onButton && event.detail === 0) return;
    if (onButton || getSelection()?.type !== 'Range') this.listen();
  };

  onpaste = (event: ClipboardEvent) => {
    event.preventDefault();
    const get = (type: string) => event.clipboardData?.getData(type);
    const text = get('text/plain');
    if (text) {
      const hadAnswer = this.now.answer !== undefined;
      this.now = paste(this.now, text, get('text/html'), get('text/rtf'));
      if (hadAnswer) this.#moments.leave?.();
      if (this.now.problem !== undefined) this.#moments.problem?.();
    }
    this.listen();
  };

  oncopy = () => setTimeout(this.listen);

  onkey = (event: KeyboardEvent) => {
    const isLastOne = event.type === 'keydown' && event.keyCode === 229 && event.key !== 'Dead';
    if (event.isComposing || isLastOne) return;
    if (event.key === 'Escape' && this.isAsking) {
      void this.keep();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.keyCode === 65) this.field?.blur();
    const pressesButton = event.key === 'Enter' || event.key === ' ';
    if (pressesButton && event.target instanceof HTMLButtonElement) return;
    const key = keyFor(event);
    if (key === undefined) return;
    if (event.type === 'keypress' || event.code.startsWith('Numpad')) event.preventDefault();
    this.use(key);
    this.listen();
  };

  // Fingers, followed one by one, in the order they came down.
  #touched: string[] = [];
  #isSecondTap({ changedTouches: [finger], timeStamp }: TouchEvent) {
    const last = this.#lastInHistory;
    if (!finger || !last || timeStamp - last.timeStamp > 500) return false;
    return Math.hypot(finger.clientX - last.clientX, finger.clientY - last.clientY) < 30;
  }
  ontouch = (event: TouchEvent, key: string) => {
    if (event.touches.length === 1) this.#touched = [];
    if (!this.#isSecondTap(event)) this.#touched.push(key);
  };
  onlift = (event: TouchEvent, key: string) => {
    event.preventDefault();
    if (!event.defaultPrevented) return;
    this.#touched.splice(0, this.#touched.indexOf(key) + 1).forEach(this.use);
    this.listen();
  };
  onpointercancel = () => {
    this.#touched = [];
  };

  ask = async (event: MouseEvent) => {
    event.stopPropagation();
    this.isAsking = true;
    await tick();
    this.keepButton?.focus();
  };
  keep = async () => {
    this.isAsking = false;
    await tick();
    this.clearButton?.focus();
  };

  #show(next: typeof this.history) {
    const wasCleared = isCleared(this.history.past, next.past);
    this.history = next;
    if (!wasCleared) return;
    this.isAsking = false;
    if (this.now.answer !== undefined) {
      this.now = START;
      this.#moments.leave?.();
    }
    this.listen();
  }
  clearAll = () => this.#show(clearHistory(this.#storage));

  reload: ReturnType<typeof setTimeout> | undefined;
  onstorage = () => {
    this.reload ??= setTimeout(() => {
      this.reload = undefined;
      this.#show(loadHistory(this.history, this.#storage));
    }, 50);
  };
  onpageshow = (event: PageTransitionEvent) => {
    if (event.persisted) this.#show(loadHistory(this.history, this.#storage));
  };
}
