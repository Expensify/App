import type LiveSizeVariable from '@src/types/utils/LiveSizeVariable';

import type {DimensionValue} from 'react-native';

/** The side panel is full-screen on native and never docks, so nothing drags its width or insets the page. */
const sidePanelWidthVariable: LiveSizeVariable = {
    write: () => {},
    clear: () => {},
    read: () => undefined,
    getReference: (width) => `${width}px`,
    getStyleValue: (width) => width,
};

const getSidePanelWidthStyleValue = sidePanelWidthVariable.getStyleValue;

function writeSidePanelDockProgress() {}

function subscribeToLiveSidePanelWidth(): () => void {
    return () => {};
}

function getSidePanelInsetReference(): string {
    return '0px';
}

function getSidePanelInsetStyleValue(): DimensionValue {
    return 0;
}

export {getSidePanelInsetReference, getSidePanelInsetStyleValue, getSidePanelWidthStyleValue, sidePanelWidthVariable, subscribeToLiveSidePanelWidth, writeSidePanelDockProgress};
