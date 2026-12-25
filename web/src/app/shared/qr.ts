import { Component, computed, inject, input } from '@angular/core';
import { qrCode } from '@rules/qr';
import { Language } from '../core/language';

/** Draws a text as a QR code, with the light margin that scanners need. */
@Component({
  selector: 'app-qr',
  template: `<svg
    role="img"
    shape-rendering="crispEdges"
    [attr.aria-label]="t().table.qrLabel"
    [attr.viewBox]="viewBox()"
  >
    <path [attr.d]="path()" />
  </svg>`,
  styles: `
    @use 'tokens' as *;

    :host,
    svg {
      display: block;
      width: 100%;
    }
    svg {
      background: $color-text;
      fill: $color-ink;
    }
  `,
})
export class Qr {
  readonly text = input.required<string>();
  protected readonly t = inject(Language).texts;
  private readonly code = computed(() => qrCode(this.text()));
  protected readonly viewBox = computed(() => {
    const side = this.code().length + 8;
    return `-4 -4 ${side} ${side}`;
  });
  protected readonly path = computed(() =>
    this.code()
      .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
      .join(''),
  );
}
