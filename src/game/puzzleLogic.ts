import type {
  ActivePuzzleStats,
  GridPos,
  PuzzleBoardState,
  PuzzleLevelDef,
} from './types';

export function posEq(a: GridPos, b: GridPos): boolean {
  return a.x === b.x && a.y === b.y;
}

export function posKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function isOrthogonalAdjacent(a: GridPos, b: GridPos): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return dx + dy === 1;
}

export function getLevelEndpoints(level: PuzzleLevelDef): Array<{
  colorId: string;
  x: number;
  y: number;
}> {
  const list: Array<{ colorId: string; x: number; y: number }> = [];
  for (const [colorId, path] of Object.entries(level.solution)) {
    if (path.length >= 2) {
      list.push({ colorId, x: path[0].x, y: path[0].y });
      list.push({
        colorId,
        x: path[path.length - 1].x,
        y: path[path.length - 1].y,
      });
    }
  }
  return list;
}

export function getEndpointAt(
  level: PuzzleLevelDef,
  x: number,
  y: number
): string | null {
  for (const [colorId, path] of Object.entries(level.solution)) {
    if (path.length >= 2) {
      const start = path[0];
      const end = path[path.length - 1];
      if ((start.x === x && start.y === y) || (end.x === x && end.y === y)) {
        return colorId;
      }
    }
  }
  return null;
}

export function isObstacle(level: PuzzleLevelDef, x: number, y: number): boolean {
  return level.obstacles.some((o) => o.x === x && o.y === y);
}

export function isPathConnected(level: PuzzleLevelDef, colorId: string, path: GridPos[]): boolean {
  const sol = level.solution[colorId];
  if (!sol || sol.length < 2 || path.length < 2) return false;
  const s = sol[0];
  const e = sol[sol.length - 1];
  const first = path[0];
  const last = path[path.length - 1];
  return (
    (posEq(first, s) && posEq(last, e)) ||
    (posEq(first, e) && posEq(last, s))
  );
}

export function clonePaths(paths: Record<string, GridPos[]>): Record<string, GridPos[]> {
  const copy: Record<string, GridPos[]> = {};
  for (const [k, v] of Object.entries(paths)) {
    copy[k] = v.map((p) => ({ x: p.x, y: p.y }));
  }
  return copy;
}

export function createInitialBoard(level: PuzzleLevelDef): PuzzleBoardState {
  const paths: Record<string, GridPos[]> = {};
  for (const colorId of Object.keys(level.solution)) {
    paths[colorId] = [];
  }
  return {
    levelId: level.id,
    size: level.size,
    obstacles: level.obstacles,
    paths,
    hintedColors: [],
    undoStack: [],
    moves: 0,
    activeColor: null,
  };
}

export function getCellOwner(
  paths: Record<string, GridPos[]>,
  x: number,
  y: number
): string | null {
  for (const [colorId, path] of Object.entries(paths)) {
    for (const p of path) {
      if (p.x === x && p.y === y) return colorId;
    }
  }
  return null;
}

export function getPuzzleStats(
  level: PuzzleLevelDef,
  board: PuzzleBoardState
): ActivePuzzleStats {
  const colorIds = Object.keys(level.solution);
  const totalPairs = colorIds.length;
  let connectedPairs = 0;

  const occupied = new Set<string>();
  // Include all endpoints as inherently occupying their cell
  for (const ep of getLevelEndpoints(level)) {
    occupied.add(posKey(ep.x, ep.y));
  }

  for (const colorId of colorIds) {
    const p = board.paths[colorId] ?? [];
    if (isPathConnected(level, colorId, p)) {
      connectedPairs++;
    }
    for (const cell of p) {
      occupied.add(posKey(cell.x, cell.y));
    }
  }

  const playableCells = level.size * level.size - level.obstacles.length;
  const filledCells = occupied.size;
  const coveragePct = playableCells > 0 ? Math.round((filledCells / playableCells) * 100) : 0;
  const isComplete = connectedPairs === totalPairs && filledCells === playableCells;

  return {
    connectedPairs,
    totalPairs,
    filledCells,
    playableCells,
    coveragePct,
    isComplete,
  };
}

