import getSpreadsheetColumnPreview from '@libs/getSpreadsheetColumnPreview';

describe('getSpreadsheetColumnPreview', () => {
    it.each([true, false])('preserves header selection and nonempty values when containsHeader is %s', (containsHeader) => {
        // Given blank cells must be skipped without trimming the contents of populated cells.
        const column = Object.freeze(['Category', '', '  ', ' Travel ', 'Meals']);

        // When the preview is built with the selected header setting.
        const preview = getSpreadsheetColumnPreview(column, containsHeader);

        // Then small previews match the original formatting and the input remains intact.
        expect(preview).toBe(containsHeader ? ' Travel , Meals' : 'Category,  Travel , Meals');
        expect(column).toEqual(['Category', '', '  ', ' Travel ', 'Meals']);
    });

    it('bounds a large preview and stops reading rows once it is full', () => {
        // Given a long first cell fills the preview before later imported rows are needed.
        const column = ['Category', 'A'.repeat(2000), 'Must remain available for import'];
        const readLaterRow = jest.fn(() => 'Must remain available for import');
        Object.defineProperty(column, 2, {get: readLaterRow});

        // When generating the display-only preview.
        const preview = getSpreadsheetColumnPreview(column, true);

        // Then native layout receives bounded text without scanning or deleting subsequent rows.
        expect(preview).toBe(`${'A'.repeat(1000)}…`);
        expect(readLaterRow).not.toHaveBeenCalled();
        expect(column).toHaveLength(3);
        expect(column[1]).toHaveLength(2000);
    });

    it('keeps an emoji intact at the truncation boundary', () => {
        // Given a surrogate pair straddles the text limit.
        const column = [`${'A'.repeat(999)}😀B`];

        // When the preview is truncated.
        const preview = getSpreadsheetColumnPreview(column, false);

        // Then it ends with an ellipsis rather than half an emoji.
        expect(preview).toBe(`${'A'.repeat(999)}…`);
    });

    it.each([{column: []}, {column: ['Category']}, {column: ['Category', '', '  ']}])('returns an empty preview for a column without data: $column', ({column}) => {
        // Given a header-only or empty column has no populated data cells.
        // When its header is excluded from the preview.
        const preview = getSpreadsheetColumnPreview(column, true);

        // Then no separator or placeholder is invented.
        expect(preview).toBe('');
    });
});
