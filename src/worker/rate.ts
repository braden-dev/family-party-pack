// Keep continuous driving independent of pings, setup and item commands.
// The second of headroom above 20 Hz accommodates bunched Wi-Fi frames.
export type Budget = { since: number; commands: number; poses: number }
export function allowPacket(budget: Budget, pose: boolean, now: number) {
  if (now - budget.since >= 1000) {
    budget.since = now
    budget.poses = budget.commands = 0
  }
  return pose ? ++budget.poses <= 40 : ++budget.commands <= 32
}
