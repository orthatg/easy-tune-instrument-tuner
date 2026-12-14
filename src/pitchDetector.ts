/**
 * YIN pitch detection (de Cheveigné & Kawahara, 2002).
 * Time-domain, so it resolves low notes far better than FFT bin peak-picking.
 */
export interface PitchResult {
  frequency: number;
  /** 0..1, higher is more confident (1 - YIN aperiodicity). */
  clarity: number;
}

export interface YinOptions {
  threshold?: number; // absolute threshold on the CMND function
  minFrequency?: number;
  maxFrequency?: number;
  minRms?: number; // silence gate
}

export function detectPitch(
  buffer: Float32Array,
  sampleRate: number,
  { threshold = 0.12, minFrequency = 40, maxFrequency = 2000, minRms = 0.01 }: YinOptions = {},
): PitchResult | null {
  const n = buffer.length;

  // Silence gate
  let sumSq = 0;
  for (let i = 0; i < n; i++) sumSq += buffer[i] * buffer[i];
  if (Math.sqrt(sumSq / n) < minRms) return null;

  const tauMin = Math.max(2, Math.floor(sampleRate / maxFrequency));
  const tauMax = Math.min(Math.floor(n / 2), Math.ceil(sampleRate / minFrequency));
  if (tauMax <= tauMin) return null;

  const window = n - tauMax;
  const d = new Float32Array(tauMax + 1);

  // Step 2: difference function
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let i = 0; i < window; i++) {
      const delta = buffer[i] - buffer[i + tau];
      sum += delta * delta;
    }
    d[tau] = sum;
  }

  // Step 3: cumulative mean normalized difference
  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    running += d[tau];
    cmnd[tau] = running === 0 ? 1 : (d[tau] * tau) / running;
  }

  // Step 4: absolute threshold — first dip below threshold, then walk to its local minimum
  let tauEstimate = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= tauMax && cmnd[tau + 1] < cmnd[tau]) tau++;
      tauEstimate = tau;
      break;
    }
  }
  if (tauEstimate === -1) return null;

  // Step 5: parabolic interpolation for sub-sample accuracy
  let betterTau = tauEstimate;
  if (tauEstimate > 1 && tauEstimate < tauMax) {
    const s0 = cmnd[tauEstimate - 1];
    const s1 = cmnd[tauEstimate];
    const s2 = cmnd[tauEstimate + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (denom !== 0) betterTau = tauEstimate + (s2 - s0) / denom;
  }

  return { frequency: sampleRate / betterTau, clarity: 1 - cmnd[tauEstimate] };
}