export function calculateStars(
  level: PuzzleLevelDef,
  moves: number,
  usedHint = false
): number {
  const baseStars =
    moves <= level.threeStarMaxMoves
      ? 3
      : moves <= level.twoStarMaxMoves
        ? 2
        : 1;
  return usedHint ? Math.min(2, baseStars) : baseStars;
}

export function beginStroke(
  level: PuzzleLevelDef,
  board: PuzzleBoardState,
  x: number,
  y: number
): { board: PuzzleBoardState; started: boolean; blocked?: boolean } {
  const epColor = getEndpointAt(level, x, y);
  if (epColor) {
    if (board.hintedColors.includes(epColor)) {
      return { board, started: false, blocked: true };
    }
    const nextUndo = [...board.undoStack.slice(-24), clonePaths(board.paths)];
    const nextPaths = clonePaths(board.paths);
    nextPaths[epColor] = [{ x, y }];
    return {
      board: {
        ...board,
        paths: nextPaths,
        undoStack: nextUndo,
        activeColor: epColor,
      },
      started: true,
    };
  }

  // Allow continuing or trimming an existing non-hinted path
  const owner = getCellOwner(board.paths, x, y);
  if (owner && !board.hintedColors.includes(owner)) {
    const existing = board.paths[owner];
    const idx = existing.findIndex((p) => p.x === x && p.y === y);
    if (idx !== -1) {
      const nextUndo = [...board.undoStack.slice(-24), clonePaths(board.paths)];
      const nextPaths = clonePaths(board.paths);
      nextPaths[owner] = existing.slice(0, idx + 1).map((p) => ({ ...p }));
      return {
        board: {
          ...board,
          paths: nextPaths,
          undoStack: nextUndo,
          activeColor: owner,
        },
        started: true,
      };
    }
  }

  return { board, started: false };
}

export interface ExtendResult {
  board: PuzzleBoardState;
  changed: boolean;
  connected?: boolean;
  invalid?: boolean;
  trimmed?: boolean;
}

export function extendStroke(
  level: PuzzleLevelDef,
  board: PuzzleBoardState,
  x: number,
  y: number
): ExtendResult {
  const color = board.activeColor;
  if (!color) return { board, changed: false };
  if (x < 0 || y < 0 || x >= level.size || y >= level.size) {
    return { board, changed: false, invalid: true };
  }
  if (isObstacle(level, x, y)) {
    return { board, changed: false, invalid: true };
  }

  const curPath = board.paths[color] ?? [];
  if (curPath.length === 0) return { board, changed: false };
  const head = curPath[curPath.length - 1];
  if (head.x === x && head.y === y) return { board, changed: false };

  // Handle fast pointer drag backtracking onto an earlier cell of the same path
  const selfIdx = curPath.findIndex((p) => p.x === x && p.y === y);
  if (selfIdx !== -1) {
    const nextPaths = clonePaths(board.paths);
    nextPaths[color] = curPath.slice(0, selfIdx + 1).map((p) => ({ ...p }));
    return {
      board: { ...board, paths: nextPaths },
      changed: true,
      trimmed: true,
    };
  }

  // Must not jump non-orthogonally
  if (!isOrthogonalAdjacent(head, { x, y })) {
    return { board, changed: false, invalid: true };
  }

  // Already reached matching endpoint? Don't extend further past it
  if (isPathConnected(level, color, curPath)) {
    return { board, changed: false };
  }

  // Prevent stepping onto a different color's endpoint
  const epAt = getEndpointAt(level, x, y);
  if (epAt && epAt !== color) {
    return { board, changed: false, invalid: true };
  }

  // Check if another path owns this cell
  const nextPaths = clonePaths(board.paths);
  const owner = getCellOwner(nextPaths, x, y);
  if (owner && owner !== color) {
    if (board.hintedColors.includes(owner)) {
      return { board, changed: false, invalid: true };
    }
    // Safe cut: truncate the crossed path before this cell so paths remain separate
    const otherPath = nextPaths[owner];
    const cutIdx = otherPath.findIndex((p) => p.x === x && p.y === y);
    if (cutIdx !== -1) {
      nextPaths[owner] = otherPath.slice(0, cutIdx);
    }
  }

  nextPaths[color] = [...curPath, { x, y }];
  const nowConnected = isPathConnected(level, color, nextPaths[color]);

  return {
    board: {
      ...board,
      paths: nextPaths,
    },
    changed: true,
    connected: nowConnected,
  };
}

