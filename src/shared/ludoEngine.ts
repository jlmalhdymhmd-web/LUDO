import { PLAYER_PALETTE } from './catalog';

export type BoardArms = 4 | 6 | 8;

export interface BoardTileCoord {
  x: number;
  z: number;
  isSafe?: boolean;
  startForArm?: number;
}

export interface BoardLayout {
  arms: BoardArms;
  trackLen: number;
  homeStretchLen: number;
  finishProgress: number;
  outerTrack: BoardTileCoord[];
  homeStretches: BoardTileCoord[][]; // [armIndex][step 0..homeStretchLen-1]
  yardSlots: BoardTileCoord[][]; // [armIndex][0..3]
  homeGoals: BoardTileCoord[]; // [armIndex] final resting spot inside central polygon
  safeIndices: Set<number>;
  boardRadius: number;
  tileSize: number;
}

export interface LudoToken {
  id: number; // 0..3
  progress: number; // -1 = yard, 0..(finishProgress-1) = on board, finishProgress = finished home
}

export interface LudoPlayer {
  seat: number; // active player index 0..players.length-1
  armIndex: number; // physical arm on board (e.g. for 2 players on 4-arm board: arms 0 and 2)
  userId: string;
  name: string;
  avatarId: string;
  frameId: string;
  colorHex: string;
  isAI: boolean;
  tokens: LudoToken[];
  finishedRank: number | null; // 1, 2, 3...
  captures: number;
  sixesRolled: number;
}

export interface LudoMatchState {
  matchId: string;
  arms: BoardArms;
  mode: 'ai' | 'local' | 'online';
  players: LudoPlayer[];
  currentTurnSeat: number;
  phase: 'await_roll' | 'await_move' | 'finished';
  diceValue: number | null;
  consecutiveSixes: number;
  legalTokenIds: number[];
  winnerSeat: number | null;
  lastEvent: {
    type: 'roll' | 'move' | 'capture' | 'home' | 'skip' | 'win';
    seat: number;
    tokenId?: number;
    fromProgress?: number;
    toProgress?: number;
    capturedSeat?: number;
    capturedTokenId?: number;
    diceValue?: number;
    ts: number;
  } | null;
  turnCount: number;
}

// Standard 15x15 4-Arm Ludo outer clockwise loop (52 cells)
// Coordinates in grid units (-7..+7)
const CLASSIC_4_GRID_PATH: [number, number][] = [
  // Arm 0 (Top-Left / Red) start at (-6, -1) heading right toward center
  [-6, -1], [-5, -1], [-4, -1], [-3, -1], [-2, -1],
  // Up into Top Arm (-1, -2) .. (-1, -7)
  [-1, -2], [-1, -3], [-1, -4], [-1, -5], [-1, -6], [-1, -7],
  // Top tip center & right
  [0, -7], [1, -7],
  // Down Top Arm (+1, -6) .. (+1, -2)
  [1, -6], [1, -5], [1, -4], [1, -3], [1, -2],
  // Right into Right Arm (+2, -1) .. (+7, -1)
  [2, -1], [3, -1], [4, -1], [5, -1], [6, -1], [7, -1],
  // Right tip center & bottom
  [7, 0], [7, 1],
  // Left along Right Arm (+6, +1) .. (+2, +1)
  [6, 1], [5, 1], [4, 1], [3, 1], [2, 1],
  // Down Bottom Arm (+1, +2) .. (+1, +7)
  [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7],
  // Bottom tip center & left
  [0, 7], [-1, 7],
  // Up Bottom Arm (-1, +6) .. (-1, +2)
  [-1, 6], [-1, 5], [-1, 4], [-1, 3], [-1, 2],
  // Left along Left Arm (-2, +1) .. (-7, +1)
  [-2, 1], [-3, 1], [-4, 1], [-5, 1], [-6, 1], [-7, 1],
  // Left tip center
  [-7, 0], [-7, -1],
];

const layoutCache = new Map<BoardArms, BoardLayout>();

