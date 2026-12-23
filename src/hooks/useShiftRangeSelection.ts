import type {ShiftRangeBatch} from '@libs/shiftRangeSelection';

import {useLayoutEffect, useRef, useState} from 'react';

type Params<TItem> = {
    /** In the order they appear on screen, which is the order a range spans. Never changed in place, since the key index is kept per array */
    items: readonly TItem[];

    /** Unique within `items`. A null key keeps the row out of ranges */
    getItemKey: (item: TItem) => string | null | undefined;

    /** An index of this `items` array by `getItemKey` that the caller already builds, keeping the first row for a shared key, so the hook doesn't build a second one */
    keyIndex?: ReadonlyMap<string, number>;

    isItemSelected: (item: TItem) => boolean;

    /** Rows a range must never deselect. Defaults to `isItemSelected` */
    isItemProtected?: (item: TItem) => boolean;

    /** Never part of a range, and never anchors one */
    isHeaderItem?: (item: TItem) => boolean;

    /** Excluded from ranges, anchors and targets */
    isDisabledItem?: (item: TItem) => boolean;

    onApplyRange?: (batch: ShiftRangeBatch<TItem>) => void;
};

type Api<TItem> = {
    /** Returns whether it handled the click */
    applyShiftClick: (item: TItem, shiftKey?: boolean) => boolean;

    notifyAnchor: (item: TItem) => void;

    /** Lets a selection made elsewhere be narrowed by the next shift+click. Pass a test where the rows may still be loading */
    seedRangeFromSelection: (members: ReadonlySet<string> | readonly string[] | ((key: string) => boolean)) => void;

    seedFullRange: () => void;

    clearAnchor: () => void;
};

/** `painted` is held by key, so reordering the list cannot confuse what shrinking a range gives back. */
type RangingSession = {kind: 'ranging'; anchor: string; painted: ReadonlySet<string>};

type ResolvedSession = {kind: 'idle'} | {kind: 'anchored'; anchor: string} | RangingSession;

/** A seeded block resolves at the next shift+click, so rows that had not loaded when it was seeded still join, and `carried` rows stay in it after leaving the list. */
type SessionState = ResolvedSession | {kind: 'seeded'; isMember: (key: string) => boolean; carried: ReadonlySet<string>};

const IDLE: ResolvedSession = {kind: 'idle'};

const NO_KEYS: ReadonlySet<string> = new Set();

/** Shift+click range selection. Consumers notify on plain clicks / select-all so the hook can resolve an anchor for the next shift+click. */
function useShiftRangeSelection<TItem>(params: Params<TItem>): Api<TItem> {
    // Refreshed during the commit, so a click in the same frame as a re-render sees the current rows.
    const paramsRef = useRef(params);
    useLayoutEffect(() => {
        paramsRef.current = params;
    });

    // The session is touched only in event handlers, never in render, so a ref avoids the re-renders state would trigger.
    const sessionRef = useRef<SessionState>(IDLE);

    // useState's lazy init builds the API once (setter never called) — a stable reference for deps, without reading a ref in render.
    const [api] = useState<Api<TItem>>(() => ({
        applyShiftClick: (target, shiftKey) => {
            if (!shiftKey) {
                return false;
            }
            const currentParams = paramsRef.current;
            const result = computeShiftRange(currentParams, sessionRef.current, target);
            if (!result) {
                return false;
            }
            // The session is written first so an onApplyRange that calls back into the api isn't clobbered.
            sessionRef.current = {kind: 'ranging', anchor: result.anchor, painted: result.painted};
            currentParams.onApplyRange?.(result.batch);
            return true;
        },
        notifyAnchor: (item) => {
            const currentParams = paramsRef.current;
            const key = keyOf(currentParams, item);
            // Keeping the last reachable anchor beats storing one that sends the next shift+click to the top of the list.
            if (key == null || !canAnchor(currentParams, key)) {
                // The click still ends the range. Keeping what it painted would let the next shift+click give back rows this click never touched.
                const session = sessionRef.current;
                if (session.kind === 'ranging') {
                    sessionRef.current = {kind: 'anchored', anchor: session.anchor};
                }
                return;
            }
            sessionRef.current = {kind: 'anchored', anchor: key};
        },
        seedRangeFromSelection: (members) => {
            // Recorded, not resolved: the rows may not be in the list yet.
            if (typeof members === 'function') {
                sessionRef.current = {kind: 'seeded', isMember: members, carried: NO_KEYS};
                return;
            }
            const set = members instanceof Set ? members : new Set(members);
            // An empty block replaces nothing, so the session it would have replaced is still the truth.
            if (set.size === 0) {
                return;
            }
            sessionRef.current = {kind: 'seeded', isMember: (key) => set.has(key), carried: NO_KEYS};
        },
        seedFullRange: () => {
            // Every row counts, including ones that load before the next shift+click, and the rows on screen now stay in even if they leave first.
            sessionRef.current = {kind: 'seeded', isMember: () => true, carried: seedRangeState(paramsRef.current, () => true, NO_KEYS)?.painted ?? NO_KEYS};
        },
        clearAnchor: () => {
            sessionRef.current = IDLE;
        },
    }));

    return api;
}

