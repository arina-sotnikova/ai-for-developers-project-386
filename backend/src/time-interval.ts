export function intervalsOverlap(
  startAt: number,
  endAt: number,
  otherStartAt: number,
  otherEndAt: number,
): boolean {
  return startAt < otherEndAt && endAt > otherStartAt;
}
