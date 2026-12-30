import calculateReceiptPaneRHPWidth from '@libs/Navigation/helpers/calculateReceiptPaneRHPWidth';

import variables from '@styles/variables';

import type CalculateWideRHPWidth from './types';

/** The frame, its card and the super wide fallback all size from this, or the frame outgrows its card and both borders show. */
const calculateWideRHPWidth: CalculateWideRHPWidth = (windowWidth) => {
    return calculateReceiptPaneRHPWidth(windowWidth) + variables.wideRHPRightPaneWidth;
};

export default calculateWideRHPWidth;
