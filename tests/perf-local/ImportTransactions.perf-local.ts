/** Measures Wallet tag validation before the import starts, without sending any transactions. */
import {hasTagExceedingMaxLength} from '@libs/actions/ImportTransactions';

import CONST from '@src/CONST';
import type ImportedSpreadsheet from '@src/types/onyx/ImportedSpreadsheet';

import {measureFunction} from 'reassure';

const ROW_COUNT = 5000;

test('Wallet CSV validation with an oversized tag on the last of 5,000 transactions', async () => {
    // Given a statement with timestamps and a final tag that requires scanning the whole column
    const tags = Array<string>(ROW_COUNT).fill('Travel');
    tags[ROW_COUNT - 1] = 'a'.repeat(CONST.API_TRANSACTION_TAG_MAX_LENGTH + 1);
    const spreadsheet: ImportedSpreadsheet = {
        data: [
            ['Date', ...Array<string>(ROW_COUNT).fill('2026-01-01 12:30:00')],
            ['Merchant', ...Array<string>(ROW_COUNT).fill('Cafe')],
            ['Amount', ...Array<string>(ROW_COUNT).fill('10.00')],
            ['Tag', ...tags],
        ],
        columns: [CONST.CSV_IMPORT_COLUMNS.DATE, CONST.CSV_IMPORT_COLUMNS.MERCHANT, CONST.CSV_IMPORT_COLUMNS.AMOUNT, CONST.CSV_IMPORT_COLUMNS.TAG],
        containsHeader: true,
        isImportingMultiLevelTags: false,
        isImportingIndependentMultiLevelTags: false,
        isGLAdjacent: false,
    };

    // When the user presses Import, measure only validation, excluding fixture creation
    let hasLongTag = false;
    const result = await measureFunction(
        () => {
            hasLongTag = hasTagExceedingMaxLength(spreadsheet);
        },
        {runs: 10, warmupRuns: 1, writeFile: false},
    );

    // Then the final row must still block the import
    expect(hasLongTag).toBe(true);
    process.stdout.write(`Wallet tag validation mean: ${result.meanDuration.toFixed(2)} ms\n`);
});
