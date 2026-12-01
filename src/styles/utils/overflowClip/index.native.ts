import type OverflowClipStyles from './types';

/** Native has no `clip` and no sticky, so `hidden` is fine. */
const overflowClip: OverflowClipStyles = {
    overflow: 'hidden',
};

export default overflowClip;
