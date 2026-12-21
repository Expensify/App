import type {DimensionValue} from 'react-native';

import type SplitNavigatorSidebarWidthStyleParams from './types';

/** Native has no drag handle and no docked side panel, so the LHN always renders at its committed width. */
function getSplitNavigatorSidebarWidthStyleValue({width}: SplitNavigatorSidebarWidthStyleParams): DimensionValue {
    return width;
}

function getSplitNavigatorSidebarOffsetStyleValue({width}: SplitNavigatorSidebarWidthStyleParams): DimensionValue {
    return -width;
}

export {getSplitNavigatorSidebarOffsetStyleValue, getSplitNavigatorSidebarWidthStyleValue};
