import {applyCompanyCardColumnMappings, closeImportPage, setSpreadsheetData} from '@libs/actions/ImportSpreadsheet';
import {buildTransactionListFromSpreadsheet} from '@libs/actions/ImportTransactions';
import {buildCategoriesFromSpreadsheet} from '@libs/ImportCategoriesUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type ImportedSpreadsheet from '@src/types/onyx/ImportedSpreadsheet';

import Onyx from 'react-native-onyx';
import * as XLSX from 'xlsx';

/**
 * Builds a sparse row, mirroring what `XLSX.utils.sheet_to_json(worksheet, {header: 1})` returns for a sheet with a
 * blank column: the missing cell is left as an array *hole*, not as `undefined`.
 */
function buildSparseRow(cells: string[], holeIndexes: number[]): string[] {
    const row = new Array<string>(cells.length);
    for (const [index, cell] of cells.entries()) {
        if (holeIndexes.includes(index)) {
            continue;
        }
        row[index] = cell;
    }
    return row;
}

function isImportedSpreadsheet(value: unknown): value is ImportedSpreadsheet {
    return typeof value === 'object' && !!value && 'data' in value;
}

function hasColumnMappings(value: unknown): value is {columns: Record<number, string>} {
    return typeof value === 'object' && !!value && 'columns' in value;
}

/** Replays the column-major to row-major transpose the company cards import runs when Import is pressed. */
function transposeBackToRows(columns: string[][]): string[][] {
    const rows: string[][] = [];
    for (let rowIndex = 0; rowIndex < (columns.at(0)?.length ?? 0); rowIndex++) {
        const row: string[] = [];
        for (const column of columns) {
            row.push(column.at(rowIndex) ?? '');
        }
        rows.push(row);
    }
    return rows;
}

