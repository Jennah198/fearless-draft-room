const newSeriesMessage =
  'Start a new series? This clears all draft entries, including hidden games. Pools and series settings will be kept.'

export function resetDraftsIfConfirmed(
  confirm: (message: string) => boolean,
  resetDrafts: () => void,
): boolean {
  if (!confirm(newSeriesMessage)) return false
  resetDrafts()
  return true
}