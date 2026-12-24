import { describe, expect, it } from 'vitest';
import { amount, catalogTimed, setText, volume } from './unit';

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
});

describe('volume', () => {
  it('leaves out seconds', () => {
    expect(volume([{ weight: 10, repetitions: 8 }, { weight: 10, repetitions: 60, unit: 'seconds' }])).toBe(80);
  });
});
