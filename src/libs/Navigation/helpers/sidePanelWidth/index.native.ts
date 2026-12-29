import type LiveSizeVariable from '@src/types/utils/LiveSizeVariable';

import type {GetSidePanelInsetStyleValue, SubscribeToLiveSidePanelWidth, WriteSidePanelDockProgress} from './types';

/** The side panel is only drawn on web, so nothing drags its width or insets the page. */
const sidePanelWidthVariable: LiveSizeVariable = {
    write: () => {},
    clear: () => {},
    read: () => undefined,
    getReference: (width) => `${width}px`,
    getStyleValue: (width) => width,
};

const getSidePanelWidthStyleValue = sidePanelWidthVariable.getStyleValue;

const writeSidePanelDockProgress: WriteSidePanelDockProgress = () => {};

const subscribeToLiveSidePanelWidth: SubscribeToLiveSidePanelWidth = () => {
    return () => {};
};

const getSidePanelInsetStyleValue: GetSidePanelInsetStyleValue = () => {
    return 0;
};

export {getSidePanelInsetStyleValue, getSidePanelWidthStyleValue, sidePanelWidthVariable, subscribeToLiveSidePanelWidth, writeSidePanelDockProgress};
