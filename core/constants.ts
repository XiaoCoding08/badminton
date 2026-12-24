export const STEP = 1 / 120
// Keep physics in game seconds so faster play preserves every trajectory.
export const GAME_SPEED = 1.10
export const REAL_STEP = STEP / GAME_SPEED
export const JUMP_GRAVITY=715
export const FLOOR = 206, NET = 240, TAPE = FLOOR - 49
// Horizontal drag integrated over one flight. Scaling by duration keeps
// the same speed profile when a rally, overdrive or a feeder speeds up.
export const SMASH_DECAY={normal:1.22,perfect:1.48} as const
