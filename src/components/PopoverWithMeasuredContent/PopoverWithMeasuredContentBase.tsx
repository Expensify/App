import * as ActionSheetAwareScrollView from '@components/ActionSheetAwareScrollView';
import type {PopoverAnchorPosition} from '@components/Modal/types';
import Popover from '@components/Popover';

import usePrevious from '@hooks/usePrevious';
import useWindowDimensions from '@hooks/useWindowDimensions';

import ComposerFocusManager from '@libs/ComposerFocusManager';
import isWithinOnePixel from '@libs/isWithinOnePixel';
import PopoverWithMeasuredContentUtils from '@libs/PopoverWithMeasuredContentUtils';

import CONST from '@src/CONST';
import type {Dimensions} from '@src/types/utils/Layout';

import type {LayoutChangeEvent} from 'react-native';

import React, {useEffect, useState} from 'react';

import type PopoverWithMeasuredContentProps from './types';

import MeasuredContent from './MeasuredContent';

/**
 * This is a convenient wrapper around the regular Popover component that allows us to use a more sophisticated
 * positioning schema responsively (without having to provide a static width and height for the popover content).
 * This way, we can shift the position of popover so that the content is anchored where we want it relative to the
 * anchor position.
 */

function PopoverWithMeasuredContentBase({
    popoverDimensions = {
        width: CONST.POPOVER_DROPDOWN_WIDTH,
        height: CONST.POPOVER_DROPDOWN_MIN_HEIGHT,
    },
    anchorPosition,
    isVisible,
    anchorAlignment = {
        horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
        vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
    },
    children,
    withoutOverlay = false,
    fullscreen = true,
    shouldSetModalVisibility = true,
    statusBarTranslucent = true,
    navigationBarTranslucent = true,
    avoidKeyboard = false,
    hideModalContentWhileAnimating = false,
    anchorDimensions = {
        height: 0,
        width: 0,
    },
    shouldSwitchPositionIfOverflow = false,
    shouldHandleNavigationBack = false,
    shouldEnableNewFocusManagement,
    shouldMeasureAnchorPositionFromTop = false,
    windowMargin = 0,
    ...props
}: PopoverWithMeasuredContentProps) {
    const {currentActionSheetState} = ActionSheetAwareScrollView.useActionSheetAwareScrollViewState();
    const {transitionActionSheetState} = ActionSheetAwareScrollView.useActionSheetAwareScrollViewActions();
    const {windowWidth, windowHeight} = useWindowDimensions();
    const prevIsVisible = usePrevious(isVisible);
    const modalId = ComposerFocusManager.getId();

    const hasStaticDimensions = popoverDimensions.width > 0 && popoverDimensions.height > 0;
    const [measuredSize, setMeasuredSize] = useState<Dimensions>();
    const [wasVisible, setWasVisible] = useState(isVisible);
    if (isVisible !== wasVisible) {
        setWasVisible(isVisible);
        // Clearing the size on closing would move the popover during its closing animation.
        if (isVisible) {
            setMeasuredSize(undefined);
        }
    }

    const shouldMeasure = !hasStaticDimensions && !measuredSize;
    const {width: popoverWidth, height: popoverHeight} = hasStaticDimensions || !measuredSize ? popoverDimensions : measuredSize;

    useEffect(() => {
        if (prevIsVisible || !isVisible || !shouldEnableNewFocusManagement) {
            return;
        }
        ComposerFocusManager.saveFocusState(modalId);
    }, [isVisible, shouldEnableNewFocusManagement, prevIsVisible, modalId]);

    const storeSize = ({width, height}: Dimensions) => {
        if (hasStaticDimensions) {
            return;
        }
        // Empty content measures 0, so the popover keeps its current size.
        const newSize = {width: width || popoverWidth, height: height || popoverHeight};
        if (measuredSize && isWithinOnePixel(newSize.width, popoverWidth) && isWithinOnePixel(newSize.height, popoverHeight)) {
            return;
        }
        setMeasuredSize(newSize);
    };

    const updateMeasuredSize = ({nativeEvent}: LayoutChangeEvent) => {
        const {width, height} = nativeEvent.layout;
        storeSize({width, height});

        // A rounding difference is ignored, because an update would restart the `ActionSheetAwareScrollView` animation.
        const previousHeight = currentActionSheetState.get().current.payload?.popoverHeight ?? 0;
        if (height !== 0 && !isWithinOnePixel(height, previousHeight)) {
            transitionActionSheetState({
                type: ActionSheetAwareScrollView.Actions.MEASURE_POPOVER,
                payload: {
                    popoverHeight: height,
                },
            });
        }
    };

    let horizontalConstraint;
    switch (anchorAlignment.horizontal) {
        case CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT:
            horizontalConstraint = {
                left: anchorPosition.horizontal - popoverWidth,
            };
            break;
        case CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.CENTER:
            horizontalConstraint = {
                left: Math.floor(anchorPosition.horizontal - popoverWidth / 2),
            };
            break;
        case CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT:
        default:
            horizontalConstraint = {
                left: anchorPosition.horizontal,
            };
    }
    let verticalConstraint;
    switch (anchorAlignment.vertical) {
        case CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM:
            verticalConstraint = {
                top: anchorPosition.vertical - popoverHeight,
            };
            break;
        case CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.CENTER:
            verticalConstraint = {
                top: Math.floor(anchorPosition.vertical - popoverHeight / 2),
            };
            break;
        case CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP:
        default:
            verticalConstraint = {
                top: anchorPosition.vertical,
            };
    }
    const adjustedAnchorPosition = {
        ...horizontalConstraint,
        ...verticalConstraint,
    };

    const horizontalShift = PopoverWithMeasuredContentUtils.computeHorizontalShift(adjustedAnchorPosition.left, popoverWidth, windowWidth);
    const verticalShift = PopoverWithMeasuredContentUtils.computeVerticalShift(
        adjustedAnchorPosition.top,
        popoverHeight,
        windowHeight,
        anchorDimensions.height,
        shouldSwitchPositionIfOverflow,
    );
    const positionCalculations = {
        horizontalShift,
        verticalShift,
    };

    const result: PopoverAnchorPosition = {
        left: adjustedAnchorPosition.left + positionCalculations.horizontalShift,
    };
    if (shouldMeasureAnchorPositionFromTop) {
        result.top = adjustedAnchorPosition.top + positionCalculations.verticalShift;
    }
    if (anchorAlignment.vertical === CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP) {
        const top = adjustedAnchorPosition.top + positionCalculations.verticalShift;
        const maxTop = windowHeight - popoverHeight - positionCalculations.verticalShift;
        let clampedTop = Math.min(Math.max(positionCalculations.verticalShift, top), maxTop);
        if (windowMargin > 0) {
            clampedTop = Math.min(Math.max(clampedTop, windowMargin), Math.max(windowHeight - popoverHeight - windowMargin, windowMargin));
        }
        result.top = clampedTop;
    }
    if (anchorAlignment.vertical === CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM) {
        const bottom = windowHeight - (adjustedAnchorPosition.top + popoverHeight) - positionCalculations.verticalShift;
        // Keep the top edge inside the window when the popover is taller than the space above the anchor.
        const maxBottom = windowHeight - popoverHeight - windowMargin;
        result.bottom = windowMargin > 0 ? Math.min(Math.max(bottom, windowMargin), Math.max(maxBottom, windowMargin)) : Math.min(bottom, maxBottom);
    }
    // The content is measured in the window's corner, because near the right edge it would wrap.
    const shiftedAnchorPosition: PopoverAnchorPosition = shouldMeasure ? {left: 0, top: 0} : result;

    return (
        <Popover
            shouldHandleNavigationBack={shouldHandleNavigationBack}
            popoverDimensions={{height: popoverHeight, width: popoverWidth}}
            anchorAlignment={anchorAlignment}
            isVisible={isVisible}
            withoutOverlay={withoutOverlay}
            fullscreen={fullscreen}
            shouldSetModalVisibility={shouldSetModalVisibility}
            statusBarTranslucent={statusBarTranslucent}
            navigationBarTranslucent={navigationBarTranslucent}
            avoidKeyboard={avoidKeyboard}
            hideModalContentWhileAnimating={hideModalContentWhileAnimating}
            modalId={modalId}
            shouldEnableNewFocusManagement={shouldEnableNewFocusManagement}
            {...props}
            anchorPosition={shiftedAnchorPosition}
        >
            <MeasuredContent
                shouldMeasure={shouldMeasure}
                onMeasure={storeSize}
                onLayout={updateMeasuredSize}
            >
                {(isVisible || prevIsVisible) && children}
            </MeasuredContent>
        </Popover>
    );
}

PopoverWithMeasuredContentBase.displayName = 'PopoverWithMeasuredContentBase';

export default PopoverWithMeasuredContentBase;
