/**
 * The split navigator LHN widths a drag paints straight onto the DOM, ahead of React, as CSS variables that styles fall back from.
 * The sidebar card and the central pane offset both read the same variable, so the two move together mid-drag without rendering.
 */
import createLiveSizeVariable from '@libs/Navigation/helpers/createLiveSizeVariable';
import type {LiveSizeVariable} from '@libs/Navigation/helpers/createLiveSizeVariable';
import {getSidePanelInsetReference} from '@libs/Navigation/helpers/sidePanelWidth';

import variables from '@styles/variables';

import SCREENS from '@src/SCREENS';

import type {DimensionValue} from 'react-native';

import type SplitNavigatorSidebarWidthStyleParams from './types';

// One variable per saved width, because each falls back to its own committed width. The Inbox has its own so a drag there never moves the menus' LHN.
const inboxSidebarWidthVariable = createLiveSizeVariable('--inbox-lhn-width');
const sidebarWidthVariable = createLiveSizeVariable('--lhn-width');

function getSplitNavigatorSidebarWidthVariable(sidebarScreenName?: string): LiveSizeVariable {
    return sidebarScreenName === SCREENS.INBOX ? inboxSidebarWidthVariable : sidebarWidthVariable;
}

/**
 * The live width mid-drag and the preferred width otherwise, held to the same bounds as `getSplitNavigatorSidebarWidthBounds` but by CSS.
 * The side panel's inset eases while the panel docks and follows a drag of its edge, so the LHN gives way with it instead of snapping once React renders.
 */
function getWidthReference({sidebarScreenName, preferredWidth, minWidth, defaultWidth, maxWidth, navigationBarWidth, sidePanelWidth}: SplitNavigatorSidebarWidthStyleParams): string {
    const liveWidth = getSplitNavigatorSidebarWidthVariable(sidebarScreenName).getReference(preferredWidth);
    const widthBesideCentralPane = `calc(100vw - ${navigationBarWidth + variables.centralPaneMinWidth}px - ${getSidePanelInsetReference(sidePanelWidth)})`;

    // `100vw` follows the window without a render, while the JS bounds read `windowWidth`. The two only differ while the window size is locked, e.g. in fullscreen video.
    return `max(${minWidth}px, min(${liveWidth}, max(${defaultWidth}px, min(${maxWidth}px, ${widthBesideCentralPane}))))`;
}

function getSplitNavigatorSidebarWidthStyleValue(params: SplitNavigatorSidebarWidthStyleParams): DimensionValue {
    return getWidthReference(params);
}

/** The sidebar card is pulled left by its own width, out of the box the central pane offset leaves for it. */
function getSplitNavigatorSidebarOffsetStyleValue(params: SplitNavigatorSidebarWidthStyleParams): DimensionValue {
    return `calc(-1 * ${getWidthReference(params)})`;
}

export {getSplitNavigatorSidebarOffsetStyleValue, getSplitNavigatorSidebarWidthStyleValue, getSplitNavigatorSidebarWidthVariable};
