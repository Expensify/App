import {getCompanyCardColumnMappings} from '@libs/importSpreadsheetUtils';
import Navigation from '@libs/Navigation/Navigation';
import revokeBlobURL from '@libs/revokeBlobURL';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type ImportedSpreadsheet from '@src/types/onyx/ImportedSpreadsheet';
import type {ImportFinalModal, ImportTransactionSettings} from '@src/types/onyx/ImportedSpreadsheet';
import type {SavedCSVColumnLayoutData} from '@src/types/onyx/SavedCSVColumnLayout';

import Onyx from 'react-native-onyx';

type ImportFinalModalResult = {
    promise: Promise<ImportFinalModal>;
    cancel: () => void;
};

// A multi-level tag import is the only one that reads the stored file again after parsing, when importMultiLevelTags uploads
// it, so its web blob URL is kept alive here until the spreadsheet is replaced or the import page closes. A blob URL doesn't
// survive a page refresh, so keeping it in memory loses nothing.
let multiLevelTagsFileURI: string | undefined;

function releaseMultiLevelTagsFile(nextFileURI?: string) {
    if (multiLevelTagsFileURI !== nextFileURI) {
        revokeBlobURL(multiLevelTagsFileURI);
    }
    multiLevelTagsFileURI = nextFileURI;
}

function setSpreadsheetData(
    data: string[][],
    fileURI: string,
    fileType: ImportedSpreadsheet['fileType'],
    fileName: string,
    isImportingMultiLevelTags: boolean,
    importTransactionSettings?: ImportTransactionSettings,
    isAppendingToExistingLists = false,
    shouldExpandToFitData = false,
): Promise<void | void[]> {
    // Validate that data is a non-empty array
    if (!Array.isArray(data) || data.length === 0) {
        return Promise.reject(new Error('Invalid data format: data is empty or not an array'));
    }

    // Validate that we have at least one row with data
    const firstRow = data.at(0);
    if (!Array.isArray(firstRow) || firstRow.length === 0) {
        return Promise.reject(new Error('Invalid data format: first row is empty or not an array'));
    }

    // Require at least 2 rows (header + data) for most imports
    if (data.length < 2) {
        return Promise.reject(new Error('Invalid data format: file must contain at least 2 rows'));
    }

    // SheetJS can omit trailing blank headers, so use populated cells rather than trailing whitespace or empty formula results to extend the first row.
    const dataWidth = data.reduce((max, row) => Math.max(max, row.findLastIndex((cell) => String(cell ?? '').trim() !== '') + 1), 0);
    if (dataWidth === 0) {
        return Promise.reject(new Error('Invalid data format: file has no non-blank cells'));
    }

    // Only transaction imports need unnamed data columns beyond the first row. Other imports keep blank first-row columns for clearing existing values, without adding cards for stray notes.
    const numColumns = shouldExpandToFitData ? Math.max(firstRow.length, dataWidth) : firstRow.length;

    const populatedColumnIndexes = new Set<number>();
    if (shouldExpandToFitData) {
        for (const row of data) {
            for (const [colIndex, cell] of row.entries()) {
                if (String(cell ?? '').trim() === '') {
                    continue;
                }
                populatedColumnIndexes.add(colIndex);
            }
            if (populatedColumnIndexes.size === numColumns) {
                break;
            }
        }
    }

    // Keep gap indexes without allocating cells for them. The first column retains the row count used by import consumers.
    const transposedData: string[][] = Array.from({length: numColumns}, (_, colIndex) => {
        if (shouldExpandToFitData && colIndex !== 0 && !populatedColumnIndexes.has(colIndex)) {
            return [];
        }
        return data.map((row) => String(row.at(colIndex) ?? ''));
    });

    const columnNames: Record<number, string> = {};
    for (let colIndex = 0; colIndex < numColumns; colIndex++) {
        columnNames[colIndex] = CONST.CSV_IMPORT_COLUMNS.IGNORE;
    }

    releaseMultiLevelTagsFile(isImportingMultiLevelTags ? fileURI : undefined);

    // Use Onyx.set to replace the entire object (avoiding stale column data from previous files)
    // but include the preserved settings passed from the caller
    return Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, {
        data: transposedData,
        columns: columnNames,
        fileURI,
        fileType,
        fileName,
        isImportingMultiLevelTags,
        isAppendingToExistingLists,
        // Preserve transaction import settings that were configured before file upload
        importTransactionSettings,
        containsHeader: true,
        isImportingIndependentMultiLevelTags: false,
        isGLAdjacent: false,
    });
}

function setColumnName(columnIndex: number, columnName: string): Promise<void> {
    return Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {columns: {[columnIndex]: columnName}});
}

function setContainsHeader(containsHeader: boolean): Promise<void> {
    return Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {containsHeader});
}

function closeImportPage(): Promise<void> {
    releaseMultiLevelTagsFile();
    return Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {
        data: null,
        columns: null,
        fileURI: null,
        importFinalModalID: null,
        importFinalModal: null,
        shouldShowMemberRolePermissionWarning: null,
        // Clear the import settings so the next import starts fresh
        importTransactionSettings: null,
    });
}

