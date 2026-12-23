/** After a refused save: the first box that is wrong, once it is marked. */
export function focusFirstProblem(host: HTMLElement): void {
  setTimeout(() =>
    host.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
  );
}
