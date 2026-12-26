import Modal from '@components/Modal';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';

import React, {useEffect, useState, useTransition} from 'react';

import type PopoverWithMeasuredContentProps from './types';

import PopoverWithMeasuredContentBase from './PopoverWithMeasuredContentBase';

/**
 * Logic for PopoverWithMeasuredContent is in PopoverWithMeasuredContentBase.
 * This component is a perf optimization, it returns BOTTOM_DOCKED early, for small screens avoiding Popover measurement logic calculations.
 * It renders PopoverWithMeasuredContentBase in a transition when it first mounts, so a popover that starts open doesn't block more urgent UI updates.
 */
function PopoverWithMeasuredContent({shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode, ...props}: PopoverWithMeasuredContentProps) {
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();

    const [, startTransition] = useTransition();
    const [isReadyToCalculatePosition, setIsReadyToCalculatePosition] = useState(false);

    useEffect(() => {
        // Only defer rendering for large screens, pre-calculation is not needed for small screens
        if (isSmallScreenWidth) {
            return;
        }
        startTransition(() => {
            setIsReadyToCalculatePosition(true);
        });
    }, [isSmallScreenWidth]);

    if (isSmallScreenWidth) {
        return (
            <Modal
                {...props}
                type={CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED}
                animationIn="slideInUp"
                animationOut="slideOutDown"
                shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode={shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode}
                // The anchor is the launcher fallback for triggers that blur themselves before opening.
                launcherRef={props.anchorRef}
            />
        );
    }

    if (!isReadyToCalculatePosition) {
        return null;
    }

    return <PopoverWithMeasuredContentBase {...props} />;
}

PopoverWithMeasuredContent.displayName = 'PopoverWithMeasuredContent';

export default PopoverWithMeasuredContent;