type ShiftRangeResult<TItem> = {
    batch: ShiftRangeBatch<TItem>;
    anchor: string;
    painted: ReadonlySet<string>;
};

type KeyIndexEntry = {
    /** Another key function can name the same rows differently, so an entry is only reused for the function that built it */
    getItemKey: unknown;

    keyToIndex: ReadonlyMap<string, number>;
};

// Lists usually keep the same items array across clicks, so each click can look rows up without scanning them again.
const keyIndexCache = new WeakMap<WeakKey, KeyIndexEntry>();

function peekKeyIndex<TItem>(params: Params<TItem>): ReadonlyMap<string, number> | undefined {
    if (params.keyIndex) {
        return params.keyIndex;
    }
    const cached = keyIndexCache.get(params.items);
    return cached?.getItemKey === params.getItemKey ? cached.keyToIndex : undefined;
}

/** The anchor, target and painted lookups are O(1) instead of repeated linear scans. */
function getKeyIndex<TItem>(params: Params<TItem>): ReadonlyMap<string, number> {
    const cached = peekKeyIndex(params);
    if (cached) {
        return cached;
    }
    const keyToIndex = new Map<string, number>();
    for (const [index, row] of params.items.entries()) {
        const key = keyOf(params, row);
        if (key !== null && !keyToIndex.has(key)) {
            keyToIndex.set(key, index);
        }
    }
    keyIndexCache.set(params.items, {getItemKey: params.getItemKey, keyToIndex});
    return keyToIndex;
}

function seedRangeState<TItem>(params: Params<TItem>, isIncluded: (key: string) => boolean, carried: ReadonlySet<string>): RangingSession | null {
    let anchor: string | null = null;
    const painted = new Set<string>(carried);
    for (const item of params.items) {
        if (isExcluded(params, item)) {
            continue;
        }
        const key = keyOf(params, item);
        if (key === null || !isIncluded(key)) {
            continue;
        }
        anchor ??= key;
        painted.add(key);
    }
    if (anchor !== null) {
        return {kind: 'ranging', anchor, painted};
    }
    return null;
}

type AdoptedBlock = {anchor: string; painted: ReadonlySet<string>};

/**
 * Rows selected without being picked on their own came from a block, which a range may narrow — but only the block the click lands in:
 * the run of selected rows around the target, ended by a header or by a row outside the selection. Another block the user picked is
 * a separate gesture, and a click that never reached it must not give it back.
 */
function adoptUnprotectedBlock<TItem>(params: Params<TItem>, keyToIndex: ReadonlyMap<string, number>, targetKey: string): AdoptedBlock | null {
    // Without a protection predicate of its own every selected row is protected, so there is no block by definition.
    const isProtected = params.isItemProtected;
    const targetIdx = keyToIndex.get(targetKey);
    const target = targetIdx === undefined ? undefined : params.items.at(targetIdx);
    if (!isProtected || targetIdx === undefined || target == null || !params.isItemSelected(target)) {
        return null;
    }

    // A row that cannot be selected sits inside a block without ending it, as a row being deleted does inside a group.
    const continuesRun = (row: TItem | undefined) => row != null && !params.isHeaderItem?.(row) && (!!params.isDisabledItem?.(row) || params.isItemSelected(row));
    let start = targetIdx;
    while (start > 0 && continuesRun(params.items.at(start - 1))) {
        start--;
    }
    let end = targetIdx;
    while (end < params.items.length - 1 && continuesRun(params.items.at(end + 1))) {
        end++;
    }

    let anchor: string | null = null;
    const painted = new Set<string>();
    for (const row of params.items.slice(start, end + 1)) {
        const key = isExcluded(params, row) ? null : keyOf(params, row);
        if (key == null) {
            continue;
        }
        anchor ??= key;
        if (!isProtected(row)) {
            painted.add(key);
        }
    }
    // A run of rows all picked on their own is not a block, so the anchor rule for a cold click stands.
    return anchor !== null && painted.size > 0 ? {anchor, painted} : null;
}

