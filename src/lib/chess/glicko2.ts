/**
 * Glicko-2 Rating System Implementation (Mark Glickman)
 * Scale factor: 173.7178, System constant tau: 0.5
 */
const GLICKO_SCALE = 173.7178;
const TAU = 0.5;
const EPSILON = 0.000001;

export interface GlickoPlayer {
  rating: number;
  rd: number;
  volatility: number;
}

export interface GlickoOutcome {
  opponent: GlickoPlayer;
  score: 0 | 0.5 | 1;
}

function g(phi: number): number {
  return 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
}

function E(mu: number, muJ: number, phiJ: number): number {
  return 1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)));
}

export function updateGlicko2(
  player: GlickoPlayer,
  outcomes: GlickoOutcome[]
): GlickoPlayer {
  const mu = (player.rating - 1500) / GLICKO_SCALE;
  const phi = Math.max(30, player.rd) / GLICKO_SCALE;
  const sigma = Math.max(0.01, Math.min(0.2, player.volatility));

  if (outcomes.length === 0) {
    const phiStar = Math.sqrt(phi * phi + sigma * sigma);
    return {
      rating: player.rating,
      rd: Math.min(350, Math.max(30, phiStar * GLICKO_SCALE)),
      volatility: sigma,
    };
  }

  let vInv = 0;
  let deltaSum = 0;

  for (const { opponent, score } of outcomes) {
    const muJ = (opponent.rating - 1500) / GLICKO_SCALE;
    const phiJ = Math.max(30, opponent.rd) / GLICKO_SCALE;
    const gPhiJ = g(phiJ);
    const eVal = E(mu, muJ, phiJ);
    vInv += gPhiJ * gPhiJ * eVal * (1 - eVal);
    deltaSum += gPhiJ * (score - eVal);
  }

  const v = 1 / Math.max(vInv, 1e-8);
  const delta = v * deltaSum;

  const a = Math.log(sigma * sigma);
  const f = (x: number): number => {
    const ex = Math.exp(x);
    const num1 = ex * (delta * delta - phi * phi - v - ex);
    const den1 = 2 * Math.pow(phi * phi + v + ex, 2);
    return num1 / den1 - (x - a) / (TAU * TAU);
  };

  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v);
  } else {
    let k = 1;
    while (f(a - k * TAU) < 0 && k < 100) {
      k += 1;
    }
    B = a - k * TAU;
  }

  let fA = f(A);
  let fB = f(B);
  let iter = 0;
  while (Math.abs(B - A) > EPSILON && iter < 100) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else {
      fA = fA / 2;
    }
    B = C;
    fB = fC;
    iter += 1;
  }

  const sigmaPrime = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi * phi + sigmaPrime * sigmaPrime);
  const phiPrime = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const muPrime = mu + phiPrime * phiPrime * deltaSum;

  return {
    rating: Math.max(100, Math.min(3500, Math.round(muPrime * GLICKO_SCALE + 1500))),
    rd: Math.min(350, Math.max(30, Number((phiPrime * GLICKO_SCALE).toFixed(2)))),
    volatility: Number(sigmaPrime.toFixed(6)),
  };
}
