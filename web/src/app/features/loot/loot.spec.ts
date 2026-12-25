import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { type Loot, NO_COINS, type Treasure } from '@rules/loot';
import { Api } from '../../core/api';
import { byId, settle, type } from '../../testing/page';
import { BRANN, MILL, SKELETON, WREN } from '../../testing/samples';
import { LootPage } from './loot';

const RING: Loot = {
  id: 'ring',
  name: 'Ring of the captain',
  hides: 'It calls the drowned.',
  chapterId: 'below',
  heroId: null,
};
const AXE: Loot = { ...RING, id: 'axe', name: 'Axe', hides: '', heroId: 'brann' };
const FULL: Treasure = {
  loot: [RING, AXE],
  purse: { coins: { ...NO_COINS, gp: 131, sp: 45, cp: 1 }, share: null },
};

describe('LootPage', () => {
  const api = {
    campaign: vi.fn(),
    addLoot: vi.fn<Api['addLoot']>(),
    writeLoot: vi.fn<Api['writeLoot']>(),
    dropLoot: vi.fn<Api['dropLoot']>(),
    giveLoot: vi.fn<Api['giveLoot']>(),
    fillPurse: vi.fn<Api['fillPurse']>(),
    sharePurse: vi.fn<Api['sharePurse']>(),
    undoShare: vi.fn<Api['undoShare']>(),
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

  it('gives an item with one click, and takes it back', async () => {
    const { root, click } = await open();
    const given = { ...FULL, loot: [{ ...RING, heroId: 'wren' }, AXE] };
    api.giveLoot.mockResolvedValueOnce(given).mockResolvedValueOnce(FULL);
    await click('give', 1);
    expect(api.giveLoot).toHaveBeenCalledWith('ring', 'wren');
    expect(root.querySelector('[data-testid="to-give"]')).toBeNull();
    expect(root.querySelectorAll('[data-testid="given"]')).toHaveLength(2);
    await click('take-back', 1);
    expect(api.giveLoot).toHaveBeenLastCalledWith('ring', null);
    expect(byId(root, 'to-give').textContent).toContain('Ring');
  });

  it('notes an item with Enter, and keeps it in the field when that fails', async () => {
    const { fixture, root } = await open();
    const field = byId<HTMLInputElement>(root, 'new-loot');
    type(field, 'Spyglass');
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
    expect(field.value).toBe('Spyglass');
    expect(byId(root, 'new-loot').closest('app-note-loot')!.textContent).toContain('not kept');
    await enter();
    expect(api.addLoot).toHaveBeenLastCalledWith('mill', {
      name: 'Spyglass',
      hides: 'Cracked',
      chapterId: null,
    });
    expect(field.value).toBe('');
    expect(root.querySelectorAll('[data-testid="to-give"]')).toHaveLength(2);
  });

  it('corrects an item, and forgets it after asking', async () => {
    const { root, click } = await open();
    api.writeLoot.mockResolvedValue(FULL);
    api.dropLoot.mockResolvedValue({ ...FULL, loot: [] });
    await click('correct');
    byId<HTMLInputElement>(root, 'name').value = 'Ring';
    await click('keep');
    expect(api.writeLoot).toHaveBeenCalledWith('ring', {
      name: 'Ring',
      hides: 'It calls the drowned.',
    });
    await click('correct');
    const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    await click('remove');
    expect(api.dropLoot).not.toHaveBeenCalled();
    await click('remove');
    expect(api.dropLoot).toHaveBeenCalledWith('ring');
    ask.mockRestore();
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
    await click('change-purse');
    amount('5');
    await click('add-coins');
    expect(api.fillPurse).toHaveBeenLastCalledWith('mill', { ...NO_COINS, gp: 5 });
  });

  it('keeps the page as it was when the server does not answer', async () => {
    const { root, click } = await open();
    api.giveLoot.mockRejectedValue(new Error('No connection'));
    await click('give');
    expect(byId(root, 'to-give').textContent).toContain('Ring');
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('not kept');
  });
});
