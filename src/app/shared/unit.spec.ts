import { describe, expect, it } from 'vitest';
import { amount, catalogTimed, fromKg, parseDecimal, setText, toKg, weightText } from './unit';

describe('catalogTimed', () => {
  it('marks holds by the English name', () => {
    expect(catalogTimed('Weighted front plank')).toBe(true);
    expect(catalogTimed('Handstand')).toBe(true);
  });
  it('leaves moves that only sound like a hold', () => {
    for (const name of ['Handstand push-up', 'Push-up to side plank', 'Front lever reps', 'Lever leg extension']) expect(catalogTimed(name)).toBe(false);
  });
});

describe('texts', () => {
  it('writes seconds with their unit and reps as a number', () => {
    expect(amount(45, 'seconds')).toBe('45 s');
    expect(amount(8, 'reps')).toBe('8');
    expect(amount(8)).toBe('8');
  });
  it('drops the weight of a hold without weight only', () => {
    expect(setText(0, 45, 'seconds')).toBe('45 s');
    expect(setText(10, 45, 'seconds')).toBe('10 kg × 45 s');
    expect(setText(0, 12)).toBe('0 kg × 12');
  });
  it('writes a set in the unit it was logged in', () => expect(setText(54.43, 8, 'reps', 'lb')).toBe('120 lb × 8'));
});

describe('pounds', () => {
  it('are kept as kilos', () => expect(toKg(120, 'lb')).toBe(54.43));
  it('come back as they were written', () => {
    for (let quarter = 0; quarter <= 4000; quarter++) expect(fromKg(toKg(quarter / 4, 'lb'), 'lb')).toBe(quarter / 4);
  });
  it('leave kilos alone', () => {
    expect(toKg(61.25)).toBe(61.25);
    expect(weightText(61.25)).toBe('61.25 kg');
  });
});

describe('parseDecimal', () => {
  it('takes a comma or a point', () => {
    expect(parseDecimal('62,5')).toBe(62.5);
    expect(parseDecimal('62.5')).toBe(62.5);
    expect(parseDecimal('62,')).toBe(62);
    expect(parseDecimal(',5')).toBe(0.5);
  });
  it('tells empty from wrong', () => {
    expect(parseDecimal(' ')).toBeNull();
    for (const s of ['abc', '1.2.3', '-5', ',', '1e3']) expect(parseDecimal(s)).toBeNaN();
  });
});