export function endStroke(board: PuzzleBoardState, hadChange: boolean): PuzzleBoardState {
  if (!board.activeColor) return board;
  return {
    ...board,
    activeColor: null,
    moves: hadChange ? board.moves + 1 : board.moves,
  };
}

export function undoMove(board: PuzzleBoardState): PuzzleBoardState | null {
  if (board.undoStack.length === 0) return null;
  const nextStack = board.undoStack.slice(0, -1);
  const prev = board.undoStack[board.undoStack.length - 1];
  // Preserve hinted colors so undo doesn't wipe paid hints
  const merged = clonePaths(prev);
  for (const h of board.hintedColors) {
    if (board.paths[h] && board.paths[h].length >= 2) {
      merged[h] = board.paths[h].map((p) => ({ ...p }));
    }
  }
  return {
    ...board,
    paths: merged,
    undoStack: nextStack,
    activeColor: null,
  };
}

export function clearBoardPaths(
  level: PuzzleLevelDef,
  board: PuzzleBoardState
): PuzzleBoardState {
  const nextPaths: Record<string, GridPos[]> = {};
  for (const colorId of Object.keys(level.solution)) {
    if (board.hintedColors.includes(colorId)) {
      nextPaths[colorId] = level.solution[colorId].map((p) => ({ ...p }));
    } else {
      nextPaths[colorId] = [];
    }
  }
  return {
    ...board,
    paths: nextPaths,
    undoStack: [...board.undoStack.slice(-24), clonePaths(board.paths)],
    activeColor: null,
  };
}

export function applyHint(
  level: PuzzleLevelDef,
  board: PuzzleBoardState
): { board: PuzzleBoardState; revealedColor: string } | null {
  const colorIds = Object.keys(level.solution);
  // Prefer an unsolved or incorrectly routed color
  const target =
    colorIds.find((c) => {
      if (board.hintedColors.includes(c)) return false;
      const cur = board.paths[c] ?? [];
      return !isPathConnected(level, c, cur);
    }) ??
    colorIds.find((c) => {
      if (board.hintedColors.includes(c)) return false;
      const cur = board.paths[c] ?? [];
      const sol = level.solution[c];
      if (cur.length !== sol.length) return true;
      const fwd = cur.every((p, i) => posEq(p, sol[i]));
      const rev = cur.every((p, i) => posEq(p, sol[sol.length - 1 - i]));
      return !(fwd || rev);
    });

  if (!target) return null;

  const solPath = level.solution[target].map((p) => ({ ...p }));
  const nextPaths = clonePaths(board.paths);

  // Clear any user cells overlapping this verified solution path
  const solKeys = new Set(solPath.map((p) => posKey(p.x, p.y)));
  for (const c of colorIds) {
    if (c === target) continue;
    const p = nextPaths[c] ?? [];
    const hit = p.some((cell) => solKeys.has(posKey(cell.x, cell.y)));
    if (hit) {
      nextPaths[c] = [];
    }
  }

  nextPaths[target] = solPath;
  return {
    board: {
      ...board,
      paths: nextPaths,
      hintedColors: [...board.hintedColors, target],
      undoStack: [...board.undoStack.slice(-24), clonePaths(board.paths)],
      activeColor: null,
    },
    revealedColor: target,
  };
}

export function hasAnyProgress(board: PuzzleBoardState): boolean {
  return Object.values(board.paths).some((p) => p.length > 0);
}
