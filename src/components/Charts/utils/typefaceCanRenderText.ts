/** Checks printable glyph coverage without treating ASCII control characters as missing glyphs. */
import type {SkTypeface} from 'react-native-skia';

// Skip ASCII control characters (e.g. the `\n` line separators callers split on) that have no glyph.
const FIRST_PRINTABLE_CODE_POINT = 0x20;

function typefaceCanRenderText(typeface: SkTypeface, text: string): boolean {
    for (const char of text) {
        const codePoint = char.codePointAt(0);

        if (codePoint === undefined || codePoint < FIRST_PRINTABLE_CODE_POINT) {
            continue;
        }

        if (typeface.getGlyphIDs(char).every((glyphID) => glyphID === 0)) {
            return false;
        }
    }

    return true;
}

export default typefaceCanRenderText;
