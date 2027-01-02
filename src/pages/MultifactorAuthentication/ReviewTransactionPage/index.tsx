/** Forced fraud review screen: the cardholder confirms or reports a declined transaction, backing out reports it as fraud */
import ActivityIndicator from '@components/ActivityIndicator';
import Header from '@components/Header';
import {FreezeCardCancelConfirmModal, TerminateCardCancelConfirmModal} from '@components/MultifactorAuthentication/components/Modals';
import {AlreadyReviewedFailureScreen, DeniedTransactionServerFailureScreen} from '@components/MultifactorAuthentication/config/scenarios/AuthorizeTransaction';
import {useMultifactorAuthentication} from '@components/MultifactorAuthentication/Context';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useLocalize from '@hooks/useLocalize';
import useNetworkWithOfflineStatus from '@hooks/useNetworkWithOfflineStatus';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {reportFraudulentTransaction} from '@libs/actions/MultifactorAuthentication';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MultifactorAuthenticationParamList} from '@libs/Navigation/types';

import MultifactorAuthenticationAuthorizeTransactionActions from '@pages/MultifactorAuthentication/AuthorizeTransactionPage/AuthorizeTransactionActions';
import MultifactorAuthenticationAuthorizeTransactionContent from '@pages/MultifactorAuthentication/AuthorizeTransactionPage/AuthorizeTransactionContent';
import useForcedReviewScreen from '@pages/MultifactorAuthentication/useForcedReviewScreen';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {cardByIdSelector} from '@src/selectors/Card';

import type {SeverityLevel} from '@sentry/react-native';

import * as Sentry from '@sentry/react-native';
import React, {useState} from 'react';
import {View} from 'react-native';

import FrozenCardOutcomeScreen from './FrozenCardOutcomeScreen';
import TerminatedCardOutcomeScreen from './TerminatedCardOutcomeScreen';

function addBreadcrumb(message: string, data?: Record<string, string | number | boolean | undefined>, level: SeverityLevel = 'info'): void {
    Sentry.addBreadcrumb({
        message: `[Fraud Review] ${message}`,
        category: CONST.TELEMETRY.BREADCRUMB_CATEGORY_FRAUD_REVIEW_SCREEN,
        level,
        data,
    });
}

type ReviewTransactionPageProps = PlatformStackScreenProps<MultifactorAuthenticationParamList, typeof SCREENS.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION>;

/** Result of reporting fraud, rendered in place of the review screen */
type Outcome = {type: 'frozen'; cardID: number | undefined} | {type: 'terminated'} | {type: 'alreadyReviewed'} | {type: 'serverFailure'};

