export function toNumber(value: FormDataEntryValue | string | number | null | undefined, fallback = 0) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

export function round1(value: number) {
  return Math.round(value * 10) / 10;
}
