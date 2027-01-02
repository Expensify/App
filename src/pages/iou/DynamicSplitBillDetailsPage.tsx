import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FullscreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import {ImageBehaviorContextProvider} from '@components/Image/ImageBehaviorContextProvider';
import MoneyRequestConfirmationList from '@components/MoneyRequestConfirmationList';
import MoneyRequestHeaderStatusBar from '@components/MoneyRequestHeaderStatusBar';
import ScreenWrapper from '@components/ScreenWrapper';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useIsReportLoadPending} from '@hooks/useInFlightRequests';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOpenReport from '@hooks/useOpenReport';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePressLoading from '@hooks/usePressLoading';
import useReportAttributes from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {completeSplitBill, setDraftSplitTransaction} from '@libs/actions/IOU/Split';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import cleanupAfterExpenseCreate from '@libs/Navigation/helpers/cleanupAfterExpenseCreate';
import closeFlowOnReturn from '@libs/Navigation/helpers/closeFlowOnReturn';
import dismissModalAndOpenReportInInboxTab from '@libs/Navigation/helpers/dismissModalAndOpenReportInInboxTab';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SplitDetailsNavigatorParamList} from '@libs/Navigation/types';
import {getParticipantsOption, getPolicyExpenseReportOption} from '@libs/OptionsListUtils';
import {getOriginalMessage, isDeletedAction, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {isPolicyExpenseChat} from '@libs/ReportUtils';
import type {OptionData} from '@libs/ReportUtils';
import {areRequiredFieldsEmpty, hasReceipt, isDistanceRequest as isDistanceRequestUtil, isMapDistanceRequest as isMapDistanceRequestUtil, isScanning} from '@libs/TransactionUtils';

import withReportAndReportActionOrNotFound from '@pages/inbox/report/withReportAndReportActionOrNotFound';
import type {WithReportAndReportActionOrNotFoundProps} from '@pages/inbox/report/withReportAndReportActionOrNotFound';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Transaction} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type SplitBillDetailsPageProps = WithReportAndReportActionOrNotFoundProps & PlatformStackScreenProps<SplitDetailsNavigatorParamList, typeof SCREENS.SPLIT_DETAILS.DYNAMIC_ROOT>;

