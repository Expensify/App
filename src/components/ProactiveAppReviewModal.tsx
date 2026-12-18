import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import Button from './Button';
import ImageSVG from './ImageSVG';
import Modal from './Modal';
import Text from './Text';

type ProactiveAppReviewModalProps = {
    isVisible: boolean;

    /** Callback for when user selects "Yeah!" */
    onPositive: () => void;

    /** Callback for when user selects "Not really." */
    onNegative: () => void;

    /** Callback for closing/skipping modal */
    onSkip: () => void;
};

// Keep the illustration request inside the modal content so a closed prompt does not load the entire illustration bundle.
function AppReviewIllustration() {
    const illustrations = useMemoizedLazyIllustrations(['ToddWithPhones']);
    return (
        <ImageSVG
            src={illustrations.ToddWithPhones}
            contentFit="contain"
            width={200}
            height={200}
        />
    );
}

function ProactiveAppReviewModal({isVisible, onPositive, onNegative, onSkip}: ProactiveAppReviewModalProps) {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: shouldUseNarrowLayout,
        addOfflineIndicatorBottomSafeAreaPadding: false,
        style: styles.m5,
    });

    return (
        <Modal
            onClose={onSkip}
            isVisible={isVisible}
            shouldTreatModalAsCovering
            type={shouldUseNarrowLayout ? CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED : CONST.MODAL.MODAL_TYPE.CONFIRM}
            innerContainerStyle={styles.pv0}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <View style={bottomSafeAreaPaddingStyle}>
                {/* Todd with phones illustration */}
                <View style={[styles.alignItemsCenter, styles.mb3]}>
                    <AppReviewIllustration />
                </View>

                {/* Title and prompt */}
                <View>
                    <Text style={[styles.textHeadlineH1, styles.textAlignCenter, styles.mb3]}>{translate('proactiveAppReview.title')}</Text>
                    <Text style={[styles.textAlignCenter, styles.textSupporting]}>{translate('proactiveAppReview.description')}</Text>
                </View>

                {/* Buttons */}
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.PROACTIVE_APP_REVIEW_MODAL.POSITIVE}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    style={[styles.mt5]}
                    onPress={onPositive}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{translate('proactiveAppReview.positiveButton')}</Button.Text>
                </Button>
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.PROACTIVE_APP_REVIEW_MODAL.NEGATIVE}
                    size={CONST.BUTTON_SIZE.LARGE}
                    style={[styles.mt3, styles.noSelect]}
                    onPress={onNegative}
                >
                    <Button.Text>{translate('proactiveAppReview.negativeButton')}</Button.Text>
                </Button>
            </View>
        </Modal>
    );
}

export default ProactiveAppReviewModal;
