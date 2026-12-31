/** Protects mixed-script labels and their measured run positions from missing-glyph regressions. */
import getVictoryChartTextRuns from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/getVictoryChartTextRuns';

import type {SkFont, SkTypeface} from 'react-native-skia';

import createMock from '../../../utils/createMock';

const mockPrimary = createMock<SkTypeface>({getGlyphIDs: (text) => [...text].map((character) => (character.charCodeAt(0) < 128 ? 1 : 0))});
const mockFallback = createMock<SkTypeface>({getGlyphIDs: (text) => [...text].map((character) => ('年月日時点截至上午下'.includes(character) ? 2 : 0))});
const mockCreateFont = jest.fn((typeface: SkTypeface, size: number) =>
    createMock<SkFont>({
        getGlyphIDs: (text) => typeface.getGlyphIDs(text),
        getGlyphWidths: (glyphs) => glyphs.map((glyph) => (glyph === 2 ? size : size / 2)),
    }),
);

jest.mock('@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/utils/createVictoryChartFont', () => ({
    __esModule: true,
    default: (typeface: SkTypeface, size: number) => mockCreateFont(typeface, size),
}));

describe('getVictoryChartTextRuns', () => {
    beforeEach(() => jest.clearAllMocks());

    it.each(['2026年6月5日 11:47 時点', '截至 2026年6月5日 上午 11:47', '截至 2026年6月5日 下午 11:47'])('draws every glyph and measures mixed-script text: %s', (text) => {
        // Given a brand face without CJK glyphs and a registered CJK fallback
        const size = 10.5;

        // When a localized timestamp is split into drawable runs at a fractional chart scale
        const runs = getVictoryChartTextRuns(text, mockPrimary, size, [null, mockFallback]);

        // Then no glyph is missing, Latin text retains its font, and offsets use the actual run widths
        expect(runs.map((run) => run.text).join('')).toBe(text);
        let expectedOffset = 0;
        for (const run of runs) {
            expect(run.font?.getGlyphIDs(run.text).every((glyph) => glyph !== 0)).toBe(true);
            expect(run.offset).toBe(expectedOffset);
            const isCJK = [...run.text].some((character) => character.charCodeAt(0) >= 128);
            expect(run.width).toBe([...run.text].length * (isCJK ? size : size / 2));
            expectedOffset += run.width;
        }
        expect(mockCreateFont.mock.calls.every(([, fontSize]) => fontSize === size)).toBe(true);
        expect(mockCreateFont.mock.calls.some(([typeface]) => typeface === mockPrimary)).toBe(true);
        expect(mockCreateFont.mock.calls.some(([typeface]) => typeface === mockFallback)).toBe(true);
    });

    it('keeps supported labels in one run without consulting fallback fonts', () => {
        // Given a brand-font English label and an unused fallback
        const getGlyphIDs = jest.fn();
        const fallback = createMock<SkTypeface>({getGlyphIDs});
        const text = 'As of: Jun 5, 2026, 11:47 AM';

        // When every character is already supported
        const runs = getVictoryChartTextRuns(text, mockPrimary, 12, [fallback]);

        // Then existing rendering and measurement stay on the original single-font path
        expect(runs).toHaveLength(1);
        expect(runs.at(0)).toMatchObject({text, offset: 0, width: text.length * 6});
        expect(mockCreateFont).toHaveBeenCalledWith(mockPrimary, 12);
        expect(getGlyphIDs).not.toHaveBeenCalled();
    });

    it('keeps ASCII controls in the primary run without consulting fallback fonts', () => {
        // Given a primary face without control glyphs and a fallback that would claim them
        const primary = createMock<SkTypeface>({getGlyphIDs: (text) => [...text].map((character) => (character.charCodeAt(0) < 0x20 ? 0 : 1))});
        const getGlyphIDs = jest.fn(() => [2]);
        const fallback = createMock<SkTypeface>({getGlyphIDs});
        const text = 'A\tB';

        // When a control character appears between supported characters
        const runs = getVictoryChartTextRuns(text, primary, 12, [fallback]);

        // Then the control does not split the label or select a supplemental face
        expect(runs).toHaveLength(1);
        expect(runs.at(0)?.text).toBe(text);
        expect(mockCreateFont).toHaveBeenCalledTimes(1);
        expect(mockCreateFont).toHaveBeenCalledWith(primary, 12);
        expect(getGlyphIDs).not.toHaveBeenCalled();
    });

    it('keeps rendering available when supplemental fonts have not loaded', () => {
        // Given unavailable supplemental faces
        // When the original face is the only available font
        const runs = getVictoryChartTextRuns('時点', mockPrimary, 12, [null]);

        // Then rendering degrades to the original face instead of throwing
        expect(runs).toHaveLength(1);
        expect(runs.at(0)?.text).toBe('時点');
        expect(mockCreateFont).toHaveBeenCalledWith(mockPrimary, 12);
    });
});
