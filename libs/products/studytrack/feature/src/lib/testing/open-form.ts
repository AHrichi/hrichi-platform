import { type openScreen, settle, text } from './open-screen';

// A form opened on a screen, for the specs of changing the plan.

export type Screen = Awaited<ReturnType<typeof openScreen>>;

export const dialog = ({ root }: Screen) =>
  root.querySelector<HTMLDialogElement>('dialog[open]');

/** A field of the open form, by its label. */
export function field(screen: Screen, label: RegExp) {
  const found = Array.from(
    dialog(screen)?.querySelectorAll('label') ?? [],
  ).find((l) => label.test(text(l)));
  const control = found?.querySelector<HTMLInputElement | HTMLSelectElement>(
    'input, select',
  );
  if (!control) throw new Error(`no field ${label}`);
  return control;
}

export async function fill(screen: Screen, label: RegExp, value: string) {
  const control = field(screen, label);
  control.value = value;
  control.dispatchEvent(new Event('input', { bubbles: true }));
  control.dispatchEvent(new Event('change', { bubbles: true }));
  await settle(screen.harness);
}

export const toast = ({ root }: Screen) => text(root.querySelector('.toast'));
export const card = ({ root }: Screen, heading: string) =>
  Array.from(root.querySelectorAll('st-fold-card')).find((c) =>
    text(c.querySelector('.fold')).startsWith(heading),
  );
