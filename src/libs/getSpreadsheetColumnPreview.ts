/** Limits text sent to native layout for the two-line spreadsheet preview without changing the imported data. */
const MAX_PREVIEW_LENGTH = 1000;

function getSpreadsheetColumnPreview(column: readonly string[], containsHeader: boolean): string {
    let preview = '';

    for (let index = containsHeader ? 1 : 0; index < column.length; index++) {
        const value = String(column.at(index) ?? '');
        if (!value.trim()) {
            continue;
        }

        // Native text layout processes the whole string even when numberOfLines hides most of it.
        // Iterate by code point so truncation cannot split a surrogate pair.
        for (const character of `${preview ? ', ' : ''}${value}`) {
            if (preview.length + character.length > MAX_PREVIEW_LENGTH) {
                return `${preview}…`;
            }
            preview += character;
        }
    }

    return preview;
}

export default getSpreadsheetColumnPreview;
