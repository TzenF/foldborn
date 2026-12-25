import { describe, expect, it } from 'vitest';
import { addressesOf, isCode, linkOf } from '../src/invitation.ts';

describe('an invitation', () => {
  it('has a code of four digits', () => {
    expect(['4729', '0007'].every(isCode)).toBe(true);
    expect(['472', '47290', '47a9', '', ' 4729'].some(isCode)).toBe(false);
  });

  it('gives the short addresses first, and forgets the one that leads nowhere', () => {
    const raw = '2a01:cb00:1::20\n192.0.0.2\n172.20.10.3\n\n';
    expect(addressesOf(raw)).toEqual(['172.20.10.3:4310', '[2a01:cb00:1::20]:4310']);
    expect(addressesOf('')).toEqual([]);
    expect(addressesOf('<script>\n999')).toEqual([]);
  });

  it('puts the code in the link to scan', () => {
    expect(linkOf('172.20.10.3:4310', '0007')).toBe('http://172.20.10.3:4310/0007');
  });
});
