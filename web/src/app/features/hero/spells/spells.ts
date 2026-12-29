import { Component, ElementRef, computed, signal, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ABILITIES,
  type Ability,
  SPELL_LEVELS,
  addLine,
  changeMaxSlots,
  removeLine,
  spendSlot,
} from '@rules/sheet';
import { CreatureToken } from '../../../shared/creature-token';
import { cursor } from '../../../shared/cursor';
import { NumberField, TextField } from '../../../shared/fields';
import { Problem } from '../../../shared/problem';
import { SaveStatusLine } from '../../../shared/save-status';
import { CampaignBar } from '../../campaign/campaign-bar';
import { BonusField, Corrected } from '../bonus';
import { HeroPage } from '../hero-page';
import { HeroStore } from '../hero-store';
import { Pips } from '../../../shared/pips';

/** The spells of a player, level by level, with the slots left. */
@Component({
  selector: 'app-spells',
  imports: [
    CampaignBar,
    RouterLink,
    BonusField,
    Corrected,
    CreatureToken,
    NumberField,
    Pips,
    Problem,
    SaveStatusLine,
    TextField,
  ],
  providers: [HeroStore],
  templateUrl: './spells.html',
  styleUrl: './spells.scss',
})
export class SpellsPage extends HeroPage {
  protected readonly abilities = ABILITIES;
  protected readonly slotLimits = [0, 9] as const;
  protected readonly showAll = signal(false);
  /** The levels to show: those in use and the next one, or all of them. */
  protected readonly levels = computed(() => {
    const { spells, slots } = this.store.sheet();
    const used = [
      ...spells.map(({ level }) => level),
      ...slots.map(({ max }, index) => (max ? index + 1 : 0)),
    ];
    const last = this.showAll() ? SPELL_LEVELS : Math.min(Math.max(...used, 0) + 1, SPELL_LEVELS);
    return Array.from({ length: last + 1 }, (_, level) => ({
      level,
      slots: slots[level - 1],
      spells: spells
        .map((spell, at) => ({ spell, at }))
        .filter(({ spell }) => spell.level === level),
    }));
  });

  private readonly names = viewChildren<ElementRef<HTMLElement>>('name');
  private readonly adders = viewChildren<ElementRef<HTMLElement>>('adder');
  private readonly cursorTo = cursor();

  /** Chooses the ability the spells depend on. */
  protected setAbility(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.store.set({ spellAbility: (value || null) as Ability | null });
  }

  /** Spends a slot, or takes one back. */
  protected spend(level: number, free: 1 | -1): void {
    this.store.apply((sheet) => spendSlot(sheet, level, free === 1 ? -1 : 1));
  }

  /** Changes how many slots a level has. */
  protected setSlots(level: number, max: number | null): void {
    this.store.apply((sheet) => changeMaxSlots(sheet, level, max ?? 0));
  }

  /** Adds an empty spell to a level. */
  protected add(level: number): void {
    this.store.apply((sheet) => addLine(sheet, 'spells', { level }));
    // The page shows the spells by level: the new one comes after all those of its level and below.
    const before = this.store.sheet().spells.filter((spell) => spell.level <= level).length;
    this.cursorTo(() => this.names()[before - 1]);
  }

  /** Removes a spell of a level. */
  protected remove(at: number, level: number): void {
    this.store.apply((sheet) => removeLine(sheet, 'spells', at));
    this.cursorTo(() => this.adders()[level]);
  }
}
