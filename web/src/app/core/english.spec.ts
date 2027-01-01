import { several } from './english';

describe('The English words', () => {
  it.each([
    ['Ghoul', 'Ghouls'],
    ['Dire Wolf', 'Dire Wolves'],
    ['Werewolf', 'Werewolves'],
    ['Spy', 'Spies'],
    ['Lich', 'Liches'],
    ['Violet Fungus', 'Violet Fungi'],
    ['Djinni', 'Djinn'],
    ['Vampire Spawn', 'Vampire Spawn'],
    ['Swarm of Bats', 'Swarms of Bats'],
    ['Will-o’-Wisp', 'Will-o’-Wisps'],
    ['Half-Dragon', 'Half-Dragons'],
  ])('put %s in the plural', (name, many) => {
    expect(several(name)).toBe(many);
  });

  it('leave alone what cannot have one', () => {
    expect(several('Guard 3')).toBeNull();
    expect(several('The Warden')).toBeNull();
  });
});
