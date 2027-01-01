import { isSame } from './same';

describe('isSame', () => {
  it('compares what two sheets hold, whatever the order', () => {
    const sheet = { hp: 22, attacks: [{ name: 'Bite', bonus: '+4' }], level: null };
    expect(isSame(sheet, { level: null, attacks: [{ bonus: '+4', name: 'Bite' }], hp: 22 })).toBe(
      true,
    );
    expect(isSame(sheet, { ...sheet, hp: 21 })).toBe(false);
    expect(isSame(sheet, { ...sheet, attacks: [] })).toBe(false);
    expect(isSame({ a: undefined }, { b: undefined })).toBe(false);
  });
});
