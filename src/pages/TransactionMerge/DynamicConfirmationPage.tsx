import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MoneyRequestView from '@components/ReportActionItem/MoneyRequestView';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import {useSearchResultsContext} from '@components/Search/SearchContext';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useMergeTransactions from '@hooks/useMergeTransactions';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useSelfDMReport from '@hooks/useSelfDMReport';
import useThemeStyles from '@hooks/useThemeStyles';

import {mergeTransactionRequest} from '@libs/actions/MergeTransaction';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {buildMergedTransactionData, getTransactionThreadReportID, isMergeSourceDeleted, willReportBecomeOneTransactionReportAfterMerge} from '@libs/MergeTransactionUtils';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MergeTransactionNavigatorParamList} from '@libs/Navigation/types';
import {getFilteredReportActionsForReportView, getIOUActionForTransactionID, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {findSelfDMReportID} from '@libs/ReportUtils';
import {isTransactionPendingDelete} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {loginSelector} from '@selectors/PersonalDetails';
import {getReportTransactionsFromCollections} from '@selectors/ReportTransactionsAndViolations';
import React, {useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type DynamicConfirmationPageProps = PlatformStackScreenProps<MergeTransactionNavigatorParamList, typeof SCREENS.MERGE_TRANSACTION.DYNAMIC_CONFIRMATION_PAGE>;

function DynamicConfirmationPage({route, navigation}: DynamicConfirmationPageProps) {
    const {translate} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const [isMergingExpenses, setIsMergingExpenses] = useState(false);
    const [mergeErrorMessage, setMergeErrorMessage] = useState('');

    const {transactionID, isOnSearch} = route.params;
    const [mergeTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const {targetTransaction, sourceTransaction, targetTransactionReport, targetTransactionPolicy} = useMergeTransactions({mergeTransaction});
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);

    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const currentUserAccountIDParam = currentUserPersonalDetails.accountID;
    const currentUserEmailParam = currentUserPersonalDetails.login ?? '';
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);

    const targetTransactionThreadReportID = getTransactionThreadReportID(targetTransaction);
    // Expenses already in the target report, used to tell if only one will be left after merging.
    const targetReportTransactionsCollection = useReportTransactionsCollection(targetTransaction?.reportID);
    // Report actions of the target report, so the remaining-expense count ignores rows whose IOU action was deleted.
    const [targetReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(targetTransaction?.reportID)}`);
    // Reports opened from Search may not be in Onyx yet, so we also read the expenses from the Search snapshot.
    const {currentSearchResults} = useSearchResultsContext();
    const [targetTransactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${targetTransactionThreadReportID}`);
    const [targetTransactionThreadParentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(targetTransactionThreadReport?.parentReportID)}`);
    const [iouReportOwnerLogin] = usePersonalDetail(targetTransactionThreadParentReport?.ownerAccountID, loginSelector);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {
        selector: isTrackIntentUserSelector,
    });

    const selfDMReport = useSelfDMReport();
    const [selfDMReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(selfDMReport?.reportID)}`);

    // sourceTransaction can be the copy saved when the merge started, so it can't show a later delete
    const [isSourcePendingDelete = false] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(sourceTransaction?.transactionID)}`, {
        selector: isTransactionPendingDelete,
    });
    const [sourceReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(sourceTransaction?.reportID)}`);
    const sourceReportTransactionsCollection = useReportTransactionsCollection(sourceTransaction?.reportID);
    const sourceIOUAction = sourceTransaction ? getIOUActionForTransactionID(Object.values(sourceReportActions ?? {}), sourceTransaction.transactionID) : undefined;
    const selfDMSourceIOUAction =
        selfDMReport?.reportID && sourceTransaction ? getIOUActionForTransactionID(Object.values(selfDMReportActions ?? {}), sourceTransaction.transactionID) : undefined;
    const sourceThreadReportID = sourceIOUAction?.childReportID ?? selfDMSourceIOUAction?.childReportID;
    const [sourceTransactionThreadReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(sourceThreadReportID)}`);
    const [sourceIOUActionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(sourceThreadReportID)}`);
    const sourceIOUReportID = isMoneyRequestAction(sourceIOUAction) ? sourceIOUAction?.reportID : undefined;
    const [sourceActionIOUReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(sourceIOUReportID)}`);
    const [sourceActionChatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(sourceActionIOUReport?.chatReportID)}`);

    const isSourceActionIOUReportArchived = useReportIsArchived(sourceIOUReportID);

    // Build the merged transaction data for display
    const mergedTransactionData = buildMergedTransactionData(targetTransaction, mergeTransaction);
    // A delete that reached this device removes the expense, and sending the merge deletes the source too
    const isMergeExpenseDeleted = !isMergingExpenses && !!mergeTransaction?.targetTransactionID && !!mergeTransaction?.sourceTransactionID && (!targetTransaction || !sourceTransaction);
    const errorMessage = isMergeExpenseDeleted ? translate('transactionMerge.confirmationPage.sourceExpenseDeleted') : mergeErrorMessage;

    const mergeExpenses = async () => {
        if (!targetTransaction || !mergeTransaction || !sourceTransaction) {
            return;
        }
        const reportID = mergeTransaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? (findSelfDMReportID() ?? CONST.REPORT.UNREPORTED_REPORT_ID) : mergeTransaction.reportID;

        // When the surviving expense is moved off its original report and that report held only this one expense,
        // mergeTransactionRequest optimistically deletes the report. Capture that here (before the optimistic update runs)
        // so we can replace the now-deleted report screen instead of pushing on top of it — otherwise the stale screen
        // lingers in the stack and briefly flashes the "not found" page when the user taps back. Must be read pre-merge.
        const willDeleteTargetTransactionReport = Object.keys(targetReportTransactionsCollection ?? {}).length === 1;

        const transactionsOfDeletableReportCollection = mergeTransaction.reportID === targetTransaction.reportID ? sourceReportTransactionsCollection : targetReportTransactionsCollection;

        setIsMergingExpenses(true);

        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- save-time read of the live transactions and violations; a Search snapshot would not match the live violations the next step is checked against
        const [policyTags, policyCategories, reportPolicyTags, rules, allTransactions, allSavedTransactionViolations] = await Onyx.multiGet([
            `${ONYXKEYS.COLLECTION.POLICY_TAGS}${targetTransactionPolicy?.id}`,
            `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetTransactionPolicy?.id}`,
            `${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(targetTransactionThreadParentReport?.policyID)}`,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.COLLECTION.TRANSACTION,
            ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
        ]);
        mergeTransactionRequest({
            translate,
            isVendorMatchingBetaEnabled,
            getCurrencyDecimals,
            getCurrencySymbol,
            mergeTransactionID: transactionID,
            mergeTransaction,
            targetTransaction,
            sourceTransaction,
            transactionsOfDeletableReportCollection,
            targetTransactionThreadReport,
            targetTransactionThreadParentReport,
            iouReportOwnerLogin,
            iouReportTransactions: getReportTransactionsFromCollections(allTransactions, allSavedTransactionViolations, targetTransactionThreadParentReport?.reportID),
            allTransactionViolations,
            policy: targetTransactionPolicy,
            policyTags,
            policyCategories,
            currentUserAccountIDParam,
            currentUserEmailParam,
            isASAPSubmitBetaEnabled,
            delegateAccountID,
            isTrackIntentUser,
            selfDMReport,
            selfDMReportActions,
            reportPolicyTags,
            sourceTransactionThreadReportActions,
            sourceIOUAction,
            sourceIOUActionThreadReport,
            sourceActionIOUReport,
            sourceActionChatReport,
            rules,
            isSourceActionIOUReportArchived,
        });

        // On a busy device the user can leave the merge before this runs. The screen under it is then already on top, and dismissing again would close it too
        const hasLeftMerge = navigation.getParent()?.isFocused() === false;

        const reportIDToDismiss = reportID !== CONST.REPORT.UNREPORTED_REPORT_ID ? reportID : undefined;

        const searchReportIDToOpen = targetTransactionThreadReportID ?? reportIDToDismiss;

        // In search, dismiss the merge modal and reopen the expense in the RHP.
        if ((isOnSearch || isSearchTopmostFullScreenRoute()) && searchReportIDToOpen) {
            if (targetTransaction.reportID === mergeTransaction.reportID) {
                // Only keep the RHP underneath if it belongs to the target. A swapped merge (e.g. cash into a
                // card/split expense) leaves the source's report underneath, so fall through to the full dismiss.
                const topmostSearchReportID = Navigation.getTopmostSearchReportID();
                const isTargetThreadTopmost = !!targetTransactionThreadReportID && topmostSearchReportID === targetTransactionThreadReportID;
                const isTargetReportUnderneath = Navigation.getTopmostSuperWideRHPReportID() === targetTransaction.reportID;

                if (isTargetThreadTopmost || isTargetReportUnderneath) {
                    // A report left with a single expense becomes a one-transaction thread, so fall through to the full dismiss.
                    const willTargetReportBeOneTransactionReport = willReportBecomeOneTransactionReportAfterMerge(
                        targetTransaction.reportID,
                        sourceTransaction.transactionID,
                        targetReportTransactionsCollection,
                        currentSearchResults?.data,
                        getFilteredReportActionsForReportView(Object.values(targetReportActions ?? {})),
                        isOffline,
                    );

                    if (!willTargetReportBeOneTransactionReport) {
                        if (isTargetThreadTopmost) {
                            // The target's own thread is already the RHP underneath, so just close the merge modal to reveal it.
                            if (!hasLeftMerge) {
                                Navigation.dismissToPreviousRHP();
                            }
                            return;
                        }

                        // The target's report is underneath but another thread may sit on top, so dismiss to that shared
                        // report to clear the stale thread, then open the merged expense's thread over it.
                        if (!hasLeftMerge) {
                            Navigation.dismissToSuperWideRHP();
                        }

                        // Without a thread to open, searchReportIDToOpen falls back to the report we just revealed,
                        // so navigating would stack it on top of itself.
                        if (searchReportIDToOpen === targetTransaction.reportID) {
                            return;
                        }

                        Navigation.setNavigationActionToMicrotaskQueue(() => {
                            Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: searchReportIDToOpen}));
                        });
                        return;
                    }
                }
            }

            Navigation.dismissModal();
            Navigation.setNavigationActionToMicrotaskQueue(() => {
                Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: searchReportIDToOpen}));
            });
            return;
        }

        if (reportIDToDismiss && reportID !== targetTransaction.reportID) {
            if (hasLeftMerge && Navigation.getTopmostSuperWideRHPReportID() === reportIDToDismiss) {
                return;
            }
            Navigation.dismissModalWithReport({reportID: reportIDToDismiss}, undefined, {forceReplace: willDeleteTargetTransactionReport});
            return;
        }

        if (!hasLeftMerge) {
            Navigation.dismissToSuperWideRHP();
        }
    };

    // The checks run before the spinner starts, so a blocked merge shows its error without a flash of the spinner
    const validateAndMerge = (event?: PressEvent, startWithLoading?: StartWithLoading) => {
        if (!targetTransaction || !mergeTransaction || !sourceTransaction) {
            return;
        }
        const sourceActionsForDeleteCheck = [...Object.values(sourceReportActions ?? {}), ...Object.values(selfDMReportActions ?? {})];
        if (isMergeSourceDeleted(sourceTransaction.transactionID, isSourcePendingDelete, sourceActionsForDeleteCheck)) {
            setMergeErrorMessage(translate('transactionMerge.confirmationPage.sourceExpenseDeleted'));
            return;
        }
        setMergeErrorMessage('');
        return startWithLoading ? startWithLoading(mergeExpenses) : mergeExpenses();
    };

    return (
        <ScreenWrapper
            testID="ConfirmationPage"
            shouldEnableMaxHeight
            includeSafeAreaPaddingBottom
        >
            <FullPageNotFoundView shouldShow={!mergeTransaction && !isMergingExpenses}>
                <HeaderWithBackButtonAndTitle title={translate('transactionMerge.confirmationPage.header')} />
                <ScrollView>
                    <View style={[styles.ph5, styles.pb8]}>
                        <Text>{translate('transactionMerge.confirmationPage.pageTitle')}</Text>
                    </View>
                    <MoneyRequestView
                        expensePolicy={targetTransactionPolicy}
                        parentReportID={targetTransactionReport?.reportID}
                        readonly
                        updatedTransaction={mergedTransactionData ?? undefined}
                        mergeTransactionID={transactionID}
                    />
                </ScrollView>
                <FixedFooter style={styles.ph5}>
                    {!!errorMessage && (
                        <FormHelpMessage
                            message={errorMessage}
                            style={styles.mb3}
                        />
                    )}
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.MERGE_EXPENSE.CONFIRM_BUTTON}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={validateAndMerge}
                        size={CONST.BUTTON_SIZE.LARGE}
                    >
                        <Button.Text>{translate('transactionMerge.confirmationPage.confirmButton')}</Button.Text>
                    </Button>
                </FixedFooter>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default DynamicConfirmationPage;
