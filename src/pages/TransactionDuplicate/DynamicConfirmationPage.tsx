import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MoneyRequestView from '@components/ReportActionItem/MoneyRequestView';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import {ShowContextMenuActionsContext, ShowContextMenuStateContext} from '@components/ShowContextMenuContext';
import Text from '@components/Text';
import {useWideRHPState} from '@components/WideRHPContextProvider';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDuplicateReportsStatus from '@hooks/useDuplicateReportsStatus';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useRootNavigationState from '@hooks/useRootNavigationState';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionsByID from '@hooks/useTransactionsByID';
import useTransactionThreadReportIDs from '@hooks/useTransactionThreadReportIDs';

import {mergeDuplicates, resolveDuplicates} from '@libs/actions/IOU/Duplicate';
import {setDeleteTransactionNavigateBackUrl} from '@libs/actions/Report';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {TransactionDuplicateNavigatorParamList} from '@libs/Navigation/types';
import {resolveCurrentTaxCode} from '@libs/PolicyUtils';
import {
    buildMergeDuplicatesParams,
    buildNewTransactionAfterReviewingDuplicates,
    canMergeDuplicates,
    doesReportKeepExpensesAfterMerge,
    hasMultipleCardImports,
    wouldDeleteCardExpense,
} from '@libs/TransactionUtils/duplicates';

import {fontScale} from '@styles/typography';

import CONST from '@src/CONST';
import * as ReportActionsUtils from '@src/libs/ReportActionsUtils';
import * as ReportUtils from '@src/libs/ReportUtils';
import {generateReportID} from '@src/libs/ReportUtils';
import * as TransactionUtils from '@src/libs/TransactionUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Transaction} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {useNavigation, useRoute} from '@react-navigation/native';
import React, {useCallback, useMemo, useRef, useState} from 'react';
import {View} from 'react-native';

