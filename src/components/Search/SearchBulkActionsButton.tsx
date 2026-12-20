import BulkActionBar from '@components/BulkActionBar';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import KYCWall from '@components/KYCWall';
import {KYCWallContext} from '@components/KYCWall/KYCWallContext';
import type {ContinueActionParams} from '@components/KYCWall/types';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import type {PopoverMenuItem} from '@components/PopoverMenu';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchBulkActions from '@hooks/useSearchBulkActions';
import useSortedActiveAdminPolicies from '@hooks/useSortedActiveAdminPolicies';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerifyAccountAndResume from '@hooks/useVerifyAccountAndResume';

import {handleBulkPayItemSelected} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import {isExpenseReport} from '@libs/ReportUtils';
import {isGroupEntry} from '@libs/SearchUIUtils';
import shouldPopoverUseScrollView from '@libs/shouldPopoverUseScrollView';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {getEmptyObject} from '@src/types/utils/EmptyObject';

import React, {useContext, useRef} from 'react';
import {View} from 'react-native';

import type {BulkPaySelectionData, SearchQueryJSON, SelectedTransactions} from './types';

import BulkDuplicateHandler from './BulkDuplicateHandler';
import BulkDuplicateReportHandler from './BulkDuplicateReportHandler';
import useSharedGroupUnion, {getSharedGroupUnionCount, SHARED_GROUP_UNION_STATUS} from './hooks/useSharedGroupUnion';
import {useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from './SearchContext';
import {getCheckedGroupCount, getExcludedRowCount, getRowsCheckedInExcludedGroups, getRowsExcludedFromGroupClaims, mergeRowsIntoPartlyLoadedGroups} from './selectionBuilders';

type SearchBulkActionsButtonProps = {
    queryJSON: SearchQueryJSON;
};

// A default made during render would stop the compiler from caching the selection's count
const EMPTY_SELECTED_TRANSACTIONS = getEmptyObject<SelectedTransactions>();

function SearchBulkActionsButton({queryJSON}: SearchBulkActionsButtonProps) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {selectedTransactions, excludedTransactions = EMPTY_SELECTED_TRANSACTIONS, selectedReports, areAllMatchingItemsSelected} = useSearchSelectionContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {currentSearchResults} = useSearchResultsContext();
    const kycWallRef = useContext(KYCWallContext);
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    // Sends an unvalidated user to the verify-account (security code) screen and resumes the stored bulk pay once they validate.
    const {isUserValidated, verifyAccountAndResume} = useVerifyAccountAndResume((retry?: () => void) => retry?.());
    const activeAdminPolicies = useSortedActiveAdminPolicies();
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);

    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {
        headerButtonsOptions,
        dropdownButtonsOptions,
        bulkActionsMenuHeaderText,
        selectedPolicyIDs,
        selectedTransactionReportIDs,
        selectedReportIDs,
        businessBankAccountOptions,
        isBankPayBlockedForSelection,
        confirmPayment,
        showOfflineModal,
        isDuplicateOptionVisible,
        setDuplicateHandler,
        isDuplicateReportOptionVisible,
        setDuplicateReportHandler,
        allTransactions,
        allReports,
        searchData,
    } = useSearchBulkActions({queryJSON});
    const currentSelectedReportID = selectedTransactionReportIDs?.at(0) ?? selectedReportIDs?.at(0);
    const [selectedIOUReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${currentSelectedReportID}`);
    const currentSelectedPolicyID =
        selectedIOUReport?.policyID ??
        searchData?.[`${ONYXKEYS.COLLECTION.REPORT}${currentSelectedReportID}`]?.policyID ??
        selectedReports.find((report) => report.reportID === currentSelectedReportID)?.policyID ??
        Object.values(selectedTransactions).find((transaction) => transaction.reportID === currentSelectedReportID)?.policyID ??
        selectedPolicyIDs?.at(0);
    const currentPolicy = usePolicy(currentSelectedPolicyID);
    const isCurrentSelectedExpenseReport = isExpenseReport(currentSelectedReportID);
    const pendingPaymentAdditionalDataRef = useRef<BulkPaySelectionData | undefined>(undefined);

    const selectedTransactionsKeys = Object.keys(selectedTransactions ?? {});
    const isExpenseType = queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE;
    const isExpenseReportType = queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;

    const popoverUseScrollView = shouldPopoverUseScrollView(dropdownButtonsOptions);
    const getItemsCount = (transactionsToCount: typeof selectedTransactions, cashBackCount: number) => {
        if (isExpenseReportType) {
            const reportIDs = new Set(
                Object.values(transactionsToCount)
                    .map((transaction) => transaction?.reportID)
                    .filter((reportID): reportID is string => !!reportID),
            );
            return reportIDs.size;
        }
        return Object.keys(transactionsToCount).reduce((count, key) => {
            if (isGroupEntry(key)) {
                const group = searchData?.[key];
                // Only a withdrawal group carries isCashBack, and the search group types share no field that tells them apart
                const isCashBack = !!group && 'isCashBack' in group && !!group.isCashBack;
                return count + (isCashBack ? cashBackCount : getCheckedGroupCount(group?.count ?? 0, transactionsToCount[key]));
            }
            return count + 1;
        }, 0);
    };
    // Groups that share an expense add up to more expenses than they hold, so their count is the server's answer for the groups' union, which the footer asks for.
    const {sharedGroupUnion, answer: sharedGroupAnswer, status: sharedGroupUnionStatus} = useSharedGroupUnion();
    // With no answer coming, the bar says how many groups are selected rather than a count it can't know.
    const shouldShowSelectedGroupCount = sharedGroupUnionStatus === SHARED_GROUP_UNION_STATUS.UNAVAILABLE;
    const isSharedGroupCountLoading = sharedGroupUnionStatus === SHARED_GROUP_UNION_STATUS.LOADING;
    let selectedItemsCount: number;
    if (sharedGroupUnion && sharedGroupAnswer) {
        selectedItemsCount = getSharedGroupUnionCount(sharedGroupAnswer.count, sharedGroupUnion);
    } else {
        const mergedSelection = mergeRowsIntoPartlyLoadedGroups(selectedTransactions, searchData, areAllMatchingItemsSelected);
        // A group's entry counts every expense in it, so the rows unchecked inside it come off
        const rowsExcludedFromGroupClaims = getRowsExcludedFromGroupClaims(mergedSelection, excludedTransactions, areAllMatchingItemsSelected);
        selectedItemsCount = getItemsCount(mergedSelection, 1) - getExcludedRowCount(rowsExcludedFromGroupClaims, searchData);
    }
    // Excluded items come off the server count, which only sums expenses, so a cash back row takes nothing off.
    const excludedItemsCount = getItemsCount(excludedTransactions, 0) - getItemsCount(getRowsCheckedInExcludedGroups(selectedTransactions, excludedTransactions), 0);

    const payBulkSelectedItem = (subItem: PopoverMenuItem, triggerKYCFlow: (kycParams: ContinueActionParams) => void) =>
        handleBulkPayItemSelected({
            item: subItem,
            triggerKYCFlow,
            isAccountLocked,
            showLockedAccountModal,
            policy: currentPolicy,
            businessBankAccountOptions,
            bankAccountList,
            activeAdminPolicies,
            isUserValidated,
            isDelegateAccessRestricted,
            showDelegateNoAccessModal,
            confirmPayment,
            userBillingGracePeriodEnds,
            amountOwed,
            ownerBillingGracePeriodEnd,
            setPendingPaymentAdditionalData: (data) => {
                pendingPaymentAdditionalDataRef.current = data;
            },
            currentUserAccountID: currentUserPersonalDetails.accountID,
            isOffline,
            showOfflineModal,
            areAllMatchingItemsSelected: !!areAllMatchingItemsSelected,
            verifyAccountAndResume,
            isBankPayBlockedForSelection,
        });

    const allMatchingItemsCount = currentSearchResults?.search?.count;
    // For expense-report searches `count` is the number of expenses, not reports, so it can't label the Reports tab.
    // The matching-report total across all pages is server-provided. `selectedTransactions` only holds the loaded
    // page, so it can't be derived locally. Read it from the snapshot here.
    const allMatchingReportsCount = currentSearchResults?.search?.reportCount;
    const relevantAllMatchingCount = isExpenseReportType ? allMatchingReportsCount : allMatchingItemsCount;
    const hasSearchErrors = Object.keys(currentSearchResults?.errors ?? {}).length > 0;
    // The server count is the only source for how many items "select all" covers, so keep the button loading until it
    // arrives. Offline or on error it never will, so fall back to the count of the items we do have selected.
    const isAllMatchingItemsCountLoading = areAllMatchingItemsSelected && typeof relevantAllMatchingCount !== 'number' && !isOffline && !hasSearchErrors;
    // Show the matching-report total minus excluded reports once it lands. Before then, or while offline, fall back
    // to the loaded-page selected report count.
    let selectedAllMatchingItemsCount: number;
    if (isExpenseReportType) {
        selectedAllMatchingItemsCount = typeof allMatchingReportsCount === 'number' ? Math.max(allMatchingReportsCount - excludedItemsCount, 0) : selectedItemsCount;
    } else if (typeof allMatchingItemsCount !== 'number') {
        selectedAllMatchingItemsCount = selectedItemsCount;
    } else {
        selectedAllMatchingItemsCount = isExpenseType ? Math.max(allMatchingItemsCount - excludedItemsCount, 0) : allMatchingItemsCount;
    }
    const selectedBulkActionsCount = areAllMatchingItemsSelected ? selectedAllMatchingItemsCount : selectedItemsCount;
    const shouldShowAllMatchingItemsSelected = isExpenseType && areAllMatchingItemsSelected && Object.keys(excludedTransactions).length === 0;
    const isSelectedCountLoading = isAllMatchingItemsCountLoading || isSharedGroupCountLoading;
    let selectionButtonText = translate('workspace.common.selected', {count: selectedBulkActionsCount});
    if (shouldShowAllMatchingItemsSelected) {
        selectionButtonText = translate('search.exportAll.allMatchingItemsSelected');
    } else if (shouldShowSelectedGroupCount) {
        selectionButtonText = translate('search.groupsSelected', {count: sharedGroupUnion?.groupCount ?? 0});
    }

    return (
        <>
            {isDuplicateOptionVisible && (
                <BulkDuplicateHandler
                    selectedTransactionsKeys={selectedTransactionsKeys}
                    allTransactions={allTransactions}
                    allReports={allReports}
                    searchData={searchData}
                    onHandlerReady={setDuplicateHandler}
                />
            )}
            {isDuplicateReportOptionVisible && (
                <BulkDuplicateReportHandler
                    selectedReports={selectedReports}
                    allReports={allReports}
                    allTransactions={allTransactions}
                    searchData={searchData}
                    onHandlerReady={setDuplicateReportHandler}
                />
            )}
            <KYCWall
                ref={kycWallRef}
                chatReportID={currentSelectedReportID}
                enablePaymentsRoute={ROUTES.ENABLE_PAYMENTS}
                iouReport={selectedIOUReport}
                addBankAccountRoute={
                    isCurrentSelectedExpenseReport
                        ? () => ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID: currentSelectedPolicyID, backTo: Navigation.getActiveRoute()})
                        : undefined
                }
                onSuccessfulKYC={(paymentType) => {
                    confirmPayment?.(paymentType, pendingPaymentAdditionalDataRef.current);
                    pendingPaymentAdditionalDataRef.current = undefined;
                }}
            >
                {(triggerKYCFlow, buttonRef) =>
                    shouldUseNarrowLayout ? (
                        <View style={[styles.pb3]}>
                            <ButtonWithDropdownMenu
                                buttonRef={buttonRef}
                                options={dropdownButtonsOptions}
                                menuHeaderText={bulkActionsMenuHeaderText}
                                customText={selectionButtonText}
                                isLoading={isSelectedCountLoading}
                                shouldAlwaysShowDropdownMenu
                                isDisabled={dropdownButtonsOptions.length === 0}
                                onPress={() => null}
                                shouldPopoverUseScrollView={popoverUseScrollView}
                                onSubItemSelected={(subItem) => payBulkSelectedItem(subItem, triggerKYCFlow)}
                                variant={CONST.BUTTON_VARIANT.SUCCESS}
                                isSplitButton={false}
                                style={[styles.w100, pageGutter]}
                                anchorAlignment={{
                                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
                                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
                                }}
                                shouldUseModalPaddingStyle
                                sentryLabel={CONST.SENTRY_LABEL.SEARCH.NARROW_BULK_ACTIONS_DROPDOWN}
                            />
                        </View>
                    ) : (
                        <BulkActionBar
                            selectedCount={selectedBulkActionsCount}
                            customText={shouldShowAllMatchingItemsSelected || shouldShowSelectedGroupCount ? selectionButtonText : undefined}
                            isSelectedCountLoading={isSelectedCountLoading}
                            options={headerButtonsOptions}
                            // No argument: the boolean flag only clears the report view's `selectedTransactionIDs`.
                            onClearSelection={() => clearSelectedTransactions()}
                            onSubItemSelected={(subItem) => payBulkSelectedItem(subItem, triggerKYCFlow)}
                            barRef={buttonRef}
                        />
                    )
                }
            </KYCWall>
        </>
    );
}

SearchBulkActionsButton.displayName = 'SearchBulkActionsButton';

export default SearchBulkActionsButton;
