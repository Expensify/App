import type GetRollingDigitClip from './types';

/** Share of the line faded at its top and bottom, which a resting digit's glyph doesn't reach */
const FADE_SHARE = 0.2;

/**
 * Fades digits out at the top and bottom of their line instead of cutting them off there. Only the top and bottom are
 * clipped, so a digit wider than its easing width isn't cut at the sides.
 */
const getRollingDigitClip: GetRollingDigitClip = (lineHeight) => ({
    height: lineHeight,
    overflowX: 'visible',
    overflowY: 'clip',
    maskImage: `linear-gradient(to bottom, transparent 0, #000 ${FADE_SHARE * 100}%, #000 ${(1 - FADE_SHARE) * 100}%, transparent 100%)`,
});

export default getRollingDigitClip;