export function getBoardLayout(arms: BoardArms): BoardLayout {
  const cached = layoutCache.get(arms);
  if (cached) return cached;

  if (arms === 4) {
    const cell = 0.72;
    const safeSet = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
    const startMap = new Map<number, number>([
      [0, 0],
      [13, 1],
      [26, 2],
      [39, 3],
    ]);

    const outerTrack: BoardTileCoord[] = CLASSIC_4_GRID_PATH.map(([gx, gz], idx) => ({
      x: gx * cell,
      z: gz * cell,
      isSafe: safeSet.has(idx),
      startForArm: startMap.get(idx),
    }));

    const homeStretches: BoardTileCoord[][] = [
      // Arm 0 (Left -> center)
      [-6, -5, -4, -3, -2].map((gx) => ({ x: gx * cell, z: 0 })),
      // Arm 1 (Top -> center)
      [-6, -5, -4, -3, -2].map((gz) => ({ x: 0, z: gz * cell })),
      // Arm 2 (Right -> center)
      [6, 5, 4, 3, 2].map((gx) => ({ x: gx * cell, z: 0 })),
      // Arm 3 (Bottom -> center)
      [6, 5, 4, 3, 2].map((gz) => ({ x: 0, z: gz * cell })),
    ];

    const yardCenters: [number, number][] = [
      [-4.5 * cell, -4.5 * cell], // Arm 0 (Top-Left)
      [4.5 * cell, -4.5 * cell],  // Arm 1 (Top-Right)
      [4.5 * cell, 4.5 * cell],   // Arm 2 (Bottom-Right)
      [-4.5 * cell, 4.5 * cell],  // Arm 3 (Bottom-Left)
    ];

    const yardSlots: BoardTileCoord[][] = yardCenters.map(([cx, cz]) => {
      const off = 0.95 * cell;
      return [
        { x: cx - off, z: cz - off },
        { x: cx + off, z: cz - off },
        { x: cx - off, z: cz + off },
        { x: cx + off, z: cz + off },
      ];
    });

    const homeGoals: BoardTileCoord[] = [
      { x: -0.92 * cell, z: 0 },
      { x: 0, z: -0.92 * cell },
      { x: 0.92 * cell, z: 0 },
      { x: 0, z: 0.92 * cell },
    ];

    const layout: BoardLayout = {
      arms: 4,
      trackLen: 52,
      homeStretchLen: 5,
      finishProgress: 56,
      outerTrack,
      homeStretches,
      yardSlots,
      homeGoals,
      safeIndices: safeSet,
      boardRadius: 7.5 * cell,
      tileSize: cell * 0.9,
    };
    layoutCache.set(4, layout);
    return layout;
  }

  // 6-Arm Hexagonal Star or 8-Arm Octagonal Crown Board
  const rowsPerArm = arms === 6 ? 6 : 5;
  const tileSize = arms === 6 ? 0.66 : 0.56;
  const rInner = arms === 6 ? 2.45 : 2.95;
  const tilesPerArm = rowsPerArm * 2 + 1; // 13 for 6-arm, 11 for 8-arm
  const trackLen = arms * tilesPerArm;
  const homeStretchLen = rowsPerArm - 1; // 5 for 6-arm, 4 for 8-arm
  const finishProgress = (trackLen - 2) + homeStretchLen + 1;

  const outerTrack: BoardTileCoord[] = [];
  const homeStretches: BoardTileCoord[][] = [];
  const yardSlots: BoardTileCoord[][] = [];
  const homeGoals: BoardTileCoord[] = [];
  const safeSet = new Set<number>();

  for (let k = 0; k < arms; k++) {
    const theta = (k * 2 * Math.PI) / arms - Math.PI * 0.75;
    const dx = Math.cos(theta);
    const dz = Math.sin(theta);
    // Clockwise perpendicular
    const px = -dz;
    const pz = dx;

    // 1. Incoming lane (offset = -tileSize) going OUTWARD from center
    for (let i = 0; i < rowsPerArm; i++) {
      const r = rInner + i * tileSize;
      const trackIdx = outerTrack.length;
      const isStart = i === 1;
      if (isStart) safeSet.add(trackIdx);
      outerTrack.push({
        x: dx * r - px * tileSize,
        z: dz * r - pz * tileSize,
        isSafe: isStart,
        startForArm: isStart ? k : undefined,
      });
    }

    // 2. Tip center tile
    const tipR = rInner + rowsPerArm * tileSize;
    outerTrack.push({
      x: dx * tipR,
      z: dz * tipR,
    });

    // 3. Outgoing lane (offset = +tileSize) going INWARD toward next arm
    for (let i = rowsPerArm - 1; i >= 0; i--) {
      const r = rInner + i * tileSize;
      const trackIdx = outerTrack.length;
      const isSafeStar = i === rowsPerArm - 2;
      if (isSafeStar) safeSet.add(trackIdx);
      outerTrack.push({
        x: dx * r + px * tileSize,
        z: dz * r + pz * tileSize,
        isSafe: isSafeStar,
      });
    }

    // Home stretch along center (offset = 0) going INWARD from tip-1 to rInner
    const stretch: BoardTileCoord[] = [];
    for (let i = rowsPerArm - 1; i >= 1; i--) {
      const r = rInner + i * tileSize;
      stretch.push({ x: dx * r, z: dz * r });
    }
    homeStretches.push(stretch);

    // Central goal slot inside polygon
    const goalR = rInner * 0.52;
    homeGoals.push({ x: dx * goalR, z: dz * goalR });

    // Yard pod tucked neatly between arm k and arm k-1 (at angle theta - pi/arms)
    const yardAngle = theta - Math.PI / arms;
    const yardR = rInner + (arms === 6 ? 2.55 : 2.95);
    const ycx = Math.cos(yardAngle) * yardR;
    const ycz = Math.sin(yardAngle) * yardR;
    const yOff = tileSize * 0.56;
    const yDx = Math.cos(yardAngle);
    const yDz = Math.sin(yardAngle);
    const yPx = -yDz;
    const yPz = yDx;

    yardSlots.push([
      { x: ycx - yDx * yOff - yPx * yOff, z: ycz - yDz * yOff - yPz * yOff },
      { x: ycx - yDx * yOff + yPx * yOff, z: ycz - yDz * yOff + yPz * yOff },
      { x: ycx + yDx * yOff - yPx * yOff, z: ycz + yDz * yOff - yPz * yOff },
      { x: ycx + yDx * yOff + yPx * yOff, z: ycz + yDz * yOff + yPz * yOff },
    ]);
  }

  const layout: BoardLayout = {
    arms,
    trackLen,
    homeStretchLen,
    finishProgress,
    outerTrack,
    homeStretches,
    yardSlots,
    homeGoals,
    safeIndices: safeSet,
    boardRadius: tipRRadius(rInner, rowsPerArm, tileSize),
    tileSize: tileSize * 0.88,
  };
  layoutCache.set(arms, layout);
  return layout;
}

