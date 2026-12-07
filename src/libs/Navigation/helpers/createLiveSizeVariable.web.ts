/** A pane size that a drag paints straight onto the DOM, ahead of React, as a CSS variable that styles fall back from. Web only. */
import {toDimensionValue} from '@libs/WebOnlyStyleUtils';

import type LiveSizeVariable from '@src/types/utils/LiveSizeVariable';

function createLiveSizeVariable(name: `--${string}`): LiveSizeVariable {
    const getReference = (size: number) => `var(${name}, ${size}px)`;

    return {
        write: (size) => document.documentElement.style.setProperty(name, `${size}px`),
        clear: () => document.documentElement.style.removeProperty(name),
        getReference,
        getStyleValue: (size, offset = 0) => toDimensionValue(offset === 0 ? getReference(size) : `calc(${getReference(size)} + ${offset}px)`),
    };
}

export default createLiveSizeVariable;
export type {LiveSizeVariable};
