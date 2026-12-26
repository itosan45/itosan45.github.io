const maxFrameDelta = 0.08;

/** Accumulate sub-period deltas and return the full elapsed interval when due. */
export function advance(carry, delta, period = 1 / 30) {
  if (!(period > 0) || !Number.isFinite(period)) {
    throw new RangeError('period must be a positive finite number');
  }
  const previous = Number.isFinite(carry) ? Math.max(0, carry) : 0;
  const frame = Number.isFinite(delta) ? Math.max(0, Math.min(maxFrameDelta, delta)) : 0;
  const accumulated = previous + frame;
  if (accumulated + 1e-9 < period) return { elapsed: 0, carry: accumulated };
  return { elapsed: accumulated, carry: 0 };
}
