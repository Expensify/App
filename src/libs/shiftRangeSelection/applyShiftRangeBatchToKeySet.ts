import type {ShiftRangeBatch} from './types';

/**
 * Apply a shift-range batch to primitive keys, preserving selection order. No filtering here — the range hook
 * already excludes header/disabled rows when it builds the batch, so it stays the single source of truth on what is selectable.
 */
function applyShiftRangeBatchToKeySet<TItem, TKey extends string | number>(
    batch: ShiftRangeBatch<TItem>,
    prevKeys: Iterable<TKey>,
    getKey: (item: TItem) => TKey | null | undefined,
): Set<TKey> {
    const next = new Set(prevKeys);
    for (const item of batch.toDeselect) {
        const key = getKey(item);
        if (key != null) {
            next.delete(key);
        }
    }
    for (const item of batch.toSelect) {
        const key = getKey(item);
        if (key != null) {
            next.add(key);
        }
    }
    return next;
}

export default applyShiftRangeBatchToKeySet;