function tipRRadius(rInner: number, rows: number, tileSize: number): number {
  return rInner + (rows + 1.4) * tileSize;
}

export function getStartTrackIndex(layout: BoardLayout, armIndex: number): number {
  const found = layout.outerTrack.findIndex((t) => t.startForArm === armIndex);
  if (found >= 0) return found;
  const tilesPerArm = layout.trackLen / layout.arms;
  return armIndex * tilesPerArm;
}

export function getGlobalTrackIndex(layout: BoardLayout, armIndex: number, progress: number): number | null {
  if (progress < 0 || progress > layout.trackLen - 2) return null;
  const start = getStartTrackIndex(layout, armIndex);
  return (start + progress) % layout.trackLen;
}

export function getTokenWorldCoord(
  layout: BoardLayout,
  armIndex: number,
  tokenIndex: number,
  progress: number
): BoardTileCoord {
  if (progress < 0) {
    return layout.yardSlots[armIndex][tokenIndex];
  }
  if (progress >= layout.finishProgress) {
    const base = layout.homeGoals[armIndex];
    const jitterAngle = (tokenIndex * Math.PI) / 2;
    return {
      x: base.x + Math.cos(jitterAngle) * 0.16,
      z: base.z + Math.sin(jitterAngle) * 0.16,
    };
  }
  const outerMax = layout.trackLen - 2;
  if (progress <= outerMax) {
    const globalIdx = getGlobalTrackIndex(layout, armIndex, progress)!;
    return layout.outerTrack[globalIdx];
  }
  const stretchIdx = progress - (outerMax + 1);
  return layout.homeStretches[armIndex][Math.min(stretchIdx, layout.homeStretches[armIndex].length - 1)];
}

export function getArmIndicesForPlayerCount(arms: BoardArms, playerCount: number): number[] {
  if (arms === 4) {
    if (playerCount === 2) return [0, 2];
    if (playerCount === 3) return [0, 1, 2];
    return [0, 1, 2, 3];
  }
  if (arms === 6) {
    if (playerCount === 5) return [0, 1, 2, 3, 4];
    return [0, 1, 2, 3, 4, 5];
  }
  if (playerCount === 7) return [0, 1, 2, 3, 4, 5, 6];
  return [0, 1, 2, 3, 4, 5, 6, 7];
}

export interface PlayerSeed {
  userId: string;
  name: string;
  avatarId: string;
  frameId: string;
  isAI: boolean;
}

