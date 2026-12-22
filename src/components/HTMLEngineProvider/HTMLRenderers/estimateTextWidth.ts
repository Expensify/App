/**
 * Estimates how wide text renders in Expensify Neue, the font the app bundles on every platform. Native can't measure
 * text synchronously, so HTML tables size their columns from this there instead of from a measurement.
 */

/** Character code of the first glyph in the width tables (the space), which cover printable ASCII. */
const FIRST_GLYPH_CODE = 32;

/**
 * Advance widths of Expensify Neue's printable ASCII glyphs, in ems, indexed by character code minus
 * `FIRST_GLYPH_CODE`. Read from the font itself and rounded up, so a sum comes out at most a hundredth of a px narrower
 * than the rendered text (the font's kerning can add that much), which rounding a column up to whole px absorbs.
 */
const REGULAR_GLYPH_WIDTHS = [
    0.274, 0.288, 0.355, 0.565, 0.618, 0.882, 0.683, 0.195, 0.312, 0.312, 0.377, 0.494, 0.218, 0.372, 0.204, 0.495, 0.602, 0.343, 0.51, 0.549, 0.553, 0.557, 0.575, 0.491, 0.591, 0.575,
    0.204, 0.218, 0.494, 0.494, 0.494, 0.502, 0.883, 0.637, 0.654, 0.724, 0.721, 0.611, 0.554, 0.749, 0.716, 0.261, 0.569, 0.637, 0.531, 0.859, 0.719, 0.762, 0.625, 0.762, 0.655, 0.629,
    0.567, 0.686, 0.608, 0.952, 0.617, 0.603, 0.589, 0.316, 0.495, 0.316, 0.502, 0.449, 0.4, 0.528, 0.576, 0.516, 0.576, 0.526, 0.305, 0.539, 0.554, 0.243, 0.243, 0.499, 0.259, 0.851, 0.554,
    0.545, 0.576, 0.576, 0.343, 0.483, 0.318, 0.549, 0.466, 0.721, 0.467, 0.469, 0.46, 0.32, 0.241, 0.309, 0.494,
];

/** The same widths in the bold face, which `<strong>` and `<b>` render in. */
const BOLD_GLYPH_WIDTHS = [
    0.251, 0.298, 0.41, 0.587, 0.607, 0.896, 0.688, 0.223, 0.345, 0.345, 0.399, 0.506, 0.235, 0.378, 0.23, 0.477, 0.624, 0.365, 0.537, 0.575, 0.578, 0.574, 0.6, 0.509, 0.605, 0.6, 0.242,
    0.248, 0.506, 0.506, 0.506, 0.513, 0.893, 0.653, 0.668, 0.742, 0.725, 0.625, 0.583, 0.753, 0.725, 0.286, 0.584, 0.669, 0.546, 0.866, 0.72, 0.768, 0.64, 0.768, 0.669, 0.64, 0.579, 0.7,
    0.619, 0.949, 0.647, 0.622, 0.61, 0.333, 0.477, 0.333, 0.51, 0.438, 0.4, 0.537, 0.582, 0.532, 0.582, 0.544, 0.317, 0.541, 0.565, 0.257, 0.257, 0.527, 0.273, 0.857, 0.565, 0.555, 0.582,
    0.582, 0.363, 0.501, 0.341, 0.56, 0.475, 0.732, 0.486, 0.477, 0.469, 0.346, 0.259, 0.336, 0.506,
];

/**
 * Width of an emoji. They render wider than the font's letters (about 1.27em in a browser), so this is rounded up
 * from that.
 */
const EMOJI_WIDTH = 1.3;

/**
 * Width of any other character outside the tables, like Chinese or Japanese text, which renders at about 1.02em. Rounded
 * up from that, and above the widest glyph in the tables, so the estimate errs wide instead of short.
 */
const WIDE_GLYPH_WIDTH = 1.05;

/**
 * Characters that join or style the character before them and take no width of their own: the zero-width space,
 * non-joiner and joiner, and the text and emoji variation selectors.
 */
const ZERO_WIDTH_CHARACTERS = new Set(['\u200B', '\u200C', '\u200D', '\uFE0E', '\uFE0F']);

/** Matches emoji. */
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

/** Width of a character outside the tables, in ems. */
function getFallbackWidth(character: string): number {
    if (ZERO_WIDTH_CHARACTERS.has(character)) {
        return 0;
    }
    return EMOJI_PATTERN.test(character) ? EMOJI_WIDTH : WIDE_GLYPH_WIDTH;
}

/** Estimates the width of `text` in px at `fontSize`, in the bold face when `isBold`. */
function estimateTextWidth(text: string, fontSize: number, isBold: boolean): number {
    const glyphWidths = isBold ? BOLD_GLYPH_WIDTHS : REGULAR_GLYPH_WIDTHS;
    let widthInEms = 0;

    for (const character of text) {
        const glyphIndex = (character.codePointAt(0) ?? 0) - FIRST_GLYPH_CODE;
        // A negative index would count back from the end of the table, so control characters take the fallback too
        widthInEms += (glyphIndex >= 0 ? glyphWidths.at(glyphIndex) : undefined) ?? getFallbackWidth(character);
    }

    return widthInEms * fontSize;
}

export default estimateTextWidth;
