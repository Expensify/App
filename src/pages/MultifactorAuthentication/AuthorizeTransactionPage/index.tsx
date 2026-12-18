import ActivityIndicator from '@components/ActivityIndicator';
import HeaderWithBackButton from '@components/HeaderWithBackButton';
import {AuthorizeTransactionCancelConfirmModal} from '@components/MultifactorAuthentication/components/Modals';
import ScenarioConfigs from '@components/MultifactorAuthentication/config/scenarios';
import {DeniedTransactionServerFailureScreen, DeniedTransactionSuccessScreen} from '@components/MultifactorAuthentication/config/scenarios/AuthorizeTransaction';
import {useMultifactorAuthentication} from '@components/MultifactorAuthentication/Context';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import useNetworkWithOfflineStatus from '@hooks/useNetworkWithOfflineStatus';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {denyTransaction, fireAndForgetDenyTransaction} from '@libs/actions/MultifactorAuthentication';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MultifactorAuthenticationParamList} from '@libs/Navigation/types';

import useForcedReviewScreen from '@pages/MultifactorAuthentication/useForcedReviewScreen';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import type {SeverityLevel} from '@sentry/react-native';

import * as Sentry from '@sentry/react-native';
import React, {useState} from 'react';
import {View} from 'react-native';

import MultifactorAuthenticationAuthorizeTransactionActions from './AuthorizeTransactionActions';
import MultifactorAuthenticationAuthorizeTransactionContent from './AuthorizeTransactionContent';

function addBreadcrumb(message: string, data?: Record<string, string | number | boolean | undefined>, level: SeverityLevel = 'info'): void {
    Sentry.addBreadcrumb({
        message: `[3DS Authorize] ${message}`,
        category: CONST.TELEMETRY.BREADCRUMB_CATEGORY_3DS_AUTHORIZE,
        level,
        data,
    });
}

type MultifactorAuthenticationAuthorizeTransactionPageProps = PlatformStackScreenProps<MultifactorAuthenticationParamList, typeof SCREENS.MULTIFACTOR_AUTHENTICATION.AUTHORIZE_TRANSACTION>;

const authorizeTransactionConfig = ScenarioConfigs[CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.AUTHORIZE_TRANSACTION];

