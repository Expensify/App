import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {StyleSheet, View} from 'react-native';

import FullPageOfflineBlockingView from './BlockingViews/FullPageOfflineBlockingView';
import HeaderWithBackButtonAndTitle from './Header/composed/HeaderWithBackButtonAndTitle';
import Lottie from './Lottie';
import LottieAnimations from './LottieAnimations';
import ScreenWrapper from './ScreenWrapper';
import Text from './Text';

type ReimbursementAccountLoadingIndicatorProps = {
    /** Method to trigger when pressing back button of the header */
    onBackButtonPress: () => void | Promise<void>;
};

function ReimbursementAccountLoadingIndicator({onBackButtonPress}: ReimbursementAccountLoadingIndicatorProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <ScreenWrapper
            shouldShowOfflineIndicator={false}
            style={[StyleSheet.absoluteFill, styles.reimbursementAccountFullScreenLoading]}
            testID="ReimbursementAccountLoadingIndicator"
        >
            <HeaderWithBackButtonAndTitle
                title={translate('reimbursementAccountLoadingAnimation.oneMoment')}
                // The header's back handler is synchronous, so the async handler's promise is intentionally not awaited
                onBackButtonPress={() => {
                    onBackButtonPress();
                }}
            />
            <FullPageOfflineBlockingView>
                <View style={styles.pageWrapper}>
                    <Lottie
                        source={LottieAnimations.ReviewingBankInfo}
                        autoPlay
                        loop
                        style={styles.loadingVBAAnimation}
                        webStyle={styles.loadingVBAAnimationWeb}
                    />
                    <View style={styles.ph6}>
                        <Text style={styles.textAlignCenter}>{translate('reimbursementAccountLoadingAnimation.explanationLine')}</Text>
                    </View>
                </View>
            </FullPageOfflineBlockingView>
        </ScreenWrapper>
    );
}

export default ReimbursementAccountLoadingIndicator;
