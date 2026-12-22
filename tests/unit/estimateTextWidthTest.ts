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

    it('estimates Chinese and Japanese text no narrower than it renders', () => {
        // Given Japanese text measured in a browser at 15px, where each character renders at about 1.02em
        const renderedWidth = 105;

        // When its width is estimated
        const estimatedWidth = estimateTextWidth('スターバックス', FONT_SIZE, false);

        // Then the estimate is at least the rendered width, so a column sized from it doesn't truncate the text
        expect(estimatedWidth).toBeGreaterThanOrEqual(renderedWidth);
    });

    it('estimates emoji no narrower than they render, and ignores the characters that join or style them', () => {
        // Given an emoji measured in a browser at 15px, which renders wider than the font's letters
        const renderedWidth = 19;

        // When it is estimated alone and with the variation selector that asks for its emoji style
        const emojiWidth = estimateTextWidth('✅', FONT_SIZE, false);
        const emojiWithSelectorWidth = estimateTextWidth('✅\uFE0F', FONT_SIZE, false);

        // Then the estimate is at least the rendered width, and the selector adds nothing, since it takes no space
        expect(emojiWidth).toBeGreaterThanOrEqual(renderedWidth);
        expect(emojiWithSelectorWidth).toBe(emojiWidth);
    });

    it('estimates characters outside the tables wider than any glyph in them', () => {
        // Given the widest capital the tables cover, a Chinese character and a control character
        const widestCapitalWidth = estimateTextWidth('W', FONT_SIZE, false);

        // When each is estimated
        const chineseWidth = estimateTextWidth('漢', FONT_SIZE, false);
        const controlCharacterWidth = estimateTextWidth('\t', FONT_SIZE, false);

        // Then both take the fallback width, which errs wide instead of truncating them
        expect(chineseWidth).toBeGreaterThan(widestCapitalWidth);
        expect(controlCharacterWidth).toBe(chineseWidth);
    });
});