/** Forced review where the cardholder tells us whether they recognize a transaction declined as possible fraud */
function ReviewTransactionPage({route}: ReviewTransactionPageProps) {
    const transactionID = route.params.transactionID;

    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetworkWithOfflineStatus();

    const [isReportingFraud, setIsReportingFraud] = useState(false);
    const [outcome, setOutcome] = useState<Outcome | null>(null);

    const [transactionQueue] = useOnyx(ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW);
    const transaction = transactionQueue?.[transactionID];
    const [card] = useOnyx(ONYXKEYS.CARD_LIST, {selector: cardByIdSelector(String(transaction?.cardID))});

    const {executeScenario} = useMultifactorAuthentication();

    // Outcomes render inside this RHP page, and leaving it isn't intercepted while one is shown
    const closeOutcome = () => {
        Navigation.closeRHPFlow();
    };

    const openCardDetails = (cardID: number) => {
        closeOutcome();
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WALLET_DOMAIN_CARD.getRoute(String(cardID)), ROUTES.SETTINGS_WALLET));
    };

    // A terminated card is no longer listed on its own page, so the wallet is the closest place to see the cards
    const openWallet = () => {
        closeOutcome();
        Navigation.navigate(ROUTES.SETTINGS_WALLET);
    };

    // Read before the report changes the card. Unfreeze needs a frozen card, and the server only freezes open ones
    const getCardIDToUnfreeze = () => {
        if (!card) {
            return transaction?.cardID;
        }
        return card.state === CONST.EXPENSIFY_CARD.STATE.OPEN || !!card.nameValuePairs?.frozen ? card.cardID : undefined;
    };

    // The server terminates instead of freezing when this report would be the second one within a day
    const shouldTerminateCard = !!transaction?.willTerminateIfNotRecognized;

    const showReportedFraudOutcome = (cardIDToUnfreeze: number | undefined, isCardTerminated: boolean) => {
        setOutcome(isCardTerminated ? {type: 'terminated'} : {type: 'frozen', cardID: cardIDToUnfreeze});
    };

    // Backing out reports fraud, and the outcome shows right away without waiting for the response
    const reportFraudAndShowOutcome = async () => {
        // The explicit report is already on its way and its response shows the outcome
        if (isReportingFraud) {
            addBreadcrumb('Back-out confirmed while reporting fraud, waiting for the report', {transactionID});
            return;
        }
        // The modal hides offline, so this only catches a confirm that lands before it does. Nothing is sent then,
        // so leaving gives no answer and the review comes back once online.
        if (isOffline) {
            addBreadcrumb('Offline back-navigation (no report sent)', {transactionID}, 'warning');
            Navigation.closeRHPFlow();
            return;
        }
        addBreadcrumb('Back-out confirmed, reporting fraud', {transactionID}, 'warning');
        const cardIDToUnfreeze = getCardIDToUnfreeze();
        showReportedFraudOutcome(cardIDToUnfreeze, shouldTerminateCard);
        const {reason, isCardTerminated} = await reportFraudulentTransaction({transactionID, card, shouldTerminateCard});

        // The 24h window can end while the screen is open, so the outcome follows what the server did
        if (reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.FRAUD_REPORTED && isCardTerminated !== shouldTerminateCard) {
            addBreadcrumb('Back-out outcome corrected by the response', {transactionID, isCardTerminated});
            showReportedFraudOutcome(cardIDToUnfreeze, isCardTerminated);
        }
    };

    const {isConfirmModalVisible, showConfirmModal, hideConfirmModal, confirmBackOut} = useForcedReviewScreen({
        transactionID,
        isTransactionPendingReview: !!transaction,
        isSubmitting: isReportingFraud,
        isShowingOutcome: !!outcome,
        onConfirmBackOut: () => {
            reportFraudAndShowOutcome();
        },
        addBreadcrumb,
    });

    const confirmRecognized = () => {
        addBreadcrumb('Recognized tapped', {transactionID});
        executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.REVIEW_FRAUD_TRANSACTION, {
            transactionID,
        });
    };

    const reportFraud = async () => {
        addBreadcrumb('Unrecognized tapped', {transactionID});
        const cardIDToUnfreeze = getCardIDToUnfreeze();
        setIsReportingFraud(true);
        const {reason, httpStatusCode, isCardTerminated} = await reportFraudulentTransaction({transactionID, card, shouldTerminateCard});
        addBreadcrumb('Fraud report completed', {transactionID, reason, httpStatusCode, isCardTerminated});
        if (reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.FLOW_OUTCOMES.FRAUD_REPORTED) {
            showReportedFraudOutcome(cardIDToUnfreeze, isCardTerminated);
            return;
        }
        if (reason === CONST.MULTIFACTOR_AUTHENTICATION.REASON.CLIENT_ERRORS.ALREADY_REVIEWED) {
            setOutcome({type: 'alreadyReviewed'});
            return;
        }
        setOutcome({type: 'serverFailure'});
    };

    if (outcome?.type === 'frozen') {
        const {cardID} = outcome;
        return (
            <FrozenCardOutcomeScreen
                onUnfreezePress={cardID ? () => openCardDetails(cardID) : undefined}
                onClose={closeOutcome}
            />
        );
    }
    if (outcome?.type === 'terminated') {
        return (
            <TerminatedCardOutcomeScreen
                onCardDetailsPress={openWallet}
                onClose={closeOutcome}
            />
        );
    }
    if (outcome?.type === 'alreadyReviewed') {
        return <AlreadyReviewedFailureScreen onClose={closeOutcome} />;
    }
    if (outcome) {
        return <DeniedTransactionServerFailureScreen onClose={closeOutcome} />;
    }

    // This will briefly be true after the fraud report has succeeded and Onyx has removed the transaction
    // from state, but reportFraudulentTransaction has not yet resolved.
    if (!transaction) {
        if (!isReportingFraud) {
            addBreadcrumb('Transaction unavailable', {transactionID}, 'warning');
        }
        return (
            <ScreenWrapper testID={ReviewTransactionPage.displayName}>
                <Header>
                    <Header.BackButton onPress={() => Navigation.closeRHPFlow()} />
                    <Header.Title title={translate('multifactorAuthentication.reviewTransaction.reviewTransaction')} />
                </Header>
                <View style={[styles.flex1, styles.fullScreenLoading]}>
                    <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                </View>
            </ScreenWrapper>
        );
    }

    const BackOutConfirmModal = shouldTerminateCard ? TerminateCardCancelConfirmModal : FreezeCardCancelConfirmModal;

    return (
        <ScreenWrapper testID={ReviewTransactionPage.displayName}>
            <Header>
                <Header.BackButton onPress={showConfirmModal} />
                <Header.Title title={translate('multifactorAuthentication.reviewTransaction.reviewTransaction')} />
            </Header>
            {/* Offline, the transaction stays readable and the offline indicator explains the disabled answer. */}
            <View style={[styles.flex1, styles.flexColumn, styles.justifyContentBetween]}>
                <ScrollView style={styles.flex1}>
                    <MultifactorAuthenticationAuthorizeTransactionContent
                        transaction={transaction}
                        title={translate('multifactorAuthentication.fraudReview.doYouRecognizeTransaction')}
                        description={translate('multifactorAuthentication.fraudReview.weDeclinedSuspiciousTransaction')}
                    />
                </ScrollView>
                <MultifactorAuthenticationAuthorizeTransactionActions
                    isLoading={isReportingFraud}
                    style={styles.gap2}
                >
                    <MultifactorAuthenticationAuthorizeTransactionActions.AuthorizeButton
                        text={translate('multifactorAuthentication.fraudReview.recognizedButton')}
                        onPress={confirmRecognized}
                        sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION_RECOGNIZED}
                        isDisabled={isOffline}
                    />
                    <MultifactorAuthenticationAuthorizeTransactionActions.DenyButton
                        text={translate('multifactorAuthentication.fraudReview.unrecognizedButton')}
                        onPress={() => {
                            reportFraud();
                        }}
                        sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION_NOT_RECOGNIZED}
                        isDisabled={isOffline}
                    />
                </MultifactorAuthenticationAuthorizeTransactionActions>
                <BackOutConfirmModal
                    // It promises a fraud report, which can't be sent offline.
                    isVisible={isConfirmModalVisible && !isOffline}
                    onConfirm={confirmBackOut}
                    onCancel={hideConfirmModal}
                />
            </View>
        </ScreenWrapper>
    );
}

ReviewTransactionPage.displayName = 'ReviewTransactionPage';

export default ReviewTransactionPage;