describe('ImportSpreadsheet', () => {
    describe('setSpreadsheetData', () => {
        let storedSpreadsheet: ImportedSpreadsheet | undefined;

        beforeEach(() => {
            storedSpreadsheet = undefined;
            jest.spyOn(Onyx, 'set').mockImplementation((key, value) => {
                if (key === ONYXKEYS.IMPORTED_SPREADSHEET && isImportedSpreadsheet(value)) {
                    storedSpreadsheet = value;
                }
                return Promise.resolve();
            });
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        async function importData(data: string[][], shouldExpandToFitData = false) {
            await setSpreadsheetData(data, 'file://spreadsheet.csv', 'text/csv', 'spreadsheet.csv', false, undefined, false, shouldExpandToFitData);
            expect(storedSpreadsheet).toBeDefined();
            return storedSpreadsheet;
        }

        it('transposes dense data to column-major format', async () => {
            const spreadsheet = await importData([
                ['Date', 'Merchant', 'Amount'],
                ['2026-07-21', 'Starbucks', '10'],
                ['2026-07-22', 'Amazon', '20'],
            ]);

            expect(spreadsheet?.data).toEqual([
                ['Date', '2026-07-21', '2026-07-22'],
                ['Merchant', 'Starbucks', 'Amazon'],
                ['Amount', '10', '20'],
            ]);
            expect(Object.values(spreadsheet?.columns ?? {})).toEqual([CONST.CSV_IMPORT_COLUMNS.IGNORE, CONST.CSV_IMPORT_COLUMNS.IGNORE, CONST.CSV_IMPORT_COLUMNS.IGNORE]);
        });

        it('produces a dense column for a blank column in the header row', async () => {
            const spreadsheet = await importData([buildSparseRow(['Date', '', 'Amount'], [1]), buildSparseRow(['2026-07-21', '', '10'], [1])]);

            expect(spreadsheet?.data).toEqual([
                ['Date', '2026-07-21'],
                ['', ''],
                ['Amount', '10'],
            ]);
            // Object.keys skips array holes, so this only matches the length when every index holds a real column
            expect(Object.keys(spreadsheet?.data ?? []).length).toBe(spreadsheet?.data?.length);
        });

        it('keeps the column count in sync with the generated column roles', async () => {
            const spreadsheet = await importData([buildSparseRow(['Date', '', '', 'Amount'], [1, 2]), buildSparseRow(['2026-07-21', '', '', '10'], [1, 2])]);

            expect(spreadsheet?.data?.length).toBe(4);
            expect(Object.keys(spreadsheet?.data ?? []).length).toBe(4);
            expect(Object.keys(spreadsheet?.columns ?? {}).length).toBe(4);
        });

        it('lets the company cards import transpose the data back without throwing', async () => {
            const spreadsheet = await importData([buildSparseRow(['Date', '', 'Amount'], [1]), buildSparseRow(['2026-07-21', '', '10'], [1]), buildSparseRow(['2026-07-22', '', '20'], [1])]);

            expect(transposeBackToRows(spreadsheet?.data ?? [])).toEqual([
                ['Date', '', 'Amount'],
                ['2026-07-21', '', '10'],
                ['2026-07-22', '', '20'],
            ]);
        });

        it('pads ragged rows so every column has one cell per row', async () => {
            const spreadsheet = await importData([
                ['Date', 'Merchant', 'Amount'],
                ['2026-07-21', 'Starbucks'],
            ]);

            expect(spreadsheet?.data).toEqual([
                ['Date', '2026-07-21'],
                ['Merchant', 'Starbucks'],
                ['Amount', ''],
            ]);
        });

        it('preserves data columns beyond a blank trailing header', async () => {
            // Given SheetJS omits trailing blank header cells but retains the populated data cells.
            const data = [
                ['Date', 'Merchant'],
                ['2026-11-30', 'Cafe', '12.34'],
            ];

            // When the rows are transposed for manual column mapping.
            const spreadsheet = await importData(data, true);

            // Then the unnamed amount column remains available rather than being silently discarded.
            expect(spreadsheet?.data?.at(2)).toEqual(['', '12.34']);
            expect(Object.keys(spreadsheet?.columns ?? {})).toHaveLength(3);
        });

        it('preserves a blank final XLSX column so imports without headers can clear existing GL codes', async () => {
            // Given a real XLSX without headers whose final blank column is intended to clear existing GL codes.
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(
                workbook,
                XLSX.utils.aoa_to_sheet([
                    ['Travel', ''],
                    ['Meals', ''],
                ]),
                'Categories',
            );
            const parsedWorkbook = XLSX.read(XLSX.write(workbook, {bookType: 'xlsx', type: 'buffer'}), {type: 'buffer', raw: true, cellDates: true, sheets: 0});
            const data = XLSX.utils.sheet_to_json<string[]>(parsedWorkbook.Sheets[parsedWorkbook.SheetNames[0]], {header: 1, blankrows: false, raw: true});

            // When the shared upload preparation runs before the user maps the final column to GL Code.
            const spreadsheet = await importData(data);

            // Then preparation preserves the selectable column, and mapping it clears rather than preserves existing codes.
            expect(spreadsheet?.data).toEqual([
                ['Travel', 'Meals'],
                ['', ''],
            ]);
            if (!spreadsheet) {
                throw new Error('Spreadsheet was not stored');
            }
            const mappedSpreadsheet = {
                ...spreadsheet,
                containsHeader: false,
                columns: Object.fromEntries([CONST.CSV_IMPORT_COLUMNS.NAME, CONST.CSV_IMPORT_COLUMNS.GL_CODE].map((role, index) => [index, role])),
            };
            const categories = buildCategoriesFromSpreadsheet(mappedSpreadsheet, {
                // eslint-disable-next-line @typescript-eslint/naming-convention -- Category GL codes use the backend field name.
                Travel: {name: 'Travel', enabled: true, 'GL Code': '501'},
                // eslint-disable-next-line @typescript-eslint/naming-convention -- Category GL codes use the backend field name.
                Meals: {name: 'Meals', enabled: true, 'GL Code': '502'},
            });
            expect(categories?.map((category) => category['GL Code'])).toEqual(['', '']);
        });

        it.each([false, true])('does not widen non-transaction imports for stray cells (multi-level tags: %s)', async (isImportingMultiLevelTags) => {
            // Given a two-column category or tag file with an unrelated note in Excel column XFD.
            const row = ['Meals', '502'];
            row[16383] = 'Internal note';

            // When upload preparation uses its default width, even if transaction settings remain from a previous import.
            await setSpreadsheetData(
                [['Name', 'GL Code'], row],
                'file://spreadsheet.xlsx',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'spreadsheet.xlsx',
                isImportingMultiLevelTags,
                {
                    cardDisplayName: 'Previous import',
                },
            );

            // Then only the two declared columns reach the preview, preserving their values and mappings.
            expect(storedSpreadsheet?.data).toEqual([
                ['Name', 'Meals'],
                ['GL Code', '502'],
            ]);
            expect(Object.keys(storedSpreadsheet?.columns ?? {})).toHaveLength(2);
        });

        it('rejects data that does not have at least a header and one row', async () => {
            await expect(setSpreadsheetData([['Date', 'Amount']], 'file://spreadsheet.csv', 'text/csv', 'spreadsheet.csv', false)).rejects.toThrow(
                'Invalid data format: file must contain at least 2 rows',
            );
            expect(storedSpreadsheet).toBeUndefined();
        });

        it.each(['', ' ', '\t'])('ignores a trailing blank cell (%j) beyond the populated columns', async (blankCell) => {
            // Given a parsed file with a trailing blank or empty formula result beyond its real columns.
            const data = [
                ['Date', 'Merchant', 'Amount'],
                ['2026-11-30', 'Cafe', '0', blankCell],
            ];

            // When it is prepared for manual mapping.
            const spreadsheet = await importData(data, true);

            // Then the blank does not add a card, and the valid zero amount is not discarded.
            expect(spreadsheet?.data).toHaveLength(3);
            expect(spreadsheet?.data?.at(2)).toEqual(['Amount', '0']);
        });

        it('preserves original indexes when a populated cell is far beyond the header', async () => {
            // Given a sparse worksheet whose last populated cell is in Excel column XFD.
            const row = ['2026-11-30', 'Cafe', '12.34'];
            row[16383] = '99';

            // When the sparse rows are transposed without compacting the source columns.
            const spreadsheet = await importData([['Date', 'Merchant', 'Amount'], row], true);

            // Then saved indexes and the data used for importing still refer to the original file positions.
            expect(spreadsheet?.data).toHaveLength(16384);
            expect(spreadsheet?.data?.at(3)).toEqual([]);
            expect(spreadsheet?.data?.at(16383)).toEqual(['', '99']);
            expect(Object.keys(spreadsheet?.columns ?? {})).toHaveLength(16384);
        });

        it('does not allocate a cell per row for blank gaps in sparse transaction files', async () => {
            // Given a small transaction file with one note at XFD, blank gaps must not become a full rectangular grid.
            const lastRow = ['2026-12-10', 'Cafe', '12.34'];
            lastRow[16383] = 'Reference note';
            const data = [['Date', 'Merchant', 'Amount'], ...Array.from({length: 255}, () => ['2026-12-10', 'Cafe', '12.34']), lastRow];

            // When transaction preparation preserves the original source indexes.
            const spreadsheet = await importData(data, true);

            // Then only the four populated columns allocate cells, and every gap still holds a defined array.
            expect(spreadsheet?.data).toHaveLength(16384);
            expect(Object.keys(spreadsheet?.data ?? {})).toHaveLength(16384);
            expect(spreadsheet?.data?.every(Array.isArray)).toBe(true);
            expect(spreadsheet?.data?.reduce((count, column) => count + column.length, 0)).toBe(4 * data.length);
            expect(spreadsheet?.data?.at(16383)?.at(-1)).toBe('Reference note');
            expect(Object.keys(spreadsheet?.columns ?? {})).toHaveLength(16384);
            expect(Object.keys(data.at(-1) ?? {})).toHaveLength(4);
        });

        it.each(['', ' ', '\t'])('retains an empty first column as the row-count reference (%j)', async (blankCell) => {
            // Given a transaction file with an empty first column, import consumers still derive its row count from that column.
            const data = [
                [blankCell, 'Date', '', 'Amount'],
                [blankCell, '2026-12-10', '', '0'],
            ];

            // When blank gap columns are stored without allocating a cell per row.
            const spreadsheet = await importData(data, true);

            // Then row reconstruction stays lossless, including the zero amount at its original index.
            expect(spreadsheet?.data?.at(0)).toEqual([blankCell, blankCell]);
            expect(spreadsheet?.data?.at(2)).toEqual([]);
            expect(spreadsheet?.data?.at(3)).toEqual(['Amount', '0']);
            expect(transposeBackToRows(spreadsheet?.data ?? [])).toEqual(data);
            if (!spreadsheet) {
                throw new Error('Spreadsheet was not stored');
            }
            const columns = Object.fromEntries(
                [CONST.CSV_IMPORT_COLUMNS.IGNORE, CONST.CSV_IMPORT_COLUMNS.DATE, CONST.CSV_IMPORT_COLUMNS.IGNORE, CONST.CSV_IMPORT_COLUMNS.AMOUNT].map((role, index) => [index, role]),
            );
            expect(buildTransactionListFromSpreadsheet({...spreadsheet, columns}, {}).map((transaction) => transaction.amount)).toEqual([0]);
        });

        it('keeps zero values and named empty columns while omitting whitespace-only gaps', async () => {
            // Given an unnamed amount column and an empty named field, neither may be mistaken for a blank gap.
            const data = [
                ['Date', '', ' ', 'Memo'],
                ['2026-12-10', '0', '\t', ''],
            ];

            // When transaction preparation checks which original columns contain meaningful cells.
            const spreadsheet = await importData(data, true);

            // Then mapping can still use the zero and named field, without storing cells for the whitespace-only gap.
            expect(spreadsheet?.data).toEqual([['Date', '2026-12-10'], ['', '0'], [], ['Memo', '']]);
        });

        it('rejects a file containing only blank cells instead of opening an empty mapping preview', async () => {
            // Given a file with rows but no meaningful headers or values.
            const data = [
                [' ', ''],
                ['\t', ''],
            ];

            // When the rows are prepared for manual mapping.
            // Then validation fails before replacing the spreadsheet with an empty column list.
            await expect(importData(data)).rejects.toThrow('file has no non-blank cells');
            expect(Onyx.set).not.toHaveBeenCalled();
        });
    });

    describe('applyCompanyCardColumnMappings', () => {
        let mergedColumns: Record<number, string> | undefined;

        beforeEach(() => {
            mergedColumns = undefined;
            jest.spyOn(Onyx, 'merge').mockImplementation((key, value) => {
                if (key === ONYXKEYS.IMPORTED_SPREADSHEET && hasColumnMappings(value)) {
                    mergedColumns = value.columns;
                }
                return Promise.resolve();
            });
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        const spreadsheetColumns = [
            ['Card', '1234'],
            ['Date', '2024-01-15'],
            ['Merchant', 'Coffee Shop'],
            ['Amount', '-5.00'],
            ['Currency', 'USD'],
            ['Notes', 'Team offsite'],
        ];
        const availableRoles = [
            CONST.CSV_IMPORT_COLUMNS.CARD_NUMBER,
            CONST.CSV_IMPORT_COLUMNS.POSTED_DATE,
            CONST.CSV_IMPORT_COLUMNS.MERCHANT,
            CONST.CSV_IMPORT_COLUMNS.AMOUNT,
            CONST.CSV_IMPORT_COLUMNS.CURRENCY,
            CONST.CSV_IMPORT_COLUMNS.EXTERNAL_ID,
        ];

        it('writes a role for every column, leaving the ones it cannot resolve as ignore', () => {
            applyCompanyCardColumnMappings(spreadsheetColumns, {cardNumber: '0', postedDate: '1', merchant: '2'}, availableRoles);

            // Asserted as entries because integer-like object keys trip the naming-convention lint rule.
            expect(Object.entries(mergedColumns ?? {})).toEqual([
                ['0', CONST.CSV_IMPORT_COLUMNS.CARD_NUMBER],
                ['1', CONST.CSV_IMPORT_COLUMNS.POSTED_DATE],
                ['2', CONST.CSV_IMPORT_COLUMNS.MERCHANT],
                ['3', CONST.CSV_IMPORT_COLUMNS.AMOUNT],
                ['4', CONST.CSV_IMPORT_COLUMNS.CURRENCY],
                ['5', CONST.CSV_IMPORT_COLUMNS.IGNORE],
            ]);
        });

        it('never restores a saved externalID mapping, which can point at the synthetic column rather than a real one', () => {
            applyCompanyCardColumnMappings(spreadsheetColumns, {cardNumber: '0', externalID: '5'}, availableRoles);

            // Column 5 is the saved externalID target, and it stays ignore for the user to map
            expect(Object.entries(mergedColumns ?? {})).toEqual([
                ['0', CONST.CSV_IMPORT_COLUMNS.CARD_NUMBER],
                ['1', CONST.CSV_IMPORT_COLUMNS.POSTED_DATE],
                ['2', CONST.CSV_IMPORT_COLUMNS.MERCHANT],
                ['3', CONST.CSV_IMPORT_COLUMNS.AMOUNT],
                ['4', CONST.CSV_IMPORT_COLUMNS.CURRENCY],
                ['5', CONST.CSV_IMPORT_COLUMNS.IGNORE],
            ]);
        });
    });
    describe('releasing the spreadsheet file', () => {
        const rows = [['Tag'], ['Travel']];
        let revokeObjectURLSpy: jest.SpyInstance;
        let mergeSpy: jest.SpyInstance;

        beforeEach(async () => {
            jest.spyOn(Onyx, 'set').mockResolvedValue();
            mergeSpy = jest.spyOn(Onyx, 'merge').mockResolvedValue();
            // Start each test with no file kept from an earlier one
            await closeImportPage();
            revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('keeps a multi-level tag file alive until another spreadsheet replaces it', async () => {
            // Given a stored multi-level tag spreadsheet, whose file importMultiLevelTags uploads later
            await setSpreadsheetData(rows, 'blob:http://localhost/first', 'text/csv', 'tags.csv', true);
            expect(revokeObjectURLSpy).not.toHaveBeenCalled();

            // When the user picks another file instead
            await setSpreadsheetData(rows, 'blob:http://localhost/second', 'text/csv', 'tags.csv', true);

            // Then only the replaced file is released, and the new one stays readable for the upload
            expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:http://localhost/first');
            expect(revokeObjectURLSpy).not.toHaveBeenCalledWith('blob:http://localhost/second');
        });

        it('releases a multi-level tag file and clears its URI when the import page closes', async () => {
            // Given a stored multi-level tag spreadsheet
            await setSpreadsheetData(rows, 'blob:http://localhost/tags', 'text/csv', 'tags.csv', true);

            // When the import page closes
            await closeImportPage();

            // Then nothing reads the file again, so its blob URL is released and the stored URI is cleared with the rest of the import
            expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:http://localhost/tags');
            expect(mergeSpy).toHaveBeenLastCalledWith(ONYXKEYS.IMPORTED_SPREADSHEET, expect.objectContaining({fileURI: null}));
        });

        it('leaves the files of other imports to the component that read them', async () => {
            // Given a categories spreadsheet, whose file ImportSpreadsheet releases right after parsing it
            await setSpreadsheetData(rows, 'blob:http://localhost/categories', 'text/csv', 'categories.csv', false);

            // When the import page closes
            await closeImportPage();

            // Then this action doesn't release it a second time
            expect(revokeObjectURLSpy).not.toHaveBeenCalled();
        });
    });
});
