import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDuplicateReportsStatus from '@hooks/useDuplicateReportsStatus';
import useDuplicateTransactionsAndViolations from '@hooks/useDuplicateTransactionsAndViolations';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionViolations from '@hooks/useTransactionViolations';

import {changeMoneyRequestHoldStatus} from '@libs/actions/IOU/Hold';
import {markRejectViolationAsResolved} from '@libs/actions/IOU/RejectMoneyRequest';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {ReportsSplitNavigatorParamList, RightModalNavigatorParamList} from '@libs/Navigation/types';
import {getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {getTransactionThreadPrimaryAction} from '@libs/ReportPrimaryActionUtils';
import {isReportOwner} from '@libs/ReportUtils';
import {getReviewNavigationRoute} from '@libs/TransactionPreviewUtils';
import {removeSettledAndApprovedTransactions, wouldDeleteCardExpense} from '@libs/TransactionUtils/duplicates';

import {markAsCash as markAsCashAction} from '@userActions/Transaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {useRoute} from '@react-navigation/native';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {loginSelector} from '@selectors/PersonalDetails';
import React from 'react';
import {View} from 'react-native';

import Button from './Button';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from './DelegateNoAccessModalProvider';
import {useWideRHPState} from './WideRHPContextProvider';

type MoneyRequestHeaderPrimaryActionProps = {
    /** The report ID for the current transaction thread */
    reportID: string | undefined;
};

function MoneyRequestHeaderPrimaryAction({reportID}: MoneyRequestHeaderPrimaryActionProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {login: currentUserLogin, accountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const {wideRHPRouteKeys} = useWideRHPState();
    const route = useRoute<
        | PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>
        | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT>
        | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT>
    >();

    const shouldUseDesktopLayout = !useShouldDisplayButtonsInSeparateLine();
    const isNarrowButton = shouldUseDesktopLayout || (wideRHPRouteKeys.length > 0 && !isSmallScreenWidth);
    const {isOffline} = useNetwork();
    const isFromReviewDuplicates = !!route.params.backTo && /\/duplicates\/review\/[^/]+$/.test(route.params.backTo.replaceAll(/\?.*/g, ''));

    // Per-key Onyx subscriptions
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const [parentOwnerLogin] = usePersonalDetail(parentReport?.ownerAccountID, loginSelector);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [parentReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.parentReportID}`);
    const parentReportAction = report?.parentReportActionID ? parentReportActions?.[report.parentReportActionID] : undefined;
    const transactionIDFromAction = isMoneyRequestAction(parentReportAction)
        ? (getOriginalMessage(parentReportAction)?.IOUTransactionID ?? CONST.DEFAULT_NUMBER_ID)
        : CONST.DEFAULT_NUMBER_ID;
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDFromAction}`);
    const [transactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`);
    const [parentReportActionChildReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(parentReportAction?.childReportID)}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(transactionReport?.policyID)}`);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(transactionReport?.policyID)}`);
    const transactionViolations = useTransactionViolations(transaction?.transactionID);
    const [rawTransactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction?.transactionID}`);
    const {duplicateTransactions} = useDuplicateTransactionsAndViolations(transaction?.transactionID ? [transaction.transactionID] : []);
    const duplicateTransactionIDs = rawTransactionViolations?.find((violation) => violation.name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION)?.data?.duplicates ?? [];
    const loadedDuplicateTransactions = Object.values(duplicateTransactions ?? {}).filter(
        (duplicate): duplicate is NonNullable<typeof duplicate> => !!duplicate && duplicate.transactionID !== transaction?.transactionID,
    );
    // The violation can list this expense or the same ID twice, while the loaded duplicates are keyed and exclude this expense.
    const expectedDuplicateIDs = new Set(duplicateTransactionIDs.filter((id) => id !== transaction?.transactionID));
    const {hasUnloadedReport: hasUnloadedDuplicateReport, hasSettledOrApprovedReport: hasSettledOrApprovedDuplicate} = useDuplicateReportsStatus(loadedDuplicateTransactions);
    // Same rule as Keep selected on the review page: a duplicate that is missing, approved or paid is left out of the merge and
    // Confirm fails, and Auth rejects an owner's merge that deletes a card expense, so a card expense can only be kept
    const isCardMergeBlocked = isReportOwner(parentReport, accountID) && wouldDeleteCardExpense(transaction?.transactionID, [transaction, ...loadedDuplicateTransactions]);
    const canKeepThisOne = !hasUnloadedDuplicateReport && !hasSettledOrApprovedDuplicate && loadedDuplicateTransactions.length >= expectedDuplicateIDs.size && !isCardMergeBlocked;
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    const primaryAction =
        report && parentReport && transaction
            ? getTransactionThreadPrimaryAction(currentUserLogin ?? '', accountID, report, parentReport, parentOwnerLogin, transaction, transactionViolations, policy, isFromReviewDuplicates)
            : '';

    const renderButton = () => {
        if (primaryAction === CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.REMOVE_HOLD) {
            return (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REQUEST_HEADER_PRIMARY_ACTION.REMOVE_HOLD}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    // A copilot without access only gets the no-access dialog, so there is no slow work to show a spinner for
                    shouldShowLoadingImmediatelyOnPress={!isDelegateAccessRestricted}
                    onPress={() => {
                        if (isDelegateAccessRestricted) {
                            showDelegateNoAccessModal();
                            return;
                        }
                        changeMoneyRequestHoldStatus({
                            reportAction: parentReportAction,
                            iouTransaction: transaction,
                            iouTransactionReport: transactionReport,
                            reportActionChildReport: parentReportActionChildReport,
                            policy,
                            isOffline,
                            currentUserLogin: currentUserLogin ?? '',
                            currentUserAccountID: accountID,
                            transactionViolations: rawTransactionViolations,
                            isTrackIntentUser,
                            delegateAccountID,
                            rules,
                        });
                    }}
                >
                    <Button.Text>{translate('iou.unhold')}</Button.Text>
                </Button>
            );
        }

        if (primaryAction === CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.MARK_AS_RESOLVED) {
            return (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REQUEST_HEADER_PRIMARY_ACTION.MARK_AS_RESOLVED}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => {
                        if (!transaction?.transactionID) {
                            return;
                        }
                        markRejectViolationAsResolved(transaction.transactionID, isOffline, rawTransactionViolations, reportID, parentReportActions);
                    }}
                >
                    <Button.Text>{translate('iou.reject.markAsResolved')}</Button.Text>
                </Button>
            );
        }

        if (primaryAction === CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.REVIEW_DUPLICATES) {
            return (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REQUEST_HEADER_PRIMARY_ACTION.REVIEW_DUPLICATES}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => {
                        if (!reportID) {
                            return;
                        }
                        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW.getRoute(reportID)));
                    }}
                >
                    <Button.Text>{translate('iou.reviewDuplicates')}</Button.Text>
                </Button>
            );
        }

        if (primaryAction === CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.KEEP_THIS_ONE) {
            if (!canKeepThisOne) {
                return null;
            }
            return (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REQUEST_HEADER_PRIMARY_ACTION.KEEP_THIS_ONE}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => {
                        if (!reportID) {
                            return;
                        }
                        Navigation.navigate(
                            getReviewNavigationRoute(
                                // `isFromReviewDuplicates` guarantees `route.params.backTo` is already the
                                // duplicates-review screen's own URL. We can't use `Navigation.getActiveRoute()`
                                // here because it would be *this* screen's URL (e.g. a duplicate preview opened
                                // via SEARCH_REPORT), which isn't a valid entry screen for the merchant/category/etc
                                // sibling routes below.
                                route.params.backTo ?? Navigation.getActiveRoute(),
                                reportID,
                                transaction,
                                removeSettledAndApprovedTransactions(loadedDuplicateTransactions),
                                policy,
                                policyCategories,
                                policyTags ?? {},
                                transactionReport,
                            ),
                        );
                    }}
                >
                    <Button.Text>{translate('violations.keepThisOne')}</Button.Text>
                </Button>
            );
        }

        if (primaryAction === CONST.REPORT.TRANSACTION_PRIMARY_ACTIONS.MARK_AS_CASH) {
            return (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REQUEST_HEADER_PRIMARY_ACTION.MARK_AS_CASH}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={() => {
                        markAsCashAction(transaction?.transactionID, reportID, transactionViolations);
                    }}
                >
                    <Button.Text>{translate('iou.markAsCash')}</Button.Text>
                </Button>
            );
        }

        return null;
    };

    const button = renderButton();

    if (!button) {
        return null;
    }

    if (isNarrowButton) {
        return button;
    }

    return <View style={[styles.flexGrow4]}>{button}</View>;
}

MoneyRequestHeaderPrimaryAction.displayName = 'MoneyRequestHeaderPrimaryAction';

export default MoneyRequestHeaderPrimaryAction;