export function createMatchState(
  matchId: string,
  arms: BoardArms,
  mode: 'ai' | 'local' | 'online',
  seeds: PlayerSeed[]
): LudoMatchState {
  const armIndices = getArmIndicesForPlayerCount(arms, seeds.length);
  const players: LudoPlayer[] = seeds.map((seed, seat) => {
    const armIndex = armIndices[seat] ?? seat;
    return {
      seat,
      armIndex,
      userId: seed.userId,
      name: seed.name,
      avatarId: seed.avatarId,
      frameId: seed.frameId,
      colorHex: PLAYER_PALETTE[armIndex % PLAYER_PALETTE.length].hex,
      isAI: seed.isAI,
      tokens: [0, 1, 2, 3].map((id) => ({ id, progress: -1 })),
      finishedRank: null,
      captures: 0,
      sixesRolled: 0,
    };
  });

  return {
    matchId,
    arms,
    mode,
    players,
    currentTurnSeat: 0,
    phase: 'await_roll',
    diceValue: null,
    consecutiveSixes: 0,
    legalTokenIds: [],
    winnerSeat: null,
    lastEvent: null,
    turnCount: 1,
  };
}

export function getLegalMoves(state: LudoMatchState, seat: number, diceValue: number): number[] {
  const layout = getBoardLayout(state.arms);
  const player = state.players[seat];
  if (!player || player.finishedRank !== null) return [];

  const legal: number[] = [];
  for (const token of player.tokens) {
    if (token.progress === -1) {
      if (diceValue === 6) legal.push(token.id);
    } else if (token.progress < layout.finishProgress) {
      if (token.progress + diceValue <= layout.finishProgress) {
        legal.push(token.id);
      }
    }
  }
  return legal;
}

function advanceTurn(state: LudoMatchState): number {
  const count = state.players.length;
  for (let offset = 1; offset <= count; offset++) {
    const candidate = (state.currentTurnSeat + offset) % count;
    if (state.players[candidate].finishedRank === null) {
      return candidate;
    }
  }
  return state.currentTurnSeat;
}

export function rollDiceForState(state: LudoMatchState, forcedRoll?: number): LudoMatchState {
  if (state.phase !== 'await_roll') return state;
  const roll = forcedRoll ?? (Math.floor(Math.random() * 6) + 1);
  const seat = state.currentTurnSeat;
  const players = state.players.map((p, idx) =>
    idx === seat
      ? {
          ...p,
          sixesRolled: p.sixesRolled + (roll === 6 ? 1 : 0),
          tokens: p.tokens.map((t) => ({ ...t })),
        }
      : { ...p, tokens: p.tokens.map((t) => ({ ...t })) }
  );

  const nextSixes = roll === 6 ? state.consecutiveSixes + 1 : 0;

  // Rule: Three consecutive 6s forfeit turn
  if (nextSixes >= 3) {
    const nextSeat = advanceTurn(state);
    return {
      ...state,
      players,
      diceValue: roll,
      consecutiveSixes: 0,
      legalTokenIds: [],
      phase: 'await_roll',
      currentTurnSeat: nextSeat,
      turnCount: state.turnCount + 1,
      lastEvent: {
        type: 'skip',
        seat,
        diceValue: roll,
        ts: Date.now(),
      },
    };
  }

  const draftState: LudoMatchState = {
    ...state,
    players,
    diceValue: roll,
    consecutiveSixes: nextSixes,
  };

  const legalTokenIds = getLegalMoves(draftState, seat, roll);

  if (legalTokenIds.length === 0) {
    const nextSeat = advanceTurn(draftState);
    return {
      ...draftState,
      legalTokenIds: [],
      phase: 'await_roll',
      currentTurnSeat: nextSeat,
      consecutiveSixes: 0,
      turnCount: state.turnCount + 1,
      lastEvent: {
        type: 'skip',
        seat,
        diceValue: roll,
        ts: Date.now(),
      },
    };
  }

  return {
    ...draftState,
    legalTokenIds,
    phase: 'await_move',
    lastEvent: {
      type: 'roll',
      seat,
      diceValue: roll,
      ts: Date.now(),
    },
  };
}

