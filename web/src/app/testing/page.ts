import type { ComponentFixture } from '@angular/core/testing';

/** Lets forms open in jsdom versions that do not know how to show a dialog. */
export function supportDialogs(): void {
  const dialog = HTMLDialogElement.prototype;
  dialog.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  dialog.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
}

/** Finds a tested element by its data-testid. */
export function byId<T extends Element = HTMLElement>(root: HTMLElement, id: string): T {
  const found = root.querySelector<T>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`Nothing on the page is marked ${id}`);
  return found;
}

/** Says which tested element has the cursor; nothing when the cursor is lost. */
export function cursorIn(): string | undefined {
  return (document.activeElement as HTMLElement | null)?.dataset['testid'];
}

/** Chooses a file in a file field. */
export async function choose(field: HTMLElement, file: File): Promise<void> {
  Object.defineProperty(field, 'files', { value: [file], configurable: true });
  Object.defineProperty(field, 'value', { value: '', writable: true, configurable: true });
  field.dispatchEvent(new Event('change'));
}

/** Types in a field, the way a reader does. */
export function type(field: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  field.value = value;
  field.dispatchEvent(new Event('input'));
  field.dispatchEvent(new Event('change'));
}

/** Waits for the answers of the server, then lets the page follow. */
export async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
  await fixture.whenStable();
}
