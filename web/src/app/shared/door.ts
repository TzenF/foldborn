import { Component, computed, input } from '@angular/core';
import type { CampaignContent } from '@rules/campaign';
import { lookOf, pictureOf } from './worlds';

/** The outline of each door, in a drawing 240 units wide and 390 high whose floor is at 360. */
const SHAPES = {
  arch: 'M30 360V141Q30 66 120 30Q210 66 210 141V360Z',
  hatch: 'M64 360L30 316V74L64 30H176L210 74V316L176 360Z',
  shutter: 'M30 360V30H210V360Z',
  temple: 'M22 360L52 30H188L218 360Z',
  port: 'M30 240a90 120 0 0 1 180 0a90 120 0 0 1 -180 0Z',
  cave: 'M30 360L38 160L64 78L92 40L134 30L166 82L210 180L216 360Z',
};
const FRAMES = {
  arch: '#8a7560',
  hatch: '#9aa6c2',
  shutter: '#8c5633',
  temple: '#7e7c4e',
  port: '#bc8646',
  cave: '#5e3a3c',
};
let count = 0;

/** The door that leads to a campaign, open on its landscape. */
@Component({
  selector: 'app-door',
  template: `
    <svg viewBox="0 0 240 390" aria-hidden="true">
      <defs>
        <clipPath [attr.id]="id + '-shape'"><path [attr.d]="shape()" /></clipPath>
        <radialGradient [attr.id]="id + '-glow'">
          <stop offset="0" [attr.stop-color]="look().glow" stop-opacity=".6" />
          <stop offset="1" [attr.stop-color]="look().glow" stop-opacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="120" cy="195" rx="200" ry="260" [attr.fill]="'url(#' + id + '-glow)'" />
      <path d="M24 360H216L250 392H-10Z" [attr.fill]="look().glow" opacity=".5" />
      <g [attr.stroke-linejoin]="round() ? 'round' : 'miter'">
        <path [attr.d]="shape()" fill="#0b0810" stroke="#0b0810" stroke-width="40" />
        <path [attr.d]="shape()" [attr.fill]="frame()" [attr.stroke]="frame()" stroke-width="29" />
        <path [attr.d]="shape()" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="3" />
      </g>
      <image
        x="20"
        y="28"
        width="200"
        height="334"
        preserveAspectRatio="xMidYMid slice"
        [attr.href]="picture()"
        [attr.clip-path]="'url(#' + id + '-shape)'"
      />
    </svg>
  `,
  styles: `
    :host,
    svg {
      display: block;
      width: 100%;
      overflow: visible;
    }
  `,
})
export class Door {
  readonly campaign = input.required<Pick<CampaignContent, 'world' | 'imageId' | 'useImage'>>();
  protected readonly id = `door-${count++}`;
  protected readonly look = computed(() => lookOf(this.campaign().world));
  protected readonly shape = computed(() => SHAPES[this.look().frame]);
  protected readonly frame = computed(() => FRAMES[this.look().frame]);
  protected readonly round = computed(() => ['port', 'cave'].includes(this.look().frame));
  protected readonly picture = computed(() => pictureOf(this.campaign()));
}