export function applyMove(state: LudoMatchState, seat: number, tokenId: number): LudoMatchState {
  if (state.phase !== 'await_move' || state.currentTurnSeat !== seat || state.diceValue === null) {
    return state;
  }
  if (!state.legalTokenIds.includes(tokenId)) {
    return state;
  }

  const layout = getBoardLayout(state.arms);
  const dice = state.diceValue;
  const players = state.players.map((p) => ({
    ...p,
    tokens: p.tokens.map((t) => ({ ...t })),
  }));

  const mover = players[seat];
  const token = mover.tokens[tokenId];
  const fromProgress = token.progress;
  const toProgress = fromProgress === -1 ? 0 : fromProgress + dice;
  token.progress = toProgress;

  // Check capture on outer track (non-safe tiles)
  let capturedSeat: number | undefined;
  let capturedTokenId: number | undefined;
  const destGlobal = getGlobalTrackIndex(layout, mover.armIndex, toProgress);

  if (destGlobal !== null && !layout.safeIndices.has(destGlobal)) {
    for (let oSeat = 0; oSeat < players.length; oSeat++) {
      if (oSeat === seat) continue;
      const opp = players[oSeat];
      const victims = opp.tokens.filter((ot) => {
        const g = getGlobalTrackIndex(layout, opp.armIndex, ot.progress);
        return g === destGlobal;
      });
      // Classic rule: a single exposed opponent token on a non-safe square is captured;
      // 2+ stacked opponent tokens form a safe block.
      if (victims.length === 1) {
        victims[0].progress = -1;
        mover.captures += 1;
        capturedSeat = oSeat;
        capturedTokenId = victims[0].id;
        break;
      }
    }
  }

  const reachedHome = toProgress === layout.finishProgress;
  const allHome = mover.tokens.every((t) => t.progress === layout.finishProgress);
  let winnerSeat = state.winnerSeat;

  if (allHome && mover.finishedRank === null) {
    const finishedCount = players.filter((p) => p.finishedRank !== null).length;
    mover.finishedRank = finishedCount + 1;
    if (winnerSeat === null) {
      winnerSeat = seat;
    }
  }

  const activePlayers = players.filter((p) => p.finishedRank === null);
  const isGameOver = winnerSeat !== null && (players.length <= 2 || activePlayers.length <= 1 || mover.finishedRank === 1);

  if (isGameOver) {
    return {
      ...state,
      players,
      phase: 'finished',
      legalTokenIds: [],
      winnerSeat,
      lastEvent: {
        type: 'win',
        seat,
        tokenId,
        fromProgress,
        toProgress,
        capturedSeat,
        capturedTokenId,
        diceValue: dice,
        ts: Date.now(),
      },
    };
  }

  // Extra turn if rolled 6, captured an opponent, or reached Home
  const getsExtraTurn = dice === 6 || capturedSeat !== undefined || reachedHome;
  const nextSeat = getsExtraTurn
    ? seat
    : (() => {
        const count = players.length;
        for (let offset = 1; offset <= count; offset++) {
          const cand = (seat + offset) % count;
          if (players[cand].finishedRank === null) return cand;
        }
        return seat;
      })();

  const eventType =
    capturedSeat !== undefined ? 'capture' : reachedHome ? 'home' : 'move';

  return {
    ...state,
    players,
    currentTurnSeat: nextSeat,
    phase: 'await_roll',
    diceValue: null,
    consecutiveSixes: getsExtraTurn && dice === 6 ? state.consecutiveSixes : 0,
    legalTokenIds: [],
    turnCount: state.turnCount + 1,
    lastEvent: {
      type: eventType,
      seat,
      tokenId,
      fromProgress,
      toProgress,
      capturedSeat,
      capturedTokenId,
      diceValue: dice,
      ts: Date.now(),
    },
  };
}

export function chooseBestAIMove(state: LudoMatchState, seat: number): number | null {
  if (state.legalTokenIds.length === 0 || state.diceValue === null) return null;
  if (state.legalTokenIds.length === 1) return state.legalTokenIds[0];

  const layout = getBoardLayout(state.arms);
  const mover = state.players[seat];
  const dice = state.diceValue;

  let bestId = state.legalTokenIds[0];
  let bestScore = -Infinity;

  for (const tid of state.legalTokenIds) {
    const token = mover.tokens[tid];
    const nextProg = token.progress === -1 ? 0 : token.progress + dice;
    let score = 0;

    // 1. Entering home is huge
    if (nextProg === layout.finishProgress) score += 200;
    // 2. Entering home stretch safety
    if (nextProg > layout.trackLen - 2 && token.progress <= layout.trackLen - 2) score += 120;
    // 3. Leaving yard on 6
    if (token.progress === -1) score += 95;

    const destGlobal = getGlobalTrackIndex(layout, mover.armIndex, nextProg);
    if (destGlobal !== null) {
      if (layout.safeIndices.has(destGlobal)) score += 60;
      else {
        // Check capture opportunity
        for (let oSeat = 0; oSeat < state.players.length; oSeat++) {
          if (oSeat === seat) continue;
          const opp = state.players[oSeat];
          const victims = opp.tokens.filter(
            (ot) => getGlobalTrackIndex(layout, opp.armIndex, ot.progress) === destGlobal
          );
          if (victims.length === 1) score += 160;
        }
      }
    }

    // 4. Advance furthest token slightly preferred
    score += Math.max(0, nextProg) * 0.6;
    score += Math.random() * 4;

    if (score > bestScore) {
      bestScore = score;
      bestId = tid;
    }
  }

  return bestId;
}
