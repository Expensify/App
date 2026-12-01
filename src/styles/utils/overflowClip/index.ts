import {toViewStyle} from '@libs/WebOnlyStyleUtils';

import type OverflowClipStyles from './types';

/** Clips like `hidden` without making a scroller that sticky children would stick to. */
const overflowClip: OverflowClipStyles = toViewStyle({overflow: 'clip'});

export default overflowClip;
