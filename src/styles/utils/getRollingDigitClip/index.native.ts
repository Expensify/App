import type GetRollingDigitClip from './types';

/** Native has no CSS masks, so the digit is clipped to its line. */
const getRollingDigitClip: GetRollingDigitClip = (lineHeight) => ({height: lineHeight, overflow: 'hidden'});

export default getRollingDigitClip;
