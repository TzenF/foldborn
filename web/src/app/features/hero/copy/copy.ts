import { Component, computed, inject } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  ABILITIES,
  type Ability,
  MAX_SCORE,
  NUMBERS,
  type Skill,
  changeMaxHp,
  signed,
  trainSave,
  trainSkill,
  valueOf,
} from '@rules/sheet';
import { fileUrl } from '../../../core/api';
import { CreatureToken } from '../../../shared/creature-token';
import { NumberField, TextField } from '../../../shared/fields';
import { PdfButton } from '../../../shared/pdf-button';
import { Problem } from '../../../shared/problem';
import { SaveStatusLine } from '../../../shared/save-status';
import { CampaignBar } from '../../campaign/campaign-bar';
import { HeroPage } from '../hero-page';
import { HeroStore } from '../hero-store';
import { Training } from '../../../shared/pips';
import { namedSkills } from '../sheet/skills';

/** The page that copies a received PDF: the file on one side, the essentials of the sheet on the other. */
@Component({
  selector: 'app-copy',
  imports: [
    CampaignBar,
    RouterLink,
    CreatureToken,
    NumberField,
    PdfButton,
    Problem,
    SaveStatusLine,
    TextField,
    Training,
  ],
  providers: [HeroStore],
  templateUrl: './copy.html',
  styleUrl: './copy.scss',
})
export class CopyPage extends HeroPage {
  protected readonly limits = NUMBERS;
  protected readonly scores = [1, MAX_SCORE] as const;
  protected readonly words = ['species', 'role', 'background'] as const;
  protected readonly abilities = ABILITIES;
  protected readonly skills = computed(() => namedSkills(this.t().sheet.skills));
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly address = computed(() => {
    const pdfId = this.store.hero()?.pdfId;
    return pdfId ? fileUrl(pdfId) : null;
  });
  /** The same address, allowed in a frame: it is always one of our own files, checked by the server. The end asks the reader for the whole width. */
  protected readonly frame = computed(() => {
    const address = this.address();
    return (
      address && this.sanitizer.bypassSecurityTrustResourceUrl(`${address}#navpanes=0&view=FitH`)
    );
  });
  /** The player to copy after this one. */
  protected readonly next = computed(() => {
    const heroes = this.store.heroes();
    return heroes[heroes.findIndex(({ id }) => id === this.heroId()) + 1];
  });

  /** Shows what an ability adds. */
  protected bonusOf(ability: Ability): string {
    return signed(valueOf(this.store.sheet(), `mod.${ability}`));
  }

  /** Changes the score of an ability. */
  protected setScore(ability: Ability, score: number | null): void {
    this.store.set({ abilities: { ...this.store.sheet().abilities, [ability]: score } });
  }

  /** Changes the maximum of hit points. */
  protected setMaxHp(maxHp: number | null): void {
    this.store.apply((sheet) => changeMaxHp(sheet, maxHp));
  }

  /** Adds or removes the training of a saving throw. */
  protected trainSave(ability: Ability): void {
    this.store.apply((sheet) => trainSave(sheet, ability));
  }

  /** Goes from untrained to proficient, to expertise, and back. */
  protected trainSkill(skill: Skill): void {
    this.store.apply((sheet) => trainSkill(sheet, skill));
  }
}
