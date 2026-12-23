/** One, two, 3 to 10, 11 and up: Arabic counts in its own way. */
export function counted(
  n: number,
  one: string,
  two: string,
  few: string,
  many: string,
): string {
  if (n === 1) return one;
  if (n === 2) return two;
  const last = n % 100;
  return last >= 3 && last <= 10 ? `${n} ${few}` : `${n} ${many}`;
}

/** French and English: one, or a number of them. */
export const some = (n: number, one: string, many: string) =>
  n === 1 ? one : `${n} ${many}`;
