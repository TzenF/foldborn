import {
  Component,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { POWERS, hpOf, nearestPower, powerText, xpOf } from '@rules/difficulty';
import { type ReadyMonster, twinOf } from '@rules/monsters';
import { Language } from '../../../core/language';
import { cursor } from '../../../shared/cursor';
import { HeroStore } from '../hero-store';

/** The power of an enemy, chosen by comparing its hit points with those of the official monsters. */
@Component({
  selector: 'app-power-field',
  templateUrl: './power-field.html',
  styleUrl: './power-field.scss',
  host: { '(focusout)': 'leave($event)', '(keydown.escape)': 'close()' },
})
export class PowerField {
  /** The reader came for this field: the cursor is there at once. */
  readonly isAwaited = input(false, { transform: booleanAttribute });
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly store = inject(HeroStore);
  protected readonly powerText = powerText;
  protected readonly xpOf = xpOf;
  protected readonly power = computed(() => this.store.sheet().power);
  protected readonly isOpen = signal(false);
  private readonly monsters = signal<readonly ReadyMonster[]>([]);
  /** The power whose monsters have the closest hit points: a piece of advice, never a choice. */
  protected readonly nearest = computed(() => {
    const { maxHp } = this.store.sheet();
    return maxHp === null ? null : nearestPower(maxHp);
  });
  /** Every power, with what the official monsters look like. */
  protected readonly rows = computed(() => {
    const { foe } = this.t();
    return POWERS.map((power) => {
      const hp = hpOf(power);
      return {
        power,
        hp: hp ? foe.hpRange(hp[0], hp[2]) : foe.noMonster,
        xp: foe.xp(xpOf(power)),
      };
    });
  });
  /** What the advice rests on: a monster with the same hit points, if there is one. */
  protected readonly advice = computed(() => {
    const { foe } = this.t();
    const { maxHp } = this.store.sheet();
    const power = this.nearest();
    if (maxHp === null || power === null) return foe.hpUnknown;
    const at = this.at();
    const like = this.monsters()
      .filter((monster) => monster.hp === maxHp && monster.power === power)
      .sort((a, b) => a.name[at].localeCompare(b.name[at], this.language.code()))[0];
    if (!like) return foe.nearest(maxHp, powerText(power));
    return foe.alike(maxHp, like.name[at], !!like.feminine, powerText(power));
  });
  /** What to accept in one click, when the enemy has the name of a monster of the rules. */
  protected readonly offer = computed(() => {
    const name = this.store.hero()?.name ?? '';
    const twin = this.power() === null && twinOf(this.monsters(), name, this.store.sheet().maxHp);
    if (!twin) return null;
    const words = this.t().foe.sameAs(powerText(twin.power), twin.name[this.at()], !!twin.feminine);
    return { power: twin.power, words };
  });
  /** Which of the two names of a monster the reader reads. */
  private readonly at = computed(() => (this.language.code() === 'en' ? 0 : 1));
  private readonly opener = viewChild.required<ElementRef<HTMLButtonElement>>('opener');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly cursorTo = cursor();

  /** Brings the monsters of the rules only for an enemy that could take the power of one. */
  constructor() {
    if (this.power() === null) this.bring();
    afterNextRender(() => this.isAwaited() && this.opener().nativeElement.focus());
  }

  /** Opens the list on the power of the enemy, or on the one to advise; closes it if it was open. */
  protected toggle(): void {
    if (this.isOpen()) return this.close();
    this.bring();
    this.isOpen.set(true);
    this.cursorTo(() => this.buttonOf(this.power() ?? this.nearest()));
  }

  /** Keeps a power, or none. */
  protected choose(power: number | null): void {
    this.store.set({ power });
    this.isOpen.set(false);
    this.cursorTo(() => this.opener());
  }

  /** Closes the list and changes nothing. */
  protected close(): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.cursorTo(() => this.opener());
  }

  /** Closes the list when the reader goes elsewhere on the page. */
  protected leave({ relatedTarget }: FocusEvent): void {
    if (!this.host.contains(relatedTarget as Node | null)) this.isOpen.set(false);
  }

  /** Goes from one power to the next with the arrow keys. */
  protected step(event: KeyboardEvent): void {
    const isDown = event.key === 'ArrowDown';
    if (!isDown && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const row = (event.target as HTMLElement).closest('li');
    const next = isDown ? row?.nextElementSibling : row?.previousElementSibling;
    next?.querySelector('button')?.focus();
  }

  /** Loads the monsters of the rules, once. */
  private bring(): void {
    if (this.monsters().length) return;
    void import('@rules/monster-list').then(({ MONSTERS }) => this.monsters.set(MONSTERS));
  }

  /** Finds the button of a power, and brings it into sight. */
  private buttonOf(power: number | null): ElementRef<HTMLElement> | undefined {
    const button = this.list()?.nativeElement.querySelector<HTMLElement>(
      power === null ? 'button' : `[data-power="${power}"]`,
    );
    for (const part of [this.panel()?.nativeElement, button])
      part?.scrollIntoView?.({ block: 'nearest' });
    return button ? new ElementRef(button) : undefined;
  }
}
