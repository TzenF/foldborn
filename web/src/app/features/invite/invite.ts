import { Component, computed, inject, input, output, signal } from '@angular/core';
import { linkOf } from '@rules/invitation';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';
import { Qr } from '../../shared/qr';

/** How the players come in: the QR code, or an address and four digits. */
@Component({
  selector: 'app-invite',
  imports: [Qr],
  template: `
    <h2>{{ t().table.invite }}</h2>
    @if (invitations.hasFailed()) {
      <p role="alert" class="error" data-testid="invite-failed">{{ t().table.failed }}</p>
      <button type="button" class="button" data-testid="invite-retry" (click)="open()">
        {{ t().table.retry }}
      </button>
    } @else if (invitations.now(); as now) {
      @if (address(); as at) {
        <p class="soft">{{ t().table.devices }}</p>
        <ol>
          <li>{{ t().table.sameWifi }}</li>
          <li>{{ t().table.scan }}</li>
        </ol>
        <app-qr data-testid="qr" [text]="link()" />
        <p class="count" role="status" data-testid="count">{{ t().table.linked(now.screens) }}</p>
        <h3>{{ t().table.noCamera }}</h3>
        <p class="soft">{{ t().table.typeAddress }}</p>
        <p class="address" data-testid="address" [class.long]="at.length > 22">{{ at }}</p>
        <p
          class="code"
          role="img"
          data-testid="code"
          [attr.aria-label]="t().table.codeIs(now.code)"
        >
          @for (digit of now.code; track $index) {
            <span>{{ digit }}</span>
          }
        </p>
        @if (now.addresses.length > 1) {
          <button type="button" class="link" data-testid="other-address" (click)="another()">
            {{ t().table.otherAddress }}
          </button>
        }
      } @else {
        <p role="alert" data-testid="no-address">{{ t().table.noAddress }}</p>
      }
    }
    <button type="button" class="button" data-testid="invite-close" (click)="closed.emit()">
      {{ back() }}
    </button>
  `,
  styleUrl: './invite.scss',
})
export class Invite {
  readonly mapId = input.required<string>();
  /** The map waits: the players see the landscape until the fight begins. */
  readonly hidden = input(false);
  /** The words of the button that leaves. */
  readonly back = input.required<string>();
  readonly closed = output();
  protected readonly t = inject(Language).texts;
  protected readonly invitations = inject(Invitations);
  /** Which address is shown, when the computer has several. */
  private readonly at = signal(0);
  protected readonly address = computed(() => {
    const addresses = this.invitations.now()?.addresses ?? [];
    return addresses[this.at() % addresses.length];
  });
  protected readonly link = computed(() =>
    linkOf(this.address() ?? '', this.invitations.now()?.code ?? ''),
  );

  /** Opens the invitation, unless it already is. */
  ngOnInit(): void {
    if (!this.invitations.now()) void this.open();
  }

  /** Opens the invitation. */
  protected open(): Promise<void> {
    return this.invitations.open(this.mapId(), this.hidden());
  }

  /** Shows the next address. */
  protected another(): void {
    this.at.update((at) => at + 1);
  }
}
