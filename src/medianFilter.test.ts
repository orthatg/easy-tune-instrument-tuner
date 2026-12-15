import { describe, expect, it } from 'vitest';
import { createMedianFilter } from './medianFilter';

describe('median filter', () => {
  it('passes the first reading straight through', () => {
    expect(createMedianFilter(5).push(440)).toBe(440);
  });

  it('ignores a single outlier in a steady run', () => {
    const filter = createMedianFilter(5);
    [440, 441, 439, 440].forEach((v) => filter.push(v));
    expect(filter.push(880)).toBe(440);
  });

  it('follows a real change once it fills most of the window', () => {
    const filter = createMedianFilter(5);
    [440, 440, 440, 440, 440].forEach((v) => filter.push(v));
    expect(filter.push(330)).toBe(440);
    expect(filter.push(330)).toBe(440);
    expect(filter.push(330)).toBe(330);
  });

  it('starts over after reset', () => {
    const filter = createMedianFilter(5);
    [440, 440, 440].forEach((v) => filter.push(v));
    filter.reset();
    expect(filter.push(330)).toBe(330);
  });
});
