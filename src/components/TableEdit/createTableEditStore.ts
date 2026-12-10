/**
 * Draft store behind table edit mode. It lives above the list, so drafts outlive rows that a virtualized list
 * unmounts while scrolling. Cells subscribe to their own (row, field) entry, so a keystroke re-renders only the cell
 * being typed in.
 */
type RowKey = string;
type DraftField = string;

type CellDraft = {
    value: unknown;
};

type DraftValues = ReadonlyMap<RowKey, ReadonlyMap<DraftField, unknown>>;

/** Writes every draft of a table at once */
type CommitRows = (drafts: DraftValues) => Promise<void>;

type TableEditStore = {
    getDraft: (rowKey: RowKey, field: DraftField) => CellDraft | undefined;
    setDraft: (rowKey: RowKey, field: DraftField, value: unknown) => void;
    deleteDraft: (rowKey: RowKey, field: DraftField) => void;
    getValues: () => DraftValues;
    clear: () => void;
    subscribeCell: (rowKey: RowKey, field: DraftField, listener: () => void) => () => void;
};

const CELL_KEY_SEPARATOR = '\n';

function getCellKey(rowKey: RowKey, field: DraftField) {
    return `${rowKey}${CELL_KEY_SEPARATOR}${field}`;
}

function createTableEditStore(): TableEditStore {
    const rows = new Map<RowKey, Map<DraftField, CellDraft>>();
    const cellListeners = new Map<string, Set<() => void>>();

    const notify = (rowKey: RowKey, field: DraftField) => {
        for (const listener of cellListeners.get(getCellKey(rowKey, field)) ?? []) {
            listener();
        }
    };

    const deleteDraft = (rowKey: RowKey, field: DraftField) => {
        const row = rows.get(rowKey);
        if (!row?.has(field)) {
            return;
        }
        row.delete(field);
        if (row.size === 0) {
            rows.delete(rowKey);
        }
        notify(rowKey, field);
    };

    return {
        getDraft: (rowKey, field) => rows.get(rowKey)?.get(field),
        setDraft: (rowKey, field, value) => {
            const row = rows.get(rowKey) ?? new Map<DraftField, CellDraft>();
            row.set(field, {value});
            rows.set(rowKey, row);
            notify(rowKey, field);
        },
        deleteDraft,
        getValues: () => new Map([...rows].map(([rowKey, row]) => [rowKey, new Map([...row].map(([field, draft]) => [field, draft.value]))])),
        clear: () => {
            const cells = [...rows].flatMap(([rowKey, row]) => [...row.keys()].map((field) => [rowKey, field] as const));
            for (const [rowKey, field] of cells) {
                deleteDraft(rowKey, field);
            }
        },
        subscribeCell: (rowKey, field, listener) => {
            const cellKey = getCellKey(rowKey, field);
            const listeners = cellListeners.get(cellKey) ?? new Set<() => void>();
            cellListeners.set(cellKey, listeners);
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0) {
                    cellListeners.delete(cellKey);
                }
            };
        },
    };
}

export default createTableEditStore;
export type {CellDraft, CommitRows, DraftField, DraftValues, RowKey, TableEditStore};
