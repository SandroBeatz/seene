import { describe, expect, it } from '@jest/globals';
import { footerRise, hiddenBelow, keyboardCover, revealDelta } from './geometry';

const WINDOW = 852;
const KEYBOARD = 300;

describe('keyboardCover', () => {
  it('is the whole keyboard for a form that reaches the window bottom', () => {
    expect(keyboardCover(WINDOW, WINDOW, KEYBOARD)).toBe(KEYBOARD);
  });

  it('is the whole keyboard while the position is unknown', () => {
    expect(keyboardCover(-1, WINDOW, KEYBOARD)).toBe(KEYBOARD);
  });

  it('is nothing for a sheet the system lifted above the keyboard', () => {
    expect(keyboardCover(WINDOW - KEYBOARD, WINDOW, KEYBOARD)).toBe(0);
  });

  it('is the rest for a sheet lifted only part of the way', () => {
    expect(keyboardCover(WINDOW - 200, WINDOW, KEYBOARD)).toBe(100);
  });

  it('is nothing without a keyboard', () => {
    expect(keyboardCover(WINDOW, WINDOW, 0)).toBe(0);
  });
});

describe('footerRise / hiddenBelow', () => {
  it('lets the home-indicator gap slip behind the keyboard', () => {
    expect(footerRise(KEYBOARD, 22)).toBe(278);
    expect(footerRise(10, 22)).toBe(0);
  });

  it('hides what the risen footer covers, or the keyboard without a footer', () => {
    expect(hiddenBelow(KEYBOARD, 22)).toBe(278);
    expect(hiddenBelow(KEYBOARD, -1)).toBe(KEYBOARD);
  });
});

describe('revealDelta', () => {
  it('does not scroll a visible field', () => {
    expect(revealDelta(100, 150, 60, 400)).toBe(0);
  });

  it('scrolls a covered field just above the visible bottom', () => {
    expect(revealDelta(500, 550, 60, 400)).toBe(150);
  });

  it('keeps the top of a field taller than the visible band', () => {
    expect(revealDelta(200, 700, 60, 400)).toBe(140);
  });
});
