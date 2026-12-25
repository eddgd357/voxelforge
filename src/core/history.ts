export const MAX_HISTORY_ENTRIES = 50;

export interface HistoryState<T> {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
  readonly maxEntries: number;
}

export function createHistory<T>(
  initial: T,
  maxEntries = MAX_HISTORY_ENTRIES,
): HistoryState<T> {
  const limit = Math.max(1, Math.trunc(maxEntries));
  return {
    past: [],
    present: initial,
    future: [],
    maxEntries: limit,
  };
}

export function pushHistory<T>(state: HistoryState<T>, next: T): HistoryState<T> {
  const nextPast =
    state.past.length >= state.maxEntries
      ? [...state.past.slice(state.past.length - state.maxEntries + 1), state.present]
      : [...state.past, state.present];

  return {
    past: nextPast,
    present: next,
    future: [],
    maxEntries: state.maxEntries,
  };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) {
    return state;
  }
  const previous = state.past[state.past.length - 1];
  const nextPast = state.past.slice(0, -1);
  const nextFuture = [state.present, ...state.future].slice(0, state.maxEntries);

  return {
    past: nextPast,
    present: previous,
    future: nextFuture,
    maxEntries: state.maxEntries,
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) {
    return state;
  }
  const next = state.future[0];
  const nextFuture = state.future.slice(1);
  const nextPast =
    state.past.length >= state.maxEntries
      ? [...state.past.slice(state.past.length - state.maxEntries + 1), state.present]
      : [...state.past, state.present];

  return {
    past: nextPast,
    present: next,
    future: nextFuture,
    maxEntries: state.maxEntries,
  };
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0;
}

export function resetHistory<T>(
  initial: T,
  maxEntries?: number,
): HistoryState<T> {
  return createHistory(initial, maxEntries ?? MAX_HISTORY_ENTRIES);
}
