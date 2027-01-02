import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { type Loot, NO_COINS, type Treasure } from '@rules/loot';
import { Api } from '../../core/api';
import { byId, cursorIn, settle, type } from '../../testing/page';
import { BRANN, INN, MILL, MIRA, SKELETON, THING, TRUTH, WREN } from '../../testing/samples';
import { LootPage } from './loot';

const RING: Loot = {
  id: 'ring',
  name: 'Ring of the captain',
  hides: 'It calls the drowned.',
  chapterId: 'below',
  heroId: null,
  quantity: 1,
  truth: null,
};
const AXE: Loot = { ...RING, id: 'axe', name: 'Axe', hides: '', heroId: 'brann' };
const POTIONS: Loot = { ...RING, id: 'potions', name: 'Potion', hides: '', quantity: 3 };
const FULL: Treasure = {
  loot: [RING, AXE],
  purse: { coins: { ...NO_COINS, gp: 131, sp: 45, cp: 1 }, share: null },
};

describe('LootPage', () => {
  const api = {
    campaign: vi.fn(),
    addLoot: vi.fn<Api['addLoot']>(),
    writeLoot: vi.fn<Api['writeLoot']>(),
    countLoot: vi.fn<Api['countLoot']>(),
    giveLoot: vi.fn<Api['giveLoot']>(),
    takeLootBack: vi.fn<Api['takeLootBack']>(),
    fillPurse: vi.fn<Api['fillPurse']>(),
    sharePurse: vi.fn<Api['sharePurse']>(),
    undoShare: vi.fn<Api['undoShare']>(),
    revealLoot: vi.fn<Api['revealLoot']>(),
  };

  /** Opens the loot of a group of two. */
  async function open(part: Partial<Campaign> = {}) {
    localStorage.setItem('foldborn-language', 'en');
    vi.resetAllMocks();
    const creatures = [BRANN, WREN, SKELETON];
    api.campaign.mockResolvedValue({ ...MILL, creatures, ...FULL, ...part });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(LootPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.detectChanges();
    await settle(fixture);
    const root: HTMLElement = fixture.nativeElement;
    /** Clicks an element, waits for the server, and lets the page follow. */
    const click = async (id: string, at = 0) => {
      root.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)[at]!.click();
      await settle(fixture);
    };
    return { fixture, root, click };
  }

  it('shows what nobody carries, what it hides, and what was given', async () => {
    const { root } = await open();
    const waiting = byId(root, 'to-give').textContent!;
    expect(waiting).toContain('Ring of the captain');
    expect(waiting).toContain('For you alone: It calls the drowned.');
    expect(waiting).toContain('Found in “Below the mill”');
    expect(byId(root, 'given').textContent!.replace(/\s+/g, ' ')).toContain('Brann carries Axe');
  });

  it('keeps a curse in sight of the game master, even once the item is known', async () => {
    const cursed = { ...AXE, name: TRUTH.name, hides: 'It never lets go.' };
    const loot = [{ ...cursed, truth: { ...TRUTH, revealed: true } }];
    const { root } = await open({ loot });
    expect(byId(root, 'given').textContent).toContain('For you alone: It never lets go.');
  });

  it('gives an item with one click, and takes it back', async () => {
    const { root, click } = await open();
    const given = { ...FULL, loot: [{ ...RING, heroId: 'wren' }, AXE] };
    api.giveLoot.mockResolvedValue(given);
    api.takeLootBack.mockResolvedValue(FULL);
    await click('give', 1);
    expect(api.giveLoot).toHaveBeenCalledWith('ring', 'wren', 1);
    expect(root.querySelector('[data-testid="to-give"]')).toBeNull();
    expect(root.querySelectorAll('[data-testid="given"]')).toHaveLength(2);
    await click('take-back', 1);
    expect(api.takeLootBack).toHaveBeenCalledWith('ring');
    expect(byId(root, 'to-give').textContent).toContain('Ring');
  });

  it('notes an item with Enter, and keeps it in the field when that fails', async () => {
    const { fixture, root } = await open();
    const field = byId<HTMLInputElement>(root, 'new-loot');
    type(field, '2 spyglasses');
    fixture.detectChanges();
    type(byId<HTMLInputElement>(root, 'new-hides'), 'Cracked');
    api.addLoot.mockRejectedValueOnce(new Error('No connection'));
    api.addLoot.mockResolvedValueOnce({
      ...FULL,
      loot: [...FULL.loot, { ...RING, id: 'spyglass', name: 'Spyglass' }],
    });
    /** Presses Enter in the form. */
    const enter = async () => {
      root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle(fixture);
    };
    await enter();
    expect(field.value).toBe('2 spyglasses');
    expect(byId(root, 'new-loot').closest('app-note-loot')!.textContent).toContain('not kept');
    await enter();
    expect(api.addLoot).toHaveBeenLastCalledWith('mill', {
      name: 'spyglasses',
      hides: 'Cracked',
      chapterId: null,
      quantity: 2,
    });
    expect(field.value).toBe('');
    expect(root.querySelectorAll('[data-testid="to-give"]')).toHaveLength(2);
  });

  it('corrects an item', async () => {
    const { root, click } = await open();
    api.writeLoot.mockResolvedValue(FULL);
    await click('correct');
    expect(cursorIn()).toBe('name');
    byId<HTMLInputElement>(root, 'name').value = 'Ring';
    await click('keep');
    expect(cursorIn()).toBe('correct');
    expect(api.writeLoot).toHaveBeenCalledWith('ring', {
      name: 'Ring',
      hides: 'It calls the drowned.',
    });
  });

  it('counts what is used, one click each, even when the clicks are quick', async () => {
    const { root, fixture, click } = await open({ loot: [POTIONS] });
    api.countLoot.mockImplementation(async (_, quantity) => ({
      ...FULL,
      loot: [{ ...POTIONS, quantity }],
    }));
    byId(root, 'one-less').click();
    byId(root, 'one-less').click();
    await settle(fixture);
    expect(api.countLoot.mock.calls).toEqual([
      ['potions', 2],
      ['potions', 1],
    ]);
    expect(byId<HTMLInputElement>(root, 'quantity').value).toBe('1');
    await click('one-more');
    expect(api.countLoot).toHaveBeenLastCalledWith('potions', 2);
    type(byId<HTMLInputElement>(root, 'quantity'), '12');
    await settle(fixture);
    expect(api.countLoot).toHaveBeenLastCalledWith('potions', 12);
  });

  it('takes out what is used up, or removed, and can undo it', async () => {
    const { root, click } = await open();
    api.countLoot
      .mockResolvedValueOnce({ ...FULL, loot: [AXE] })
      .mockResolvedValueOnce(FULL)
      .mockResolvedValueOnce({ ...FULL, loot: [RING] })
      .mockResolvedValueOnce(FULL);
    await click('one-less');
    expect(api.countLoot).toHaveBeenLastCalledWith('ring', 0);
    expect(root.querySelector('[data-testid="to-give"]')).toBeNull();
    expect(byId(root, 'removed').textContent).toContain('No more “Ring of the captain”.');
    await click('undo-remove');
    expect(api.countLoot).toHaveBeenLastCalledWith('ring', 1);
    expect(byId(root, 'to-give').textContent).toContain('Ring');
    expect(root.querySelector('[data-testid="removed"]')).toBeNull();

    // The same for what someone carries.
    await click('remove', 1);
    expect(api.countLoot).toHaveBeenLastCalledWith('axe', 0);
    expect(root.querySelector('[data-testid="given"]')).toBeNull();
    await click('undo-remove');
    expect(byId(root, 'given').textContent).toContain('Axe');
  });

  it('gives one at a time, or the whole lot', async () => {
    const { root, click } = await open({ loot: [POTIONS] });
    api.giveLoot.mockResolvedValue({ ...FULL, loot: [{ ...POTIONS, quantity: 2 }] });
    expect(byId(root, 'to-give').textContent).toContain('Give 1 to');
    await click('give');
    expect(api.giveLoot).toHaveBeenLastCalledWith('potions', 'brann', 1);
    await click('whole-lot');
    expect(byId(root, 'to-give').textContent).toContain('Give all 2 to');
    await click('give', 1);
    expect(api.giveLoot).toHaveBeenLastCalledWith('potions', 'wren', 2);
    expect(byId(root, 'to-give').textContent).toContain('Give 1 to');
  });

  it('says what each one would receive, shares, and undoes it', async () => {
    const { root, click } = await open();
    expect(byId(root, 'share').textContent).toContain('Share between the two');
    expect(byId(root, 'each').textContent!.replace(/\s+/g, ' ').trim()).toBe(
      'Each receives 65 gold and 22 silver on their sheet. 1 gold, 1 silver and 1 copper will stay in the purse.',
    );
    const share = { coins: { ...NO_COINS, gp: 65, sp: 22 }, heroIds: ['brann', 'wren'] };
    const coins = { ...NO_COINS, gp: 1, sp: 1, cp: 1 };
    api.sharePurse.mockResolvedValue({ ...FULL, purse: { coins, share } });
    api.undoShare.mockResolvedValue(FULL);
    await click('share');
    expect(byId(root, 'received').textContent).toContain('Shared: 65 gold and 22 silver each');
    expect(root.querySelector('[data-testid="share"]')).toBeNull();
    await click('undo-share');
    expect(byId(root, 'purse').textContent).toContain('131');
  });

  it('adds coins or spends them, never more than there are', async () => {
    const { root, click, fixture } = await open();
    api.fillPurse.mockResolvedValue(FULL);
    await click('change-purse');
    expect(cursorIn()).toMatch(/^amount-/);
    /** Writes an amount of gold. */
    const amount = (value: string) => {
      type(byId<HTMLInputElement>(root, 'amount-gp'), value);
      fixture.detectChanges();
    };
    amount('200');
    expect(byId<HTMLButtonElement>(root, 'spend-coins').disabled).toBe(true);
    amount('30');
    await click('spend-coins');
    expect(api.fillPurse).toHaveBeenCalledWith('mill', { ...NO_COINS, gp: -30 });
    expect(root.querySelector('[data-testid="amount-gp"]')).toBeNull();
    expect(cursorIn()).toBe('change-purse');
    await click('change-purse');
    amount('5');
    await click('add-coins');
    expect(api.fillPurse).toHaveBeenLastCalledWith('mill', { ...NO_COINS, gp: 5 });
  });

  it('reveals what an item is, wherever it is, and can hide it again', async () => {
    const { root, click } = await open({ loot: [THING] });
    const known = { ...THING, name: TRUTH.name, truth: { ...TRUTH, revealed: true } };
    expect(byId(root, 'to-give').textContent).toContain('For you alone: Cloak of Protection.');
    api.revealLoot
      .mockResolvedValueOnce({ ...FULL, loot: [known] })
      .mockResolvedValueOnce({ ...FULL, loot: [{ ...THING, heroId: 'wren' }] })
      .mockResolvedValueOnce({ ...FULL, loot: [{ ...known, heroId: 'wren' }] });
    await click('reveal');
    expect(api.revealLoot).toHaveBeenLastCalledWith('thing', true);
    expect(byId(root, 'to-give').querySelector('strong')!.textContent).toBe('Cloak of Protection');
    expect(byId(root, 'revealed').textContent).toContain('“A grey cloak” is now');
    await click('undo-reveal');
    expect(api.revealLoot).toHaveBeenLastCalledWith('thing', false);
    expect(byId(root, 'given').textContent).toContain('A grey cloak');
    await click('reveal');
    expect(byId(root, 'given').textContent).toContain('Cloak of Protection');
  });

  it('leads to the magic items and to the shops', async () => {
    const { root, fixture } = await open({ shops: [INN], creatures: [BRANN, MIRA] });
    fixture.componentRef.setInput('map', 'crypt');
    fixture.detectChanges();
    expect(byId(root, 'choose-magic').getAttribute('href')).toBe(
      '/campaigns/mill/loot/items?map=crypt',
    );
    expect(byId(root, 'open-shop').getAttribute('href')).toBe(
      '/campaigns/mill/shops/inn?map=crypt',
    );
  });

  it('keeps the page as it was when the server does not answer', async () => {
    const { root, click } = await open();
    api.giveLoot.mockRejectedValue(new Error('No connection'));
    await click('give');
    expect(byId(root, 'to-give').textContent).toContain('Ring');
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('not kept');
  });
});