function computeShiftRange<TItem>(params: Params<TItem>, state: SessionState, target: TItem): ShiftRangeResult<TItem> | null {
    const targetKey = keyOf(params, target);
    if (targetKey == null || isExcluded(params, target)) {
        return null;
    }

    const keyToIndex = getKeyIndex(params);

    // With none of a seeded block on screen there is nothing to narrow, so the click starts a range where it landed.
    const resolved: ResolvedSession = state.kind === 'seeded' ? (seedRangeState(params, state.isMember, state.carried) ?? {kind: 'anchored', anchor: targetKey}) : state;

    const seed = resolved.kind === 'idle' ? null : resolved.anchor;
    const resolvedAnchor = resolveAnchor(params, keyToIndex, seed);
    if (resolvedAnchor == null) {
        return null;
    }
    // The session survives only while the same anchor does; a re-resolved or cold anchor starts fresh.
    const sameAnchor = resolved.kind !== 'idle' && resolvedAnchor === resolved.anchor;
    const continuing = resolved.kind === 'ranging' && sameAnchor;
    // Starting fresh inside a block anchors at that block's start instead, so the span stays inside the block it narrows.
    const adoptedBlock = sameAnchor ? null : adoptUnprotectedBlock(params, keyToIndex, targetKey);
    const anchor = adoptedBlock?.anchor ?? resolvedAnchor;
    let prevPainted: ReadonlySet<string>;
    if (continuing) {
        prevPainted = resolved.painted;
    } else {
        prevPainted = adoptedBlock?.painted ?? NO_KEYS;
    }

    const anchorIdx = keyToIndex.get(anchor);
    const targetIdx = keyToIndex.get(targetKey);
    if (anchorIdx === undefined || targetIdx === undefined) {
        return null;
    }

    const isProtected = params.isItemProtected ?? params.isItemSelected;
    const newRange = orderedRange(anchorIdx, targetIdx);
    const rangeRows: TItem[] = [];
    const newRangeKeys = new Set<string>();
    const painted = new Set<string>();
    for (let i = newRange[0]; i <= newRange[1]; i++) {
        const row = params.items.at(i);
        if (row == null || isExcluded(params, row)) {
            continue;
        }
        const key = keyOf(params, row);
        // No key means no identity to collapse by later, so the row can't join the range.
        if (key == null) {
            continue;
        }
        rangeRows.push(row);
        newRangeKeys.add(key);
        // A protected row this session has not painted stays out of `painted`, so a later shrink never deselects it.
        if (prevPainted.has(key) || !isProtected(row)) {
            painted.add(key);
        }
    }

    // Painted rows that leave the range collapse back to deselected, matched by key so re-sorts and removals can't hide them.
    const targetSide = Math.sign(targetIdx - anchorIdx);
    const collapseRows: TItem[] = [];
    const carriedPainted: string[] = [];
    for (const key of prevPainted) {
        if (newRangeKeys.has(key)) {
            continue;
        }
        const idx = keyToIndex.get(key);
        if (idx === undefined) {
            // A hidden row can't go in the batch — it stays painted so the collapse lands once it's back.
            carriedPainted.push(key);
            continue;
        }
        // Crossing the anchor paints the other side without undoing this one (Gmail/production behavior); only same-side rows collapse as the endpoint moves.
        if (targetSide !== 0 && Math.sign(idx - anchorIdx) === -targetSide) {
            carriedPainted.push(key);
            continue;
        }
        const row = params.items.at(idx);
        if (row == null) {
            carriedPainted.push(key);
        } else {
            // Present rows always collapse, even ones disabled mid-session — a disabled checkbox can't be unchecked any other way.
            collapseRows.push(row);
        }
    }

    for (const key of carriedPainted) {
        painted.add(key);
    }

    return {batch: {toSelect: rangeRows, toDeselect: collapseRows}, anchor, painted};
}

function keyOf<TItem>(params: Params<TItem>, item: TItem | null | undefined): string | null {
    if (item == null) {
        return null;
    }
    return params.getItemKey(item) ?? null;
}

/** Matched by key, since callers pass clones. Asks the first row with the key, as `resolveAnchor` does, so a stored anchor is one the next shift+click accepts. */
function canAnchor<TItem>(params: Params<TItem>, key: string): boolean {
    // A plain click doesn't build an index of its own. When the rows change between clicks, a scan that stops at the clicked row costs less than indexing them all.
    const keyIndex = peekKeyIndex(params);
    const index = keyIndex ? keyIndex.get(key) : params.items.findIndex((row) => keyOf(params, row) === key);
    return index !== undefined && index !== -1 && !isExcluded(params, params.items.at(index));
}

function isExcluded<TItem>(params: Params<TItem>, item: TItem | null | undefined): boolean {
    if (item == null) {
        return true;
    }
    if (params.isHeaderItem?.(item)) {
        return true;
    }
    if (params.isDisabledItem?.(item)) {
        return true;
    }
    return false;
}

function orderedRange(a: number, b: number): readonly [number, number] {
    return a <= b ? [a, b] : [b, a];
}

function resolveAnchor<TItem>(params: Params<TItem>, keyToIndex: ReadonlyMap<string, number>, source: string | null): string | null {
    if (source !== null) {
        const idx = keyToIndex.get(source);
        if (idx !== undefined && !isExcluded(params, params.items.at(idx))) {
            return source;
        }
    }
    for (const row of params.items) {
        if (isExcluded(params, row)) {
            continue;
        }
        const key = keyOf(params, row);
        if (key != null && params.isItemSelected(row)) {
            return key;
        }
    }
    // A first shift+click with no prior anchor and no selection ranges from the first selectable row (Excel/Sheets/Finder).
    for (const row of params.items) {
        if (isExcluded(params, row)) {
            continue;
        }
        const key = keyOf(params, row);
        if (key != null) {
            return key;
        }
    }
    return null;
}

export default useShiftRangeSelection;
