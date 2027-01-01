import type { SpellChoice } from './choices.ts';
import type { Both } from './both.ts';
import { SPELLS } from './spell-list.ts';

/** How the words of a higher slot start on a sheet. */
const HIGHER: Both = ['Higher slot or level: ', 'Emplacement ou niveau plus haut : '];

/** Gives every spell of the free rules, complete, in the language of the reader. */
export function readySpells(language: 'en' | 'fr'): SpellChoice[] {
  const at = language === 'en' ? 0 : 1;
  return SPELLS.map(
    ([level, roles, name, school, time, range, duration, parts, effect, text, more]) => ({
      id: `spell.${name[0]}`,
      own: false,
      name: name[at],
      names: [...name],
      level,
      roles: roles.split(' '),
      effect: effect[at],
      range: range[at],
      duration: duration[at],
      description: [
        `${time[at]}. ${parts[at]}.`,
        text[at],
        ...(more[at] ? [`${HIGHER[at]}${more[at]}`] : []),
      ].join('\n'),
      facts: {
        school: school[at],
        time: time[at],
        parts: parts[at],
        text: text[at],
        more: more[at],
        full: at ? [text[0], more[0]].filter(Boolean).join('\n') : '',
      },
    }),
  );
}
