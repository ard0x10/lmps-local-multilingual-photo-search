const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 })

/** Decimal megabytes, the unit browsers and download dialogs show. */
export function megabytes(bytes: number): string {
  return whole.format(bytes / 1_000_000)
}

export function count(n: number): string {
  return whole.format(n)
}