function DynamicConfirmationPage() {
    const navigation = useNavigation();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const route = useRoute<PlatformStackRouteProp<TransactionDuplicateNavigatorParamList, typeof SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_CONFIRMATION>>();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_CONFIRMATION.path);
    const [reviewDuplicates] = useOnyx(ONYXKEYS.REVIEW_DUPLICATES);
    const [duplicatedTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(reviewDuplicates?.transactionID)}`);
    const newTransaction = useMemo(() => buildNewTransactionAfterReviewingDuplicates(reviewDuplicates, duplicatedTransaction), [duplicatedTransaction, reviewDuplicates]);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${route.params.reportID}`);
    const transactionID = TransactionUtils.getTransactionID(report);
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [reviewDuplicatesReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reviewDuplicates?.reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [duplicatedTransactionPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(reviewDuplicatesReport?.policyID)}`);
    const [iouReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${newTransaction?.reportID}`);
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${newTransaction?.reportID}`);
    const [allReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const reportAction = Object.values(reportActions ?? {}).find(
        (action) => ReportActionsUtils.isMoneyRequestAction(action) && ReportActionsUtils.getOriginalMessage(action)?.IOUTransactionID === reviewDuplicates?.transactionID,
    );
    const {superWideRHPRouteKeys} = useWideRHPState();
    const isSuperWideRHPDisplayed = superWideRHPRouteKeys.length > 0;
    // The report in the super wide RHP under the review. Not the parent of the thread in the route: the review can open
    // another duplicate's thread and keep that one, which may belong to a different report.
    const superWideRHPReportID = useRootNavigationState((state) => (state ? Navigation.getTopmostSuperWideRHPReportID(state) : undefined));
    const superWideRHPReportTransactions = useReportTransactionsCollection(superWideRHPReportID);

    const [duplicates] = useTransactionsByID(reviewDuplicates?.duplicates);
    const {hasArchivedReport} = useDuplicateReportsStatus(duplicates ?? [], duplicatedTransaction);
    const transactionsMergeParams = buildMergeDuplicatesParams(reviewDuplicates, duplicates ?? [], newTransaction, duplicatedTransaction);
    const transactionIDList = transactionsMergeParams.transactionList.map((transaction) => transaction.transactionID);
    const expectedDuplicateIDs = new Set(reviewDuplicates?.duplicates);
    const hasCompleteDuplicateSelection = expectedDuplicateIDs.size === transactionIDList.length && transactionIDList.every((id) => expectedDuplicateIDs.has(id));
    const transactionThreadReportIDMap = useTransactionThreadReportIDs(transactionIDList);
    const reviewDuplicatesTaxCode = reviewDuplicates?.taxCode;
    const reviewDuplicatesTaxAmount = reviewDuplicates?.taxAmount;
    const duplicatedTransactionTaxCode = duplicatedTransaction?.taxCode;
    const taxRates = duplicatedTransactionPolicy?.taxRates?.taxes;
    const taxData = useMemo(() => {
        const taxCode = resolveCurrentTaxCode(duplicatedTransactionPolicy, reviewDuplicatesTaxCode ?? '');
        const currentDuplicatedTransactionTaxCode = resolveCurrentTaxCode(duplicatedTransactionPolicy, duplicatedTransactionTaxCode ?? '');
        const taxRate = taxCode ? taxRates?.[taxCode] : undefined;
        // Preserve taxAmount and taxValue if taxCode is deleted or remains unchanged compared to duplicatedTransaction?.taxCode.
        if (!taxRate || (taxCode && currentDuplicatedTransactionTaxCode === taxCode) || reviewDuplicatesTaxAmount === undefined) {
            return;
        }

        return {
            taxAmount: -reviewDuplicatesTaxAmount,
            taxValue: taxRate?.value,
            taxCode,
        };
    }, [reviewDuplicatesTaxCode, duplicatedTransactionPolicy, reviewDuplicatesTaxAmount, taxRates, duplicatedTransactionTaxCode]);
    const isReportOwner = iouReport?.ownerAccountID === currentUserPersonalDetails?.accountID;
    const [mergeErrorMessage, setMergeErrorMessage] = useState('');
    const currentUserAccountID = currentUserPersonalDetails.accountID;
    const currentUserLogin = currentUserPersonalDetails?.login;
    const delegateAccountID = useDelegateAccountID();
    const childReportID = reportAction?.childReportID;

    const dismissToReport = useCallback(() => {
        // On a busy device the user can leave the review before this runs. The report is then already on top, and dismissing again would close it too
        if (navigation.getParent()?.isFocused() === false) {
            return;
        }
        Navigation.dismissToSuperWideRHP();
    }, [navigation]);

    const handleMergeDuplicates = useCallback(() => {
        const transactionThreadReportID = childReportID ?? generateReportID();
        const mergeParams = !childReportID ? {...transactionsMergeParams, transactionThreadReportID} : transactionsMergeParams;
        // Suppress the NotFound guard for the discarded thread the server tears down on merge.
        const keptReportRoute = ROUTES.REPORT_WITH_ID.getRoute(mergeParams.reportID);
        setDeleteTransactionNavigateBackUrl(keptReportRoute);
        mergeDuplicates({
            ...mergeParams,
            ...taxData,
            currentUserAccountID,
            currentUserLogin: currentUserLogin ?? '',
            allTransactionViolations,
            allReportActionsList: allReportActions,
            allReportsList: allReports,
            allReportNameValuePairsList: allReportNameValuePairs,
        });
        // Discarding the last expense of the report in the super wide RHP deletes that report, so going back to it would
        // show the "Not here" page.
        const isDeletedReportInSuperWideRHP =
            !!superWideRHPReportID &&
            !doesReportKeepExpensesAfterMerge(
                Object.values(superWideRHPReportTransactions),
                new Set(transactionIDList),
                allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${superWideRHPReportID}`]?.transactionCount ?? 0,
            );
        if (isSuperWideRHPDisplayed && !isDeletedReportInSuperWideRHP) {
            dismissToReport();
            return;
        }
        // From Search, dismiss back to the results (backTo is always set here, so it can't detect Search).
        if (isSearchTopmostFullScreenRoute()) {
            Navigation.dismissModal();
            return;
        }
        // The kept expense's report opens in the super wide RHP in place of the deleted one. An unreported kept expense has
        // no report to open there, so the RHP only closes.
        if (isDeletedReportInSuperWideRHP) {
            const keptReportID = mergeParams.reportID;
            Navigation.dismissModal({
                afterTransition: () => {
                    if (!keptReportID || keptReportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
                        return;
                    }
                    Navigation.navigate(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: keptReportID, backTo: Navigation.getActiveRoute()}));
                },
            });
            return;
        }
        // From the discarded thread: pop the modal entries, then replace the dead thread with the kept report.
        Navigation.dismissModal({
            afterTransition: () => Navigation.navigate(keptReportRoute, {forceReplace: true}),
        });
    }, [
        childReportID,
        transactionsMergeParams,
        taxData,
        currentUserAccountID,
        currentUserLogin,
        isSuperWideRHPDisplayed,
        superWideRHPReportID,
        superWideRHPReportTransactions,
        transactionIDList,
        allTransactionViolations,
        allReportActions,
        allReports,
        allReportNameValuePairs,
        dismissToReport,
    ]);

    const handleResolveDuplicates = useCallback(() => {
        resolveDuplicates({...transactionsMergeParams, ...taxData, transactionThreadReportIDMap, allTransactionViolations, allReportActionsList: allReportActions, delegateAccountID});
        dismissToReport();
    }, [transactionsMergeParams, taxData, transactionThreadReportIDMap, allTransactionViolations, allReportActions, delegateAccountID, dismissToReport]);

    const contextMenuStateValue = useMemo(
        () => ({
            transactionThreadReport: report,
            action: reportAction,
            report,
            anchor: null,
            isDisabled: false,
        }),
        [report, reportAction],
    );

    const contextMenuActionsValue = useMemo(
        () => ({
            checkIfContextMenuActive: () => {},
            onShowContextMenu: () => {},
        }),
        [],
    );

    const doesTransactionBelongToReport = reviewDuplicates?.transactionID === transactionID || (transactionID && reviewDuplicates?.duplicates.includes(transactionID));

    const isDismissingRef = useRef(false);

    const shouldShowNotFoundPage =
        isEmptyObject(report) || (!ReportUtils.isValidReport(report) && !isDismissingRef.current) || ReportUtils.isReportNotFound(report) || !doesTransactionBelongToReport;

    if (!newTransaction?.transactionID) {
        return <FullScreenLoadingIndicator onGoBack={() => Navigation.goBack(backPath, {compareParams: false})} />;
    }

    return (
        <ScreenWrapper
            testID="DynamicConfirmationPage"
            shouldShowOfflineIndicator
        >
            <FullPageNotFoundView shouldShow={shouldShowNotFoundPage}>
                <View style={[styles.flex1]}>
                    <HeaderWithBackButtonAndTitle
                        title={translate('iou.reviewDuplicates')}
                        onBackButtonPress={() => Navigation.goBack(backPath, {compareParams: false})}
                    />
                    <ScrollView>
                        <View style={[styles.ph5, styles.pb8]}>
                            <Text
                                family="EXP_NEW_KANSAS_MEDIUM"
                                fontSize={fontScale.pageHeader}
                                style={styles.pb5}
                            >
                                {translate('violations.confirmDetails')}
                            </Text>
                            <Text>{translate(isReportOwner ? 'violations.confirmDuplicatesRemovedInfo' : 'violations.confirmDuplicatesInfo')}</Text>
                        </View>
                        {/* We need that provider here because MoneyRequestView component requires that */}
                        <ShowContextMenuStateContext.Provider value={contextMenuStateValue}>
                            <ShowContextMenuActionsContext.Provider value={contextMenuActionsValue}>
                                <MoneyRequestView
                                    transactionThreadReport={report}
                                    parentReportID={report?.parentReportID}
                                    expensePolicy={policy}
                                    readonly
                                    updatedTransaction={newTransaction as OnyxEntry<Transaction>}
                                    isFromReviewDuplicates
                                />
                            </ShowContextMenuActionsContext.Provider>
                        </ShowContextMenuStateContext.Provider>
                    </ScrollView>
                    <FixedFooter style={styles.mtAuto}>
                        {!!mergeErrorMessage && (
                            <FormHelpMessage
                                message={mergeErrorMessage}
                                style={styles.mb3}
                            />
                        )}
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.TRANSACTION_DUPLICATE.CONFIRM_BUTTON}
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            onPress={(event, startWithLoading) => {
                                // Missing or ineligible peers must not silently turn the reviewed selection into a partial merge or resolution.
                                if (transactionsMergeParams.transactionList.length === 0 || !hasCompleteDuplicateSelection) {
                                    setMergeErrorMessage(translate('violations.cannotMergeDuplicates'));
                                    return;
                                }
                                if (isReportOwner && hasArchivedReport) {
                                    setMergeErrorMessage(translate('iou.archivedDuplicatesCannotBeMerged'));
                                    return;
                                }
                                // The review page already blocks this merge, but a deep link can open this page directly.
                                // Auth rejects a merge that deletes a card expense, so a card expense can only be kept.
                                if (isReportOwner && wouldDeleteCardExpense(duplicatedTransaction?.transactionID, transactionsMergeParams.transactionList)) {
                                    const isEveryChoiceBlocked = hasMultipleCardImports([duplicatedTransaction, ...transactionsMergeParams.transactionList]);
                                    setMergeErrorMessage(translate(isEveryChoiceBlocked ? 'violations.cannotMergeCardDuplicates' : 'violations.cannotRemoveCardDuplicate'));
                                    return;
                                }
                                // Auth's MergeTransactions also rejects a merge when the kept expense's report is no
                                // longer editable, so block it here and explain rather than failing server-side.
                                if (isReportOwner && !canMergeDuplicates(iouReport, newTransaction?.reportID, transactionIDList)) {
                                    setMergeErrorMessage(translate('violations.cannotMergeDuplicates'));
                                    return;
                                }
                                setMergeErrorMessage('');
                                // The checks above run before the spinner starts, so a blocked merge shows its error without a flash of the spinner
                                const sendDuplicatesAndClose = () => {
                                    isDismissingRef.current = true;
                                    if (isReportOwner) {
                                        handleMergeDuplicates();
                                        return;
                                    }
                                    handleResolveDuplicates();
                                };
                                return startWithLoading ? startWithLoading(sendDuplicatesAndClose) : sendDuplicatesAndClose();
                            }}
                            size={CONST.BUTTON_SIZE.LARGE}
                        >
                            <Button.Text>{translate('common.confirm')}</Button.Text>
                        </Button>
                    </FixedFooter>
                </View>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default DynamicConfirmationPage;
