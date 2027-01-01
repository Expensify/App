import MenuItem from '@components/MenuItem';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import SelectionList from '@components/SelectionList';
import InviteMemberListItem from '@components/SelectionList/ListItem/InviteMemberListItem';
import type {ListItem} from '@components/SelectionList/types';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useBlockDistanceRequest from '@hooks/useBlockDistanceRequest';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDebouncedState from '@hooks/useDebouncedState';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import useOutstandingReports, {shouldListAllPolicies} from '@hooks/useOutstandingReports';
import usePolicy from '@hooks/usePolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useReportTransactions from '@hooks/useReportTransactions';

import {fetchOutstandingReports} from '@libs/actions/OutstandingReports';
import canFocusInputOnScreenFocus from '@libs/canFocusInputOnScreenFocus';
import Navigation from '@libs/Navigation/Navigation';
import {canSubmitPerDiemExpenseFromWorkspace, isPerDiemEnabled, isPolicyAdmin, isTimeTrackingEnabled} from '@libs/PolicyUtils';
import {
    canAddTransaction,
    getIconsForExpenseReport,
    isIOUReport,
    isOpenExpenseReport,
    isOpenReport,
    isReportIneligibleForMoveExpenses,
    isReportOwner,
    isSelfDM,
    sortOutstandingReportsBySelected,
} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {isPerDiemRequest as isPerDiemRequestUtil} from '@libs/TransactionUtils';
import wouldExceedMaxTransactions from '@libs/wouldExceedMaxTransactions';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import type {Report} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ReactNode} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect, useRef} from 'react';
import Onyx from 'react-native-onyx';

import navigateAwayFromReportPicker from './IOURequestStepReport/navigateAwayFromReportPicker';
import StepScreenWrapper from './StepScreenWrapper';

type TransactionGroupListItem = ListItem & {
    /** reportID of the report */
    value: string;
};

type ReportListSize = {
    /** How many rows the list has before any search filter, the create-report row included */
    rowCount: number;

    /** Whether the list shows its search input */
    isSearchable: boolean;
};

type IOURequestEditReportCommonProps = {
    /** Where the page goes back to. Unused without the page wrapper, where `onDismiss` closes the list instead */
    backTo?: Route;
    transactionIDs?: string[];
    isManualDistanceRequest: boolean;
    isOdometerDistanceRequest: boolean;
    isDistanceRequest: boolean;
    selectedReportID?: string;
    selectedPolicyID?: string;
    transactionPolicyID?: string;
    targetOwnerAccountID?: number;
    selectReport: (item: TransactionGroupListItem, report?: OnyxEntry<Report>) => void | Promise<void>;
    removeFromReport?: () => void | Promise<void>;
    isEditing?: boolean;
    /** Uses creation eligibility instead of the admin/manager exceptions for moving saved expenses. Defaults to false. */
    isCreatingExpense?: boolean;
    isUnreported?: boolean;
    shouldShowNotFoundPage?: boolean;
    createReport?: () => void | Promise<void>;

    /** Leaves a new expense off any report. Offered next to the new report option when passed */
    selectNoReport?: () => void;
    isPerDiemRequest: boolean;
    isTimeRequest?: boolean;
    isUnreportedManagedCardTransaction?: boolean;
    /** Whether only open reports can take the expense, e.g. a tracked expense moved to a workspace, which the server only adds to an open report */
    shouldOnlyListOpenReports?: boolean;
    /** Whether the expenses being moved belong to more than one submitter */
    hasMultipleSubmitters?: boolean;
    /** Whether every expense being moved sits on a card this user can resolve, which "Auto report" requires */
    areAllManagedCardsResolvable?: boolean;
    /** Lets the backend pick a destination report per expense. Required to offer the action to multiple submitters */
    autoReport?: () => void;

    /** Closes the list when the report it already shows is picked again. Defaults to going back to `backTo` */
    onDismiss?: () => void;

    /** Called before the list navigates somewhere else, e.g. to the restricted-action page, and when a pick is blocked by a modal whose button may navigate on. A container closes itself here, and the navigation waits for that close */
    onNavigateAway?: () => void;

    /** Whether the search input should auto-focus when the list mounts. Only opted into by the anchored pop-over. */
    shouldAutoFocusSearchInput?: boolean;

    /**
     * Renders the list in a container of the caller's own instead of the step page, e.g. the container anchored to a field.
     * Handed the list and the size it needs, in the same render, so the container never learns the size through an effect.
     */
    renderInContainer?: (list: ReactNode, size: ReportListSize) => ReactNode;

    /** Labels of the create, auto-report and remove rows. Each flow passes its own, because the same row does different work in each */
    createReportSentryLabel: SentryLabel;
    autoReportSentryLabel: SentryLabel;
    removeFromReportSentryLabel: SentryLabel;
};