function DynamicSplitBillDetailsPage({report, reportAction, navigation}: SplitBillDetailsPageProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol, convertToDisplayString} = useCurrencyListActions();
    const theme = useTheme();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const icons = useMemoizedLazyExpensifyIcons(['ReceiptScan']);
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.SPLIT_BILL_DETAILS.path);
    const reportID = report?.reportID;
    const originalMessage = reportAction && isMoneyRequestAction(reportAction) ? getOriginalMessage(reportAction) : undefined;
    const IOUTransactionID = originalMessage?.IOUTransactionID;
    const participantAccountIDs = originalMessage?.participantAccountIDs ?? [];

    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(IOUTransactionID)}`);
    const openReport = useOpenReport();
    const {isOffline} = useNetwork();
    const isReportLoadPending = useIsReportLoadPending(reportID);
    const recoveryKey = `${reportID}-${reportAction?.reportActionID}-${IOUTransactionID}`;
    const requestedRecoveryKey = useRef<string | undefined>(undefined);
    const [observedPendingKey, setObservedPendingKey] = useState<string>();
    const shouldRecoverTransaction = !!reportID && !!IOUTransactionID && !!reportAction && !isDeletedAction(reportAction) && isEmptyObject(transaction);
    // Report load pending is initially false before the request is queued, so keep loading until the request has been sent and finished.
    const isLoadingTransaction = shouldRecoverTransaction && !isOffline && (isReportLoadPending || observedPendingKey !== recoveryKey);

    useEffect(() => {
        if (isReportLoadPending) {
            if (requestedRecoveryKey.current === recoveryKey) {
                setObservedPendingKey(recoveryKey);
            }
            return;
        }
        if (!shouldRecoverTransaction || isOffline || requestedRecoveryKey.current === recoveryKey) {
            return;
        }

        requestedRecoveryKey.current = recoveryKey;
        openReport({reportID, reportActionID: reportAction?.reportActionID, hasReportActions: true, shouldMarkAsRead: false, shouldKeepManualUnreadMarker: true});
    }, [isReportLoadPending, recoveryKey, shouldRecoverTransaction, isOffline, openReport, reportID, reportAction?.reportActionID]);

    const [draftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${IOUTransactionID}`);
    const accountIDToName = useMentionedAccountIDToNameMap(draftTransaction?.comment?.comment);
    const [personalDetails] = useAllPersonalDetails();
    const [transactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const reportAttributesDerived = useReportAttributes();
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [policyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${report?.policyID}`);
    const privateIsArchived = useReportIsArchived(reportID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    // In case this is workspace split expense, we manually add the workspace as the second participant of the split expense
    // because we don't save any accountID in the report action's originalMessage other than the payee's accountID
    const participants: Array<Participant | OptionData> = isPolicyExpenseChat(report)
        ? [
              getParticipantsOption(
                  {
                      accountID: participantAccountIDs.at(0),
                      selected: true,
                      reportID: '',
                  },
                  personalDetails,
                  translate,
                  formatPhoneNumber,
              ),
              getPolicyExpenseReportOption(
                  {
                      ...report,
                      selected: true,
                      reportID,
                  },
                  privateIsArchived,
                  personalDetails,
                  report,
                  policy,
                  {
                      translate,
                      dateFnsLocale,
                      convertToDisplayString,
                      formatPhoneNumber,
                  },
                  session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                  rules,
                  reportAttributesDerived,
              ),
          ]
        : participantAccountIDs.map((accountID) =>
              getParticipantsOption(
                  {
                      accountID,
                      selected: true,
                      reportID: '',
                  },
                  personalDetails,
                  translate,
                  formatPhoneNumber,
              ),
          );
    const actorAccountID = reportAction?.actorAccountID ?? CONST.DEFAULT_NUMBER_ID;
    const payeePersonalDetails = personalDetails?.[actorAccountID];
    const participantsExcludingPayee = participants.filter((participant) => participant.accountID !== reportAction?.actorAccountID);

    const hasSmartScanFailed = hasReceipt(transaction) && transaction?.receipt?.state === CONST.IOU.RECEIPT_STATE.SCAN_FAILED;
    const isDistanceRequest = isDistanceRequestUtil(transaction);
    const isMissingDetails = (split: OnyxEntry<Transaction>) => areRequiredFieldsEmpty(split, transactionReport) || (split?.amount === 0 && !hasReceipt(split));
    const isEditingSplitBill = session?.accountID === actorAccountID && isMissingDetails(transaction) && !isDistanceRequest;
    const isMapDistanceRequest = isMapDistanceRequestUtil(transaction);
    const {isLoading: isConfirmed, startWithLoading} = usePressLoading();

    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const delegateAccountID = useDelegateAccountID();
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const completeSplit = async () => {
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces the REPORT_TRANSACTIONS_AND_VIOLATIONS derived value and the getAllReports lookups inside completeSplitBill, neither of which read a Search snapshot
        const [quickAction, introSelected, allTransactions, allTransactionViolations, allReports] = await Onyx.multiGet([
            ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.TRANSACTION,
            ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
            ONYXKEYS.COLLECTION.REPORT,
        ]);
        // Between the press and this work the split can be deleted or completed on another device, and completing it here would undo that
        const latestTransaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`];
        if (!latestTransaction || !isMissingDetails(latestTransaction)) {
            return;
        }
        const reportTransactionsAndViolations = getReportTransactionsAndViolationsIndex(allTransactions, allTransactionViolations);
        const hasChatReportTransactions = Object.values((reportID ? reportTransactionsAndViolations?.[reportID]?.transactions : undefined) ?? {}).some(Boolean);
        completeSplitBill({
            isVendorMatchingBetaEnabled,
            getCurrencyDecimals,
            chatReportID: reportID,
            reportAction,
            updatedTransaction: draftTransaction,
            unmodifiedTransaction: transaction,
            sessionAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            isASAPSubmitBetaEnabled,
            quickAction,
            transactionViolations,
            personalDetails,
            delegateAccountID,
            isTrackIntentUser: isTrackIntentUserSelector(introSelected),
            sessionEmail: session?.email,
            formatPhoneNumber,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            accountIDToName,
            policyDraft,
            allReports,
        });
        cleanupAfterExpenseCreate({draftTransactionIDs: [CONST.IOU.OPTIMISTIC_TRANSACTION_ID], shouldWaitForUpcomingTransition: true});
        // On a busy device the user can close this page before the split runs, and dismissing would close the report they went back to
        if (navigation.getParent()?.isFocused() === false) {
            closeFlowOnReturn(navigation.getParent());
            return;
        }
        dismissModalAndOpenReportInInboxTab(reportID, undefined, hasChatReportTransactions);
    };

    if (isLoadingTransaction) {
        return <FullscreenLoadingIndicator shouldUseGoBackButton />;
    }

    return (
        <ScreenWrapper testID="DynamicSplitBillDetailsPage">
            <FullPageNotFoundView shouldShow={!reportID || isEmptyObject(reportAction) || isEmptyObject(transaction)}>
                <HeaderWithBackButtonAndTitle
                    title={translate('common.details')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                <View style={[styles.containerWithSpaceBetween, styles.pointerEventsBoxNone]}>
                    {isScanning(transaction) && (
                        <View style={[styles.ph5, styles.pb3, styles.borderBottom]}>
                            <MoneyRequestHeaderStatusBar
                                icon={
                                    <Icon
                                        src={icons.ReceiptScan}
                                        height={variables.iconSizeSmall}
                                        width={variables.iconSizeSmall}
                                        fill={theme.icon}
                                    />
                                }
                                description={translate('iou.receiptScanInProgressDescription')}
                                shouldStyleFlexGrow={false}
                            />
                        </View>
                    )}
                    <ImageBehaviorContextProvider shouldSetAspectRatioInStyle={!isMapDistanceRequest}>
                        {!!participants.length && (
                            <MoneyRequestConfirmationList
                                payeePersonalDetails={payeePersonalDetails}
                                selectedParticipants={participantsExcludingPayee}
                                // Split bill details never render an editable participant row (the transaction is not from global create), so there is nothing to open.
                                onOpenParticipantPicker={() => {}}
                                iouType={CONST.IOU.TYPE.SPLIT}
                                isReadOnly={!isEditingSplitBill}
                                shouldShowSmartScanFields
                                receiptOptions={{
                                    shouldDisplayReceipt: true,
                                    receiptPath: transaction?.receipt?.source,
                                    receiptFilename: transaction?.receipt?.filename,
                                }}
                                isEditingSplitBill={isEditingSplitBill}
                                hasSmartScanFailed={hasSmartScanFailed}
                                reportID={reportID}
                                reportActionID={reportAction?.reportActionID}
                                transaction={isEditingSplitBill && draftTransaction ? draftTransaction : transaction}
                                onConfirm={() => startWithLoading(completeSplit)}
                                isPolicyExpenseChat={isPolicyExpenseChat(report)}
                                policyID={isPolicyExpenseChat(report) ? report?.policyID : undefined}
                                action={isEditingSplitBill ? CONST.IOU.ACTION.EDIT : CONST.IOU.ACTION.CREATE}
                                onToggleBillable={(billable) => {
                                    setDraftSplitTransaction(translate, transaction?.transactionID, draftTransaction ?? transaction, {billable}, getCurrencyDecimals, getCurrencySymbol);
                                }}
                                isConfirmed={isConfirmed}
                                isDiscardModalVisible={false}
                            />
                        )}
                    </ImageBehaviorContextProvider>
                </View>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default withReportAndReportActionOrNotFound(DynamicSplitBillDetailsPage);