function MultifactorAuthenticationScenarioAuthorizeTransactionPage({route}: MultifactorAuthenticationAuthorizeTransactionPageProps) {
    const transactionID = route.params.transactionID;

    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetworkWithOfflineStatus();

    const [isDenyingTransaction, setIsDenyingTransaction] = useState(false);
    const [denyOutcomeScreen, setDenyOutcomeScreen] = useState<React.ReactElement | null>(null);

    const [transactionQueue] = useOnyx(ONYXKEYS.TRANSACTIONS_PENDING_3DS_REVIEW);
    const transaction = transactionQueue?.[transactionID];

    const {executeScenario} = useMultifactorAuthentication();

    const onSilentlyDenyTransaction = () => {
        // The modal hides offline, so this only catches a confirm that lands before it does. Nothing is sent then,
        // so leaving makes no decision and the review comes back once online. A Deny the user already tapped stays
        // their decision, and `denyTransaction` may still re-send it.
        if (isOffline) {
            addBreadcrumb(isDenyingTransaction ? 'Offline back-navigation (deny already sent)' : 'Offline back-navigation (no deny sent)', {transactionID}, 'warning');
            Navigation.closeRHPFlow();
            return;
        }
        addBreadcrumb('Silent deny (user canceled flow)', {transactionID}, 'warning');
        fireAndForgetDenyTransaction({transactionID});
        Navigation.closeRHPFlow();
    };

    const {isConfirmModalVisible, showConfirmModal, hideConfirmModal, confirmBackOut, allowNavigatingAway} = useForcedReviewScreen({
        transactionID,
        isTransactionPendingReview: !!transaction,
        isSubmitting: isDenyingTransaction,
        isShowingOutcome: !!denyOutcomeScreen,
        onConfirmBackOut: onSilentlyDenyTransaction,
        addBreadcrumb,
    });

    const onApproveTransaction = () => {
        addBreadcrumb('Approve tapped', {transactionID});
        allowNavigatingAway();
        executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.AUTHORIZE_TRANSACTION, {
            transactionID,
        });
    };

    const onDenyTransaction = () => {
        addBreadcrumb('Deny tapped', {transactionID});
        setIsDenyingTransaction(true);
        denyTransaction({transactionID}).then(({reason, httpStatusCode, message}) => {
            addBreadcrumb('Deny completed', {transactionID, reason, httpStatusCode, message});
            // The deny outcome is rendered inside this RHP page (not inside the MFA modal navigator),
            // so the outcome screen's default CLOSE_MODAL dispatch has no effect here. Override its
            // close handler to dismiss the RHP instead.
            const closeRHP = () => {
                allowNavigatingAway();
                Navigation.closeRHPFlow();
            };
            if (reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.TRANSACTION_DENIED) {
                setDenyOutcomeScreen(<DeniedTransactionSuccessScreen onClose={closeRHP} />);
                return;
            }
            const failureElement = reason ? authorizeTransactionConfig.failureScreens[reason] : undefined;
            const failureWithCloseOverride = failureElement ? React.cloneElement(failureElement, {onClose: closeRHP}) : <DeniedTransactionServerFailureScreen onClose={closeRHP} />;
            setDenyOutcomeScreen(failureWithCloseOverride);
        });
    };

    if (denyOutcomeScreen) {
        return (
            <ScreenWrapper
                testID={MultifactorAuthenticationScenarioAuthorizeTransactionPage.displayName}
                shouldShowOfflineIndicator={false}
            >
                {denyOutcomeScreen}
            </ScreenWrapper>
        );
    }

    // This will briefly be true after the transaction deny call has succeeded and Onyx has removed the transaction
    // from state, but denyTransaction has not yet resolved. If we reach this case and isDenyingTransaction isn't
    // true, then something unexpected has happened (useForcedReviewScreen should've closed the screen already)
    if (!transaction) {
        if (!isDenyingTransaction) {
            addBreadcrumb('Transaction unavailable', {transactionID}, 'warning');
        }
        return (
            <ScreenWrapper
                testID={MultifactorAuthenticationScenarioAuthorizeTransactionPage.displayName}
                shouldShowOfflineIndicator={false}
            >
                <HeaderWithBackButton
                    title={translate('multifactorAuthentication.reviewTransaction.reviewTransaction')}
                    onBackButtonPress={() => {
                        Navigation.closeRHPFlow();
                    }}
                    shouldShowBackButton
                />
                <View style={[styles.flex1, styles.fullScreenLoading]}>
                    <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                </View>
            </ScreenWrapper>
        );
    }

    return (
        <ScreenWrapper testID={MultifactorAuthenticationScenarioAuthorizeTransactionPage.displayName}>
            <HeaderWithBackButton
                title={translate('multifactorAuthentication.reviewTransaction.reviewTransaction')}
                onBackButtonPress={showConfirmModal}
                shouldShowBackButton
            />
            {/* Offline, the transaction stays readable and the offline indicator explains the disabled decision. */}
            <View style={[styles.flex1, styles.flexColumn, styles.justifyContentBetween]}>
                <MultifactorAuthenticationAuthorizeTransactionContent
                    transaction={transaction}
                    title={translate('multifactorAuthentication.reviewTransaction.pleaseReview')}
                    description={translate('multifactorAuthentication.reviewTransaction.requiresYourReview')}
                />
                <MultifactorAuthenticationAuthorizeTransactionActions
                    isLoading={isDenyingTransaction}
                    style={[styles.flexRow, styles.gap2]}
                >
                    <MultifactorAuthenticationAuthorizeTransactionActions.DenyButton
                        text={translate('multifactorAuthentication.reviewTransaction.deny')}
                        onPress={onDenyTransaction}
                        sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.AUTHORIZE_TRANSACTION_DENY}
                        style={styles.flex1}
                        isDisabled={isOffline}
                    />
                    <MultifactorAuthenticationAuthorizeTransactionActions.AuthorizeButton
                        text={translate('multifactorAuthentication.reviewTransaction.approve')}
                        onPress={onApproveTransaction}
                        sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.AUTHORIZE_TRANSACTION_APPROVE}
                        style={styles.flex1}
                        isDisabled={isOffline}
                    />
                </MultifactorAuthenticationAuthorizeTransactionActions>
                <AuthorizeTransactionCancelConfirmModal
                    // It promises a deny, which can't be sent offline.
                    isVisible={isConfirmModalVisible && !isOffline}
                    onConfirm={confirmBackOut}
                    onCancel={hideConfirmModal}
                />
            </View>
        </ScreenWrapper>
    );
}

MultifactorAuthenticationScenarioAuthorizeTransactionPage.displayName = 'MultifactorAuthenticationScenarioAuthorizeTransactionPage';

export default MultifactorAuthenticationScenarioAuthorizeTransactionPage;