async function startNewPersonalCardImport(): Promise<void> {
    // A restored upload route may not have mounted the settings screen that normally clears an abandoned draft.
    await closeImportPage();
    Navigation.navigate(ROUTES.SETTINGS_WALLET_IMPORT_TRANSACTIONS);
}

function getImportFailedFinalModal(): ImportFinalModal {
    return {
        titleKey: 'spreadsheet.importFailedTitle',
        promptKey: 'spreadsheet.importFailedDescription',
    };
}

function getImportFinalModalID(): string {
    return `${Date.now()}-${Math.random()}`;
}

function getImportFinalModalOnyxData(importFinalModalID: string, importFinalModal: ImportFinalModal) {
    return {
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.IMPORTED_SPREADSHEET,
        value: {
            importFinalModalID,
            importFinalModal,
        },
    };
}

function waitForImportFinalModal(importFinalModalID: string): ImportFinalModalResult {
    let connection: ReturnType<typeof Onyx.connectWithoutView>;
    let isPending = true;

    const promise = new Promise<ImportFinalModal>((resolve) => {
        connection = Onyx.connectWithoutView({
            key: ONYXKEYS.IMPORTED_SPREADSHEET,
            callback: (spreadsheet) => {
                if (!isPending || spreadsheet?.importFinalModalID !== importFinalModalID || !spreadsheet?.importFinalModal) {
                    return;
                }

                isPending = false;
                connection.unsubscribe();
                resolve(spreadsheet.importFinalModal);
            },
        });
    });

    return {
        promise,
        cancel: () => {
            if (!isPending) {
                return;
            }

            isPending = false;
            connection.unsubscribe();
        },
    };
}

function setImportTransactionCardName(cardDisplayName: string): Promise<void> {
    return Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {
        importTransactionSettings: {
            cardDisplayName,
        },
    });
}

function setImportTransactionCurrency(currency: string): Promise<void> {
    return Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {
        importTransactionSettings: {
            currency,
        },
    });
}

function setImportTransactionSettings(cardDisplayName: string, currency: string, isReimbursable: boolean, flipAmountSign: boolean): Promise<void> {
    return Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {
        importTransactionSettings: {
            cardDisplayName,
            currency,
            isReimbursable,
            flipAmountSign,
        },
    });
}

/**
 * Applies saved column mappings to the spreadsheet data if the column headers match.
 * This is used when importing transactions to an existing card that has a saved layout.
 *
 * @param spreadsheetData - The spreadsheet data in column-major format
 * @param savedLayout - The saved column layout for this card
 */
function applySavedColumnMappings(spreadsheetData: string[][], savedLayout: SavedCSVColumnLayoutData): void {
    const columnMapping = savedLayout?.columnMapping;
    if (!columnMapping?.names) {
        return;
    }
    const savedNames = columnMapping.names;

    const headerToIndex: Record<string, number> = {};
    for (const [index, column] of spreadsheetData.entries()) {
        const headerName = column.at(0)?.trim();
        if (headerName) {
            headerToIndex[headerName] = index;
        }
    }

    const columnUpdates: Record<number, string> = {};

    for (const role of CONST.CSV_IMPORT_COLUMNS.TRANSACTION_FIELDS) {
        const savedColumnName = savedNames[role];
        if (typeof savedColumnName !== 'string') {
            continue;
        }
        const trimmedName = savedColumnName.trim();
        if (trimmedName && headerToIndex[trimmedName] !== undefined) {
            columnUpdates[headerToIndex[trimmedName]] = role;
        }
    }

    if (Object.keys(columnUpdates).length > 0) {
        Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {columns: columnUpdates});
    }
}

/**
 * Applies the auto-detected company card column mapping to the freshly uploaded spreadsheet.
 *
 * The mapping is computed in a single coordinated pass (header-first, with the saved layout as a positional fallback)
 * so that a property is never pre-selected on more than one column. The complete map - including the columns that stay
 * `ignore` - is written so re-running (e.g. when the file or the selectable roles change) fully replaces any prior
 * auto-selection instead of leaving stale duplicates behind.
 *
 * @param spreadsheetData - The spreadsheet data in column-major format
 * @param savedColumnMappings - Saved mappings from uploadLayoutSettings, keyed by field role with a column index value
 * @param availableColumnRoles - The field roles currently selectable in the mapping UI
 */
function applyCompanyCardColumnMappings(spreadsheetData: string[][], savedColumnMappings: Record<string, string> | undefined, availableColumnRoles: string[]): void {
    if (!Array.isArray(spreadsheetData) || spreadsheetData.length === 0) {
        return;
    }

    const columns = getCompanyCardColumnMappings(spreadsheetData, savedColumnMappings, availableColumnRoles);
    Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {columns});
}

export {
    setSpreadsheetData,
    setColumnName,
    closeImportPage,
    startNewPersonalCardImport,
    setContainsHeader,
    setImportTransactionCardName,
    setImportTransactionCurrency,
    setImportTransactionSettings,
    applySavedColumnMappings,
    applyCompanyCardColumnMappings,
    getImportFailedFinalModal,
    getImportFinalModalID,
    getImportFinalModalOnyxData,
    waitForImportFinalModal,
};
