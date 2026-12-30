import { describe, expect, test } from 'vitest';
import { pickMostCommonViewport } from './heatmap';

const byCount = (viewport: { width: number; count: number }) => viewport.count;

describe('pickMostCommonViewport', () => {
  test('picks the viewport with the highest count, wherever it is in the list', () => {
    const narrow = { width: 375, count: 5 };
    const wide = { width: 1440, count: 2 };

    expect(pickMostCommonViewport([wide, narrow], byCount)).toBe(narrow);
    expect(pickMostCommonViewport([narrow, wide], byCount)).toBe(narrow);
  });

  test('keeps the first viewport on a tie', () => {
    const first = { width: 375, count: 3 };
    const second = { width: 1440, count: 3 };

    expect(pickMostCommonViewport([first, second], byCount)).toBe(first);
    expect(pickMostCommonViewport([second, first], byCount)).toBe(second);
  });

  test('takes any iterable and returns null when there is nothing to pick from', () => {
    const only = { width: 1024, count: 1 };

    expect(pickMostCommonViewport(new Map([['only', only]]).values(), byCount)).toBe(only);
    expect(pickMostCommonViewport([], byCount)).toBeNull();
  });
});
