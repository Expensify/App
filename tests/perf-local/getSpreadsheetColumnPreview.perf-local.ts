import getSpreadsheetColumnPreview from '@libs/getSpreadsheetColumnPreview';

import {measureFunction} from 'reassure';

describe('spreadsheet column preview', () => {
    test('builds a preview from 5,000 category rows', async () => {
        // Given the same column size and cell contents used in the Android benchmark.
        const column = ['Category', ...Array.from({length: 5000}, (_, index) => `Operations / Department ${String(index).padStart(5, '0')} / Travel and accommodation`)];

        // When building the preview, measure only text construction, not CSV parsing or native layout.
        await measureFunction(() => getSpreadsheetColumnPreview(column, true));

        // Then the imported column is intact and the display value remains bounded.
        expect(column).toHaveLength(5001);
        expect(getSpreadsheetColumnPreview(column, true).length).toBeLessThanOrEqual(1001);
    });
});
