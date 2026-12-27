import { Component, inject } from '@angular/core';
import { HIDEABLE, type Hideable } from '@rules/choices';
import { Language } from '../../core/language';
import { OwnStore } from './own-store';

/** What a campaign offers: everything at first, less what does not exist in its world. */
@Component({
  selector: 'app-offers',
  template: `
    <h2>{{ t().choices.offers.title }}</h2>
    <p class="soft">{{ t().choices.offers.help }}</p>
    @for (group of groups; track group) {
      <button
        type="button"
        role="switch"
        [attr.data-testid]="'offer-' + group"
        [attr.aria-checked]="isOn(group)"
        (click)="store.offer(group, !isOn(group))"
      >
        <span>
          <strong>{{ t().choices.offers.groups[group] }}</strong>
          <span class="soft">{{
            group === 'own'
              ? t().choices.offers.count(store.own().length)
              : t().choices.offers.examples[group]
          }}</span>
        </span>
        <i aria-hidden="true"></i>
      </button>
    }
    @if (store.hasFailed()) {
      <p class="error" role="alert">{{ t().choices.own.failed }}</p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
      padding: $space-8 $gutter $space-8 $space-12;
      background: $color-ground-deep;
    }
    h2 {
      font-size: $title-md;
    }
    h2 + p {
      margin: $space-3 0 $space-4;
    }
    button {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $space-4;
      width: 100%;
      padding: $space-3 0;
      border: 0;
      border-top: $line solid color-mix(in srgb, $color-soft 25%, transparent);
      background: none;
      text-align: left;
      cursor: pointer;
      &:hover i {
        outline: $line solid $color-soft;
      }
    }
    strong,
    span .soft {
      display: block;
    }
    i {
      flex: none;
      width: 3.875rem;
      height: 2rem;
      padding: $space-1;
      background: $color-black;
      &::before {
        content: '';
        display: block;
        width: 1.5rem;
        height: 1.5rem;
        background: $color-soft;
      }
    }
    [aria-checked='true'] i {
      background: $color-text;
      &::before {
        margin-left: auto;
        background: $color-ground;
      }
    }
    @media (max-width: $medium) {
      :host {
        padding-left: $gutter;
      }
    }
  `,
})
export class Offers {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(OwnStore);
  protected readonly groups = HIDEABLE;

  /** Tells whether the campaign offers a group. */
  protected isOn(group: Hideable): boolean {
    return !this.store.hidden().includes(group);
  }
}
