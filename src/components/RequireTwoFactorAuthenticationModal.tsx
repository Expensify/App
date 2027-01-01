import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import Button from './Button';
import HeaderTitle from './HeaderTitle';
import ImageSVG from './ImageSVG';
import Lottie from './Lottie';
import LottieAnimations from './LottieAnimations';
import Modal from './Modal';
import Text from './Text';

type RequireTwoFactorAuthenticationModalProps = {
    /** A callback to call when the form has been submitted */
    onSubmit: () => void;

    /** A callback to call when the form has been closed */
    onCancel?: () => void;

    /** Modal visibility */
    isVisible: boolean;

    description: string;

    /**
     * Whether the modal should enable the new focus manager.
     * We are attempting to migrate to a new refocus manager, adding this property for gradual migration.
     * */
    shouldEnableNewFocusManagement?: boolean;
};

function RequireTwoFactorAuthenticationModal({onCancel = () => {}, description, isVisible, onSubmit, shouldEnableNewFocusManagement}: RequireTwoFactorAuthenticationModalProps) {
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to use the correct modal type
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const StyleUtils = useStyleUtils();
    const isReduceMotionEnabled = Accessibility.useReducedMotion();
    const illustrations = useMemoizedLazyIllustrations(['Safe']);

    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({addBottomSafeAreaPadding: isSmallScreenWidth, addOfflineIndicatorBottomSafeAreaPadding: false});
    return (
        <Modal
            onClose={onCancel}
            isVisible={isVisible}
            shouldTreatModalAsCovering
            type={isSmallScreenWidth ? CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED : CONST.MODAL.MODAL_TYPE.CONFIRM}
            innerContainerStyle={{...styles.pb5, ...styles.pt0, ...styles.boxShadowNone}}
            shouldEnableNewFocusManagement={shouldEnableNewFocusManagement}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <View style={bottomSafeAreaPaddingStyle}>
                <View style={[styles.cardSectionIllustration, styles.alignItemsCenter, StyleUtils.getBackgroundColorStyle(LottieAnimations.Safe.backgroundColor)]}>
                    {isReduceMotionEnabled ? (
                        <ImageSVG
                            src={illustrations.Safe}
                            style={styles.h100}
                        />
                    ) : (
                        <Lottie
                            source={LottieAnimations.Safe}
                            style={styles.h100}
                            webStyle={styles.h100}
                            autoPlay
                            loop
                        />
                    )}
                </View>
                <View style={[styles.mt5, styles.mh5]}>
                    <View style={[styles.gap2, styles.mb10]}>
                        <HeaderTitle.Text
                            style={styles.textHeadlineH1}
                            numberOfLines={0}
                        >
                            {translate('twoFactorAuth.pleaseEnableTwoFactorAuth')}
                        </HeaderTitle.Text>
                        <Text style={styles.textSupporting}>{description}</Text>
                    </View>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.TWO_FACTOR_AUTH.REQUIRED_MODAL_ENABLE_BUTTON}
                        size={CONST.BUTTON_SIZE.LARGE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={onSubmit}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('twoFactorAuth.enableTwoFactorAuth')}</Button.Text>
                    </Button>
                </View>
            </View>
        </Modal>
    );
}

export default RequireTwoFactorAuthenticationModal;
