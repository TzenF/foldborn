import { Component, computed, inject, input } from '@angular/core';
import { type Params, RouterLink } from '@angular/router';
import type { Creature } from '@rules/campaign';
import { type Shop, inOrder } from '@rules/market';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { ItemIcon } from '../../shared/item-icon';
import { Place } from '../../shared/place';

/** The shops of a campaign, beside its loot. */
@Component({
  selector: 'app-shops-panel',
  imports: [RouterLink, CreatureToken, ItemIcon, Place],
  template: `
    @let words = t().shop;
    <h2>{{ words.title }}</h2>
    @for (one of all(); track one.shop.id) {
      <div class="one" data-testid="shop" [appPlace]="'shop:' + one.shop.id">
        @if (one.keeper; as keeper) {
          <app-creature-token [look]="keeper" />
        } @else {
          <app-item-icon kind="plain" />
        }
        <p>
          <strong>{{ one.shop.name }}</strong>
          <span class="soft">{{ words.selling(one.shop.wares.length) }}</span>
        </p>
        <a
          class="link"
          data-testid="open-shop"
          [attr.aria-label]="words.openIt(one.shop.name)"
          [routerLink]="['/campaigns', campaignId(), 'shops', one.shop.id]"
          [queryParams]="from()"
        >
          {{ words.open }}
        </a>
      </div>
    } @empty {
      <p class="soft">{{ words.none }}</p>
    }
    <a
      class="button"
      data-testid="new-shop"
      [routerLink]="['/campaigns', campaignId(), 'shops', 'new']"
      [queryParams]="from()"
    >
      {{ words.add }}
    </a>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-4;
      padding: $space-6;
      background: $color-panel;
    }
    h2 {
      font-size: $title-sm;
    }
    p {
      line-height: 1.25;
    }
    .one {
      display: flex;
      align-items: center;
      gap: $space-3;
      p {
        flex: 1;
        overflow-wrap: anywhere;
      }
      span {
        display: block;
      }
    }
    app-creature-token,
    app-item-icon {
      flex: none;
      width: $token-sm;
    }
  `,
})
export class ShopsPanel {
  readonly campaignId = input.required<string>();
  readonly shops = input.required<readonly Shop[]>();
  readonly creatures = input.required<readonly Creature[]>();
  /** Where the pages must lead back: a map, a fight. */
  readonly from = input<Params>({});
  protected readonly t = inject(Language).texts;
  protected readonly all = computed(() =>
    inOrder(this.shops()).map((shop) => ({
      shop,
      keeper: this.creatures().find(({ id }) => id === shop.keeperId),
    })),
  );
}
