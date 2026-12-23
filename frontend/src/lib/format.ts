export const money = (dollars: number) => `$${dollars.toLocaleString("en-US")}`;

/** For chart axes: $0, $500, $120K, $1.5M. */
export function shortMoney(dollars: number): string {
  const shorten = (amount: number, letter: string) => `$${Number(amount.toFixed(1))}${letter}`;
  if (dollars >= 1_000_000_000) return shorten(dollars / 1_000_000_000, "B");
  if (dollars >= 1_000_000) return shorten(dollars / 1_000_000, "M");
  if (dollars >= 1_000) return shorten(dollars / 1_000, "K");
  return `$${dollars}`;
}

/** "1 deal", "4 deals", "no deals" */
export function count(number: number, noun: string, plural = `${noun}s`): string {
  if (number === 0) return `no ${plural}`;
  return `${number.toLocaleString("en-US")} ${number === 1 ? noun : plural}`;
}
