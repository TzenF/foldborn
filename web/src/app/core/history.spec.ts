import type { Versioned } from './api';
import { Autosave } from './autosave';
import { History } from './history';

/** Saves a word without any server. */
class WordSave extends Autosave<string> {
  readonly sent: string[] = [];

  /** Remembers what was sent. */
  protected override async send(version: number, word: string): Promise<Versioned> {
    this.sent.push(word);
    return { version: version + 1 };
  }
}

describe('History', () => {
  /** Opens a word to change. */
  function open() {
    const save = new WordSave('');
    save.open(1, 'one');
    return { save, history: new History(save) };
  }

  it('goes back one action at a time, and saves what comes back', async () => {
    const { save, history } = open();
    history.commit('two');
    history.commit('three');
    history.undo();
    expect(save.current()).toBe('two');
    history.undo();
    expect(save.current()).toBe('one');
    expect(history.canUndo()).toBe(false);
    history.undo();
    expect(save.current()).toBe('one');
    await save.settled();
    expect(save.sent.at(-1)).toBe('one');
  });

  it('tidies up what must not come back', () => {
    const { save, history } = open();
    history.commit('two');
    history.undo((word) => word.toUpperCase());
    expect(save.current()).toBe('ONE');
  });

  it('leaves no trace of an action that changed nothing', () => {
    const { history } = open();
    history.commit('one');
    expect(history.canUndo()).toBe(false);
  });

  it('forgets the past when something else is read', () => {
    const { save, history } = open();
    history.commit('two');
    history.forget();
    history.undo();
    expect(save.current()).toBe('two');
  });
});
