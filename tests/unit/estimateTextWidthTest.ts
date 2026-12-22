import estimateTextWidth from '@components/HTMLEngineProvider/HTMLRenderers/estimateTextWidth';

// Widths of these strings at 15px, measured in a browser with the bundled Expensify Neue font.
const FONT_SIZE = 15;
const MEASURED_REGULAR_WIDTHS: Array<[string, number]> = [
    ['WOODWARD', 91.44],
    ['MOUNTAIN', 77.4],
    ['2026-11-19', 67.515],
    ['$756.79', 52.41],
];
const MEASURED_BOLD_WIDTHS: Array<[string, number]> = [
    ['WOODWARD', 92.1],
    ['$12,345.67', 71.745],
];

// The font's kerning can widen a string by a few thousandths of a px beyond the sum of its glyphs. Table columns round
// up to whole px, which absorbs that.
const KERNING_TOLERANCE = 0.01;

describe('estimateTextWidth', () => {
    it('estimates text in the regular face at the width it renders', () => {
        // Given strings whose rendered widths were measured in the browser
        for (const [measuredText, renderedWidth] of MEASURED_REGULAR_WIDTHS) {
            // When their widths are estimated for the regular face
            const estimatedWidth = estimateTextWidth(measuredText, FONT_SIZE, false);

            // Then each estimate is no narrower than the rendered width beyond kerning, so a column sized from it
            // doesn't truncate, and within a px of it, so it doesn't waste room either
            expect(estimatedWidth).toBeGreaterThan(renderedWidth - KERNING_TOLERANCE);
            expect(estimatedWidth - renderedWidth).toBeLessThan(1);
        }
    });

    it('estimates text in the bold face at the width it renders', () => {
        // Given strings whose bold widths were measured in the browser
        for (const [measuredText, renderedWidth] of MEASURED_BOLD_WIDTHS) {
            // When their widths are estimated for the bold face
            const estimatedWidth = estimateTextWidth(measuredText, FONT_SIZE, true);

            // Then each estimate is no narrower than the rendered bold width beyond kerning, and within a px of it
            expect(estimatedWidth).toBeGreaterThan(renderedWidth - KERNING_TOLERANCE);
            expect(estimatedWidth - renderedWidth).toBeLessThan(1);
        }
    });

    it('treats characters outside the table as the widest glyph', () => {
        // Given a character the width table doesn't cover, a control character and the widest covered capital
        const widestCapitalWidth = estimateTextWidth('W', FONT_SIZE, false);

        // When each is estimated
        const uncoveredWidth = estimateTextWidth('漢', FONT_SIZE, false);
        const controlCharacterWidth = estimateTextWidth('\t', FONT_SIZE, false);

        // Then both take the widest glyph's width, so the estimate errs wide instead of truncating them
        expect(uncoveredWidth).toBeGreaterThanOrEqual(widestCapitalWidth);
        expect(controlCharacterWidth).toBe(uncoveredWidth);
    });
});
