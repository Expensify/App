import CardAuthenticationView from '@components/CardAuthenticationView';
import DismissibleBackdrop from '@components/DismissibleBackdrop';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {AuthScreensParamList} from '@libs/Navigation/types';

import {verifySetupIntent} from '@userActions/PaymentMethods';
import {verifySetupIntentAndRequestPolicyOwnerChange} from '@userActions/Policy/Policy';
import {clearOutstandingBalance} from '@userActions/Subscription';

import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';

type DynamicCardAuthenticationPageProps = PlatformStackScreenProps<AuthScreensParamList, typeof SCREENS.DYNAMIC_CARD_AUTHENTICATION>;

function DynamicCardAuthenticationPage({route}: DynamicCardAuthenticationPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.CARD_AUTHENTICATION.path);
    const {accountID: currentUserAccountID, email: currentUserEmail = ''} = useCurrentUserPersonalDetails();
    const policyID = route.params?.policyID;
    const policy = usePolicy(policyID);
    const [isRetryPayment] = useOnyx(ONYXKEYS.VERIFY_3DS_SUBSCRIPTION_IS_RETRY_PAYMENT);

    // Runs on every challenge outcome (the iframe message carries no success/failure flag); the verify call is what
    // fetches the real result — success closes the add-card form via setupComplete, failure surfaces its error there.
    const verifyAuthenticationResult = () => {
        if (policyID) {
            verifySetupIntentAndRequestPolicyOwnerChange(policy, currentUserAccountID, currentUserEmail);
            return;
        }
        // A retry payment challenge authenticates a Payment Intent, which verifySetupIntent never checks, so the paid bill would stay owed
        if (isRetryPayment) {
            clearOutstandingBalance(undefined, true);
            return;
        }
        verifySetupIntent(currentUserAccountID, true);
    };
    const onClose = () => {
        Navigation.goBack(backPath);
    };

    return (
        <DismissibleBackdrop onDismiss={onClose}>
            <View style={styles.getCardAuthenticationModalInnerView(shouldUseNarrowLayout)}>
                <ScreenWrapper
                    includePaddingTop={shouldUseNarrowLayout}
                    includeSafeAreaPaddingBottom={false}
                    testID="DynamicCardAuthenticationPage"
                >
                    <HeaderWithBackButtonAndTitle
                        title={translate('subscription.authenticatePaymentCard')}
                        style={styles.borderBottom}
                        onBackButtonPress={onClose}
                    />
                    <CardAuthenticationView
                        onAuthenticationComplete={verifyAuthenticationResult}
                        onClose={onClose}
                    />
                </ScreenWrapper>
            </View>
        </DismissibleBackdrop>
    );
}

export default DynamicCardAuthenticationPage;