function IOURequestEditReportCommon({
    backTo,
    transactionIDs,
    isManualDistanceRequest,
    isOdometerDistanceRequest,
    isDistanceRequest,
    selectReport,
    selectedReportID,
    selectedPolicyID,
    targetOwnerAccountID,
    transactionPolicyID,
    removeFromReport,
    isEditing = false,
    isCreatingExpense = false,
    isUnreported,
    shouldShowNotFoundPage: shouldShowNotFoundPageFromProps,
    createReport,
    selectNoReport,
    isPerDiemRequest,
    isTimeRequest = false,
    isUnreportedManagedCardTransaction = false,
    shouldOnlyListOpenReports = false,
    hasMultipleSubmitters = false,
    areAllManagedCardsResolvable = false,
    autoReport,
    createReportSentryLabel,
    autoReportSentryLabel,
    removeFromReportSentryLabel,
    onDismiss,
    onNavigateAway,
    shouldAutoFocusSearchInput = false,
    renderInContainer,
}: IOURequestEditReportCommonProps) {
    const icons = useMemoizedLazyExpensifyIcons(['Close', 'Document', 'DocumentMagicWand']);
    const {inputCallbackRef} = useAutoFocusInput();
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const personalDetails = usePersonalDetails();
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [allTransactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const [selectedReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${selectedReportID}`);
    let resolvedReportOwnerAccountID;
    if (targetOwnerAccountID !== undefined) {
        resolvedReportOwnerAccountID = targetOwnerAccountID;
    } else if (selectedReport?.ownerAccountID !== undefined) {
        resolvedReportOwnerAccountID = selectedReport.ownerAccountID;
    } else {
        resolvedReportOwnerAccountID = currentUserPersonalDetails.accountID;
    }
    const reportPolicy = usePolicy(selectedReport?.policyID);
    // Use the caller-provided transactionPolicyID so that the "Create report" button shows the correct workspace.
    // Each caller is responsible for passing the appropriate policyID (e.g., selectedReport?.policyID ?? transactionPolicyID).
    // When no transactionPolicyID is provided (e.g., from IOURequestEditReport), the hook falls back to the user's default workspace.
    const {policyForMovingExpenses} = usePolicyForMovingExpenses(isPerDiemRequest, isTimeRequest, transactionPolicyID, isUnreportedManagedCardTransaction);

    const [personalPolicyID] = useOnyx(ONYXKEYS.PERSONAL_POLICY_ID);
    const [hasMoreOutstandingReports] = useOnyx(ONYXKEYS.HAS_MORE_OUTSTANDING_REPORTS_RESULTS);
    const [isLoadingOutstandingReports] = useOnyx(ONYXKEYS.IS_LOADING_OUTSTANDING_REPORTS);

    const outstandingReportsPolicyID = shouldListAllPolicies(selectedPolicyID, personalPolicyID, selectedReport) ? undefined : selectedPolicyID;
    const outstandingReportsOffset = useRef(0);
    const loadOutstandingReports = () => {
        // The list is empty when the expenses have several submitters, so there is nothing to load for it
        if (hasMultipleSubmitters) {
            return;
        }
        outstandingReportsOffset.current = 0;
        fetchOutstandingReports(resolvedReportOwnerAccountID, outstandingReportsPolicyID, 0);
    };

    useEffect(() => {
        loadOutstandingReports();
    }, [loadOutstandingReports]);

    const {showConfirmModal} = useConfirmModal();
    const {isOffline} = useNetwork({onReconnect: loadOutstandingReports});

    const loadMoreOutstandingReports = () => {
        if (!hasMoreOutstandingReports || isLoadingOutstandingReports || isOffline) {
            return;
        }
        outstandingReportsOffset.current += CONST.OUTSTANDING_REPORTS_PAGE_SIZE;
        fetchOutstandingReports(resolvedReportOwnerAccountID, outstandingReportsPolicyID, outstandingReportsOffset.current);
    };

    const blockDistanceRequestIfNeeded = useBlockDistanceRequest({
        isManualDistanceRequest,
        isOdometerDistanceRequest,
        isDistanceRequest,
    });

    const [searchValue, debouncedSearchValue, setSearchValue] = useDebouncedState('');
    const isSelectedReportUnreported = !!(isUnreported ?? selectedReportID === CONST.REPORT.UNREPORTED_REPORT_ID);
    const isOwner = resolvedReportOwnerAccountID === currentUserPersonalDetails.accountID || isSelectedReportUnreported;
    const isAdmin = isPolicyAdmin(reportPolicy);
    const isReportIOU = selectedReport ? isIOUReport(selectedReport) : false;

    const reportTransactions = useReportTransactions(selectedReportID);
    const isCardTransaction =
        !(!transactionIDs || !selectedReport) &&
        reportTransactions
            .filter((reportTransaction) => transactionIDs.includes(reportTransaction.transactionID))
            .some((reportTransaction) => reportTransaction?.comment?.liabilityType === CONST.TRANSACTION.LIABILITY_TYPE.RESTRICT);

    const shouldShowRemoveFromReport =
        !!(selectedReportID && selectedReportID !== CONST.REPORT.UNREPORTED_REPORT_ID && selectedReport && !isSelfDM(selectedReport)) &&
        isEditing &&
        isOwner &&
        !isReportIOU &&
        !isCardTransaction;

    const reportOwnerLogin = personalDetails?.[resolvedReportOwnerAccountID]?.login;
    const outstandingReports = useOutstandingReports(selectedReportID, selectedPolicyID, resolvedReportOwnerAccountID, isEditing, reportOwnerLogin);
    // Keep this result small when another report's transactions change; creation uses its own eligibility rule.
    const ineligibleReportIDs = useOnyxState(
        (state) => {
            const ineligibleIDs: Record<string, true> = {};
            if (isCreatingExpense) {
                return ineligibleIDs;
            }
            const transactionIndex = getReportTransactionsAndViolationsIndex(state[ONYXKEYS.COLLECTION.TRANSACTION], state[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS]);
            for (const report of outstandingReports) {
                if (!report) {
                    continue;
                }
                const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
                if (isReportIneligibleForMoveExpenses(report, policy, transactionIndex?.[report.reportID]?.transactions)) {
                    ineligibleIDs[report.reportID] = true;
                }
            }
            return ineligibleIDs;
        },
        {shouldUseLiveData: true},
    );

    // Outstanding reports belong to one owner, so listing them would offer their reports for everyone else's expenses.
    const eligibleReports =
        outstandingReports.length === 0 || hasMultipleSubmitters
            ? []
            : outstandingReports
                  .sort((report1, report2) => sortOutstandingReportsBySelected(report1, report2, selectedReportID, localeCompare))
                  .filter((report): report is NonNullable<typeof report> => report !== undefined)
                  .filter((report) => {
                      if (shouldOnlyListOpenReports && !isOpenExpenseReport(report)) {
                          return false;
                      }
                      const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
                      if (isTimeRequest && !isTimeTrackingEnabled(policy)) {
                          return false;
                      }
                      if (isPerDiemRequest && !canSubmitPerDiemExpenseFromWorkspace(policy)) {
                          return false;
                      }
                      if (isCreatingExpense) {
                          return canAddTransaction(report, rules);
                      }
                      if (ineligibleReportIDs?.[report.reportID]) {
                          return false;
                      }
                      if (canAddTransaction(report, rules, undefined, true)) {
                          return true;
                      }
                      const isReportPolicyAdmin = isPolicyAdmin(policy);
                      const isReportManager = report.managerID === currentUserPersonalDetails.accountID;
                      return isReportPolicyAdmin || isReportManager;
                  });
    const reportOptions: TransactionGroupListItem[] = eligibleReports
        .filter((report) => !debouncedSearchValue || report.reportName?.toLowerCase().includes(debouncedSearchValue.toLowerCase()))
        .map((report) => {
            const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
            return {
                brickRoadIndicator: null,
                alternateText: policy?.name,
                text: report.reportName,
                value: report.reportID,
                keyForList: report.reportID,
                isSelected: report.reportID === selectedReportID,
                policyID: report.policyID,
                reportID: report.reportID,
                icons: getIconsForExpenseReport(report, personalDetails, policy, formatPhoneNumber, translate),
            };
        });

    const navigateBack = () => {
        Navigation.goBack(backTo);
    };

    const dismiss = onDismiss ?? navigateBack;

    const checkIfPerDiemTransactionsCanBeMoved = (selectedReportPolicyID: string | undefined) => {
        const transactionDetails = transactionIDs?.map((transactionID) => {
            const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
            return {
                transaction,
                isPerDiem: transaction ? isPerDiemRequestUtil(transaction) : false,
                customUnitID: transaction?.comment?.customUnit?.customUnitID,
            };
        });

        const destinationPolicy = selectedReportPolicyID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedReportPolicyID}`] : undefined;

        if (!isPerDiemEnabled(destinationPolicy) || !destinationPolicy?.customUnits || isEmptyObject(destinationPolicy.customUnits)) {
            return false;
        }

        const invalidPerDiemTransaction = transactionDetails?.find((detail) => {
            if (!detail.isPerDiem) {
                return false;
            }
            const customUnitID = detail.customUnitID;
            return !customUnitID || !destinationPolicy?.customUnits?.[customUnitID];
        });

        return !invalidPerDiemTransaction;
    };

    const validatePerDiemMove = (policyID: string | undefined): boolean => {
        if (transactionIDs?.length === 0) {
            return false;
        }
        if (isPerDiemRequest) {
            if (checkIfPerDiemTransactionsCanBeMoved(policyID)) {
                return true;
            }
            showConfirmModal({
                title: translate('iou.moveExpenses'),
                prompt: translate('iou.moveExpensesError'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return false;
        }
        return true;
    };

    const moveExpenseToSelectedReport = async (item: TransactionGroupListItem) => {
        if (item.value === selectedReportID) {
            dismiss();
            return;
        }
        if (blockDistanceRequestIfNeeded(item.policyID)) {
            // The block modal's button can open the personal details page, so a container closes now rather than staying under it.
            onNavigateAway?.();
            return;
        }
        const itemPolicy = item.policyID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${item.policyID}`] : undefined;
        if (item.policyID && itemPolicy) {
            const [userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, amountOwed] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ]);
            if (shouldRestrictUserBillableActions(itemPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserPersonalDetails.accountID)) {
                navigateAwayFromReportPicker(ROUTES.RESTRICTED_ACTION.getRoute(item.policyID), onNavigateAway);
                return;
            }
        }

        // Reports can only hold up to CONST.REPORT.MAX_TRANSACTIONS transactions. The backend rejects a move that would push
        // the destination past the limit, so prevent it up front with an explanatory warning instead of failing silently.
        // Only count expenses that will actually be added to the destination: the move action skips transactions that are
        // already in the destination report (see changeTransactionsReport in Transaction.ts), so a bulk selection that
        // includes expenses already in that report must not inflate the projected count (e.g. moving 5 new expenses into a
        // report that already holds 490 lands at 495, even if 15 of the selected expenses are already there).
        const destinationReport = outstandingReports.find((report) => report?.reportID === item.value);
        const numberOfTransactionsToMove =
            transactionIDs?.filter((transactionID) => allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.reportID !== item.value).length ?? 1;
        if (wouldExceedMaxTransactions(destinationReport, numberOfTransactionsToMove)) {
            showConfirmModal({
                title: translate('iou.moveExpenses'),
                prompt: translate('iou.moveExpensesMaxTransactionsError'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }

        if (!validatePerDiemMove(item.policyID)) {
            return;
        }

        selectReport(item);
    };

    const handleCreateReport = () => {
        if (blockDistanceRequestIfNeeded(policyForMovingExpenses?.id)) {
            onNavigateAway?.();
            return;
        }
        if (!validatePerDiemMove(policyForMovingExpenses?.id)) {
            return;
        }
        createReport?.();
    };

    const headerMessage = searchValue && !reportOptions.length ? translate('common.noResultsFound') : '';

    const policyForMovingExpensesName = policyForMovingExpenses?.name;
    // A report per submitter would need one API call each, so "Auto report" serves them alone in a single call.
    const createReportOption =
        !createReport || hasMultipleSubmitters || (isEditing && !isOwner && !isAdmin) ? undefined : (
            <MenuItem.Root
                onPress={handleCreateReport}
                sentryLabel={createReportSentryLabel}
            >
                <MenuItem.Row>
                    <MenuItem.Leading>
                        <MenuItem.Icon src={icons.Document} />
                    </MenuItem.Leading>
                    <MenuItem.Content>
                        <MenuItem.Title>{translate('report.newReport.createReport')}</MenuItem.Title>
                        {!!policyForMovingExpensesName && <MenuItem.Description>{policyForMovingExpensesName}</MenuItem.Description>}
                    </MenuItem.Content>
                </MenuItem.Row>
            </MenuItem.Root>
        );

    // The destinations are chosen server-side, so there is nothing to apply optimistically and nothing to show for a
    // queued request. Blocking offline keeps the screen open and says why, rather than silently discarding the action.
    const handleAutoReport = () => {
        if (isOffline) {
            showConfirmModal({
                title: translate('common.youAppearToBeOffline'),
                prompt: translate('common.offlinePrompt'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }
        autoReport?.();
    };

    let autoReportOption;
    if (!autoReport || !hasMultipleSubmitters) {
        autoReportOption = undefined;
    } else if (!areAllManagedCardsResolvable) {
        // A card this user cannot resolve, because it is missing or on a feed they do not administer, fails the
        // whole move.
        autoReportOption = undefined;
    } else if (isPerDiemRequest || isManualDistanceRequest || isOdometerDistanceRequest) {
        // These expenses are only valid on some workspaces, and the guards that decide which — per diem rates, the
        // map/GPS rules on manual and odometer distance — need a destination the backend has not picked yet. Callers
        // are expected to withhold the whole flow for such a selection; this keeps the row honest if one does not.
        autoReportOption = undefined;
    } else {
        autoReportOption = (
            <MenuItem.Root
                onPress={callIfAuthenticated(handleAutoReport, session)}
                sentryLabel={autoReportSentryLabel}
            >
                <MenuItem.Row>
                    <MenuItem.Leading>
                        <MenuItem.Icon src={icons.DocumentMagicWand} />
                    </MenuItem.Leading>
                    <MenuItem.Content>
                        <MenuItem.Title>{translate('iou.autoReport')}</MenuItem.Title>
                        <MenuItem.Description>{translate('iou.autoReportDescription')}</MenuItem.Description>
                    </MenuItem.Content>
                </MenuItem.Row>
            </MenuItem.Root>
        );
    }

    const noReportOption = selectNoReport ? (
        <MenuItem.Root
            onPress={selectNoReport}
            sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.EDIT_REPORT_NO_REPORT}
            accessibilityState={{selected: isSelectedReportUnreported}}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <MenuItem.Icon src={icons.Close} />
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.Title>{translate('common.none')}</MenuItem.Title>
                </MenuItem.Content>
            </MenuItem.Row>
        </MenuItem.Root>
    ) : undefined;

    const newReportOption = createReportOption ?? autoReportOption;
    const headerOptionCount = (newReportOption ? 1 : 0) + (noReportOption ? 1 : 0);
    const listHeaderContent =
        headerOptionCount > 0 ? (
            <>
                {newReportOption}
                {noReportOption}
            </>
        ) : undefined;
    const isSearchable = !hasMultipleSubmitters && outstandingReports.length >= CONST.STANDARD_LIST_ITEM_LIMIT;
    const listSize: ReportListSize = {rowCount: eligibleReports.length + headerOptionCount, isSearchable};

    let shouldShowNotFoundPage;
    if (listHeaderContent) {
        shouldShowNotFoundPage = false;
    } else if (outstandingReports.length === 0 || shouldShowNotFoundPageFromProps) {
        shouldShowNotFoundPage = true;
    } else if (!selectedReport) {
        shouldShowNotFoundPage = false;
    } else {
        const isOpen = isOpenReport(selectedReport);
        const isSubmitter = isReportOwner(selectedReport);
        // If the report is Open, then only submitters, admins can move expenses
        shouldShowNotFoundPage = isOpen && !isAdmin && !isSubmitter;
    }

    const list = (
        <SelectionList
            data={reportOptions}
            onSelectRow={moveExpenseToSelectedReport}
            titleNumberOfLines={2}
            shouldShowTextInput={isSearchable}
            textInputOptions={{
                value: searchValue,
                label: translate('common.search'),
                headerMessage,
                onChangeText: setSearchValue,
                // Auto-focus is opt-in (anchored pop-over only) and skipped on touch surfaces to avoid popping the keyboard.
                disableAutoFocus: !(shouldAutoFocusSearchInput && canFocusInputOnScreenFocus()),
                ref: (ref: BaseTextInputRef | null) => inputCallbackRef(isTextInputRef(ref) ? ref : null),
            }}
            shouldSingleExecuteRowSelect
            initiallyFocusedItemKey={selectedReportID}
            shouldScrollToFocusedIndexOnMount={!listHeaderContent}
            ListItem={InviteMemberListItem}
            customListHeaderContent={listHeaderContent}
            listFooterContent={
                shouldShowRemoveFromReport ? (
                    <MenuItem.Root
                        onPress={removeFromReport}
                        sentryLabel={removeFromReportSentryLabel}
                    >
                        <MenuItem.Row>
                            <MenuItem.Leading>
                                <MenuItem.Icon src={icons.Close} />
                            </MenuItem.Leading>
                            <MenuItem.Content>
                                <MenuItem.Title>{translate('iou.removeFromReport')}</MenuItem.Title>
                                <MenuItem.Description>{translate('iou.moveToPersonalSpace')}</MenuItem.Description>
                            </MenuItem.Content>
                        </MenuItem.Row>
                    </MenuItem.Root>
                ) : undefined
            }
            listEmptyContent={listHeaderContent}
            onEndReached={loadMoreOutstandingReports}
            onEndReachedThreshold={0.75}
        />
    );

    if (renderInContainer) {
        return renderInContainer(list, listSize);
    }

    return (
        <StepScreenWrapper
            headerTitle={translate('common.report')}
            onBackButtonPress={navigateBack}
            shouldShowWrapper
            testID="IOURequestEditReportCommon"
            includeSafeAreaPaddingBottom
            shouldShowNotFoundPage={shouldShowNotFoundPage}
        >
            {list}
        </StepScreenWrapper>
    );
}

export default IOURequestEditReportCommon;
export type {IOURequestEditReportCommonProps, ReportListSize};
