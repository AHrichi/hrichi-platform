/** Counting in Arabic: one, two, 3 to 10, then 11 and up. */
export function counted(
  n: string,
  one: string,
  two: string,
  few: string,
  many: string,
): string {
  if (n === '1') return one;
  if (n === '2') return two;
  const last = Number(n) % 100;
  return last >= 3 && last <= 10 ? `${n} ${few}` : `${n} ${many}`;
}
