import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShouldShowBottomDockedModalAsCard from '@hooks/useShouldShowBottomDockedModalAsCard';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import Log from '@libs/Log';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {ViewStyle} from 'react-native';

import React, {useEffect, useRef, useState} from 'react';

import FeatureTraining from './FeatureTraining';
import Modal from './Modal';

const MODAL_PADDING = variables.spacing2;

type FeatureTrainingModalProps = {
    /** Called when the user confirms the tutorial */
    onConfirm?: (willShowAgain: boolean) => void;

    /** Called when the modal closes */
    onClose?: () => void;

    /** Whether the modal should close after confirm */
    shouldCloseOnConfirm?: boolean;

    /** Whether the modal content should render inside a ScrollView */
    shouldUseScrollView?: boolean;

    /** Modal content width */
    width?: number;

    /** Fraction of the window height that a portrait sheet can cover. */
    portraitMaxHeightRatio?: number;

    modalInnerContainerStyle?: ViewStyle;

    /** Whether the modal should close when the user navigates back */
    shouldHandleNavigationBack?: boolean;

    /** Composed feature training content */
    children?: ReactNode;
};

function FeatureTrainingModal({
    modalInnerContainerStyle,
    onConfirm,
    onClose,
    shouldCloseOnConfirm = true,
    shouldUseScrollView: shouldUseScrollViewProp = false,
    width,
    portraitMaxHeightRatio,
    shouldHandleNavigationBack,
    children,
}: FeatureTrainingModalProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    // The modal sizes itself by isSmallScreenWidth (see BaseModal), so the same value decides here, not shouldUseNarrowLayout.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const {windowHeight} = useWindowDimensions();
    const shouldShowBottomDockedModalAsCard = useShouldShowBottomDockedModalAsCard();
    // A tablet or an unfolded foldable phone is wide, but its native layout is narrow, and there a centered modal fills the
    // window. So the training is a bottom docked modal in every narrow layout: a sheet across the window held upright, and a
    // card in its middle held sideways.
    const shouldUseCenteredModal = !isSmallScreenWidth;
    // The centered modal and the card wrap the content's fixed width. The sheet keeps the window's width and its own padding.
    const hasFixedWidth = shouldUseCenteredModal || shouldShowBottomDockedModalAsCard;
    const shouldUseScrollView = shouldUseScrollViewProp || isInLandscapeMode;
    // Leave part of the backdrop tappable when the sheet content overflows.
    const portraitMaxHeight = !hasFixedWidth && !isInLandscapeMode && portraitMaxHeightRatio !== undefined ? windowHeight * portraitMaxHeightRatio : undefined;
    const [isModalVisible, setIsModalVisible] = useState(false);
    const pendingCloseRef = useRef(false);

    useEffect(() => {
        const handle = TransitionTracker.runAfterTransitions({
            callback: () => {
                setIsModalVisible(true);
            },
        });
        return () => handle.cancel();
    }, []);

    const pendingCloseModalAction = () => {
        Log.hmmm(`[FeatureTrainingModal] Modal hidden - hasOnClose: ${!!onClose}`);
        if (onClose) {
            Log.hmmm('[FeatureTrainingModal] Calling onClose callback');
            onClose();
        } else {
            Log.hmmm('[FeatureTrainingModal] No onClose callback provided');
        }
    };

    const closeModal = () => {
        Log.hmmm(`[FeatureTrainingModal] closeModal called - hasOnClose: ${!!onClose}`);
        Log.hmmm('[FeatureTrainingModal] Setting modal invisible');
        pendingCloseRef.current = true;
        setIsModalVisible(false);
    };

    const handleModalHide = () => {
        if (!pendingCloseRef.current) {
            return;
        }

        pendingCloseRef.current = false;
        pendingCloseModalAction();
    };

    return (
        <Modal
            isVisible={isModalVisible}
            shouldTreatModalAsCovering
            type={shouldUseCenteredModal ? CONST.MODAL.MODAL_TYPE.CENTERED_UNSWIPEABLE : CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED}
            onClose={closeModal}
            shouldHandleNavigationBack={shouldHandleNavigationBack}
            innerContainerStyle={{
                boxShadow: 'none',
                ...(shouldUseScrollView ? styles.pb0 : styles.pb5),
                paddingTop: hasFixedWidth ? undefined : MODAL_PADDING,
                ...(hasFixedWidth
                    ? {
                          flex: undefined,
                          width: 'auto',
                      }
                    : {}),
                ...modalInnerContainerStyle,
                ...(portraitMaxHeight !== undefined && StyleUtils.getMaximumHeight(portraitMaxHeight)),
            }}
            onModalHide={handleModalHide}
            shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode={!shouldUseScrollView}
            // The bottom safe area padding is applied to the content by `useScrollableWrapper` instead.
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <FeatureTraining
                shouldUseScrollView={shouldUseScrollViewProp}
                onConfirm={(willShowAgain) => {
                    onConfirm?.(willShowAgain);
                    if (!shouldCloseOnConfirm) {
                        return;
                    }
                    closeModal();
                }}
                onClose={closeModal}
                width={width}
                enableEdgeToEdgeBottomSafeAreaPadding={!shouldUseCenteredModal}
            >
                {children}
            </FeatureTraining>
        </Modal>
    );
}

export default FeatureTrainingModal;
export type {FeatureTrainingModalProps};
