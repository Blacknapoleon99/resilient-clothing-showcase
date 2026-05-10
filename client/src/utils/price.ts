const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatUsd(value: number | null | undefined) {
  const amount = Number(value ?? 0)

  if (!Number.isFinite(amount)) {
    return usdFormatter.format(0)
  }

  return usdFormatter.format(amount)
}
