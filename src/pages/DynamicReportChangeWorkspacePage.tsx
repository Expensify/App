import ActivityIndicator from '@components/ActivityIndicator';
import CollapsibleHeaderOnKeyboard from '@components/CollapsibleHeaderOnKeyboard';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {useSession} from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import SelectionList from '@components/SelectionList';
import type {WorkspaceListItemType} from '@components/SelectionList/ListItem/types';
import UserListItem from '@components/SelectionList/ListItem/UserListItem';

import useBlockDistanceRequest from '@hooks/useBlockDistanceRequest';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDebouncedState from '@hooks/useDebouncedState';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useIsAppLoadPending} from '@hooks/useInFlightRequests';
import useInitialSelection from '@hooks/useInitialSelection';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportTransactions from '@hooks/useReportTransactions';
import useSearchShouldCalculateTotals from '@hooks/useSearchShouldCalculateTotals';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useShouldSuppressPromotionalUI from '@hooks/useShouldSuppressPromotionalUI';
import useThemeStyles from '@hooks/useThemeStyles';
import useWorkspaceList from '@hooks/useWorkspaceList';

import {changeReportPolicy, changeReportPolicyAndInviteSubmitter, moveIOUReportToPolicy, moveIOUReportToPolicyAndInviteSubmitter} from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {ReportChangeWorkspaceNavigatorParamList} from '@libs/Navigation/types';
import {isPolicyAdmin, isPolicyMember} from '@libs/PolicyUtils';
import {
    getAllPolicyExpenseChatReportActions,
    hasViolations as hasViolationsReportUtils,
    isExpenseReport,
    isIOUReport,
    isMoneyRequestReport,
    isMoneyRequestReportPendingDeletion,
    isSettled,
    isWorkspaceEligibleForReportChange,
} from '@libs/ReportUtils';
import refreshSearchAfterReportAction from '@libs/SearchRefreshUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {isDistanceRequest, isManualDistanceRequest, isOdometerDistanceRequest} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {DismissedProductTraining, Policy} from '@src/types/onyx';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {doesPersonalDetailExist, loginSelector} from '@selectors/PersonalDetails';
import React, {useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {WithReportOrNotFoundProps} from './inbox/report/withReportOrNotFound';

import NotFoundPage from './ErrorPage/NotFoundPage';
import withReportOrNotFound from './inbox/report/withReportOrNotFound';

type DynamicReportChangeWorkspacePageProps = WithReportOrNotFoundProps &
    PlatformStackScreenProps<ReportChangeWorkspaceNavigatorParamList, typeof SCREENS.REPORT_CHANGE_WORKSPACE.DYNAMIC_ROOT>;

const changePolicyTrainingModalDismissedSelector = (nvpDismissedProductTraining: OnyxEntry<DismissedProductTraining>): boolean =>
    !!nvpDismissedProductTraining?.[CONST.CHANGE_POLICY_TRAINING_MODAL];

function DynamicReportChangeWorkspacePage({report, navigation}: DynamicReportChangeWorkspacePageProps) {
    const reportID = report?.reportID;
    const {isOffline} = useNetwork();
    const styles = useThemeStyles();
    const [searchTerm, debouncedSearchTerm, setSearchTerm] = useDebouncedState('');
    const {translate, localeCompare} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const reportTransactions = useReportTransactions(reportID);

    const reportPreviewAction = useParentReportAction(report);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const shouldSuppressPromotionalUI = useShouldSuppressPromotionalUI();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const isAppLoadPending = useIsAppLoadPending();
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const isReportLastVisibleArchived = useReportIsArchived(report?.parentReportID);
    const ownerAccountID = report?.ownerAccountID;
    const managerID = report?.managerID;
    const [submitterLogin] = usePersonalDetail(ownerAccountID, loginSelector);
    const [hasSubmitterPersonalDetail = false] = usePersonalDetail(ownerAccountID, doesPersonalDetailExist);
    const [managerLogin] = usePersonalDetail(managerID, loginSelector);
    const shouldShowLoadingIndicator = isAppLoadPending && !isOffline;
    const {isBetaEnabled} = usePermissions();
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const isVendorMatchingBetaEnabled = isBetaEnabled(CONST.BETAS.VENDOR_MATCHING);
    const session = useSession();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const hasViolations = hasViolationsReportUtils(report?.reportID, transactionViolations, session?.accountID ?? CONST.DEFAULT_NUMBER_ID, session?.email ?? '');
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const navigateBackFromChangeWorkspacePath = useDynamicBackPath(DYNAMIC_ROUTES.REPORT_CHANGE_WORKSPACE.path);
    const hasDistanceRequest = reportTransactions.some((transaction) => isDistanceRequest(transaction));
    const hasManualDistanceRequest = reportTransactions.some((transaction) => isManualDistanceRequest(transaction));
    const hasOdometerDistanceRequest = reportTransactions.some((transaction) => isOdometerDistanceRequest(transaction));
    const blockDistanceRequestIfNeeded = useBlockDistanceRequest({
        isDistanceRequest: hasDistanceRequest,
        isManualDistanceRequest: hasManualDistanceRequest,
        isOdometerDistanceRequest: hasOdometerDistanceRequest,
    });
    const {currentSearchQueryJSON, currentSearchKey} = useSearchQueryContext();
    const {currentSearchResults} = useSearchResultsContext();
    const shouldCalculateTotals = useSearchShouldCalculateTotals(currentSearchKey, true);

    const [draftPolicyID, setDraftPolicyID] = useState<string>();
    const currentSelection = draftPolicyID ?? report.policyID;
    // Freeze the workspace selected when the page opened so it stays pinned to the top for the whole open/focus cycle, even as the live selection changes.
    const initialSelection = useInitialSelection(currentSelection, {resetOnFocus: true});

    const shouldFooterBeInsideList = useShouldFooterBeInsideList();
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);

    // The snapshot keeps the report row after a workspace change, and only the server can tell whether it still matches the query.
    const refreshSearch = () => {
        refreshSearchAfterReportAction({
            currentSearchQueryJSON,
            currentSearchKey,
            shouldCalculateTotals,
            isOffline,
            isLoading: !!currentSearchResults?.search?.isLoading,
            shouldReturnTripRooms,
        });
    };

    const moveReport = async (policyID: string, policy: Policy) => {
        const [ownerBillingGracePeriodEnd, userBillingGracePeriods, amountOwed, introSelected, rules, policyCategories, policyTagLists, dismissedProductTraining] = await Onyx.multiGet([
            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
            ONYXKEYS.COLLECTION.POLICY_TAGS,
            ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING,
        ]);
        const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
        const isChangePolicyTrainingModalDismissed = changePolicyTrainingModalDismissedSelector(dismissedProductTraining);
        // Supportal agents and copilots should not see the change-policy educational modal on behalf of another account
        const shouldSkipChangePolicyTrainingModal = isChangePolicyTrainingModalDismissed || shouldSuppressPromotionalUI;
        if (shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriods, amountOwed, currentUserPersonalDetails.accountID)) {
            // This opens even when the user has already gone back, because they pressed Save and would think the report was moved
            Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
            return;
        }
        // On a busy device the user can go back before this runs, and going back again would close the screen they went back to
        if (navigation.isFocused()) {
            Navigation.goBack(navigateBackFromChangeWorkspacePath);
        }
        const filteredReportActions = getAllPolicyExpenseChatReportActions(allReports, allReportActions);
        const expenseData = {
            sourcePolicy: policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`],
            policies,
            policyCategories: policyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`],
            policyTagList: policyTagLists?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`],
            transactionViolations,
            reportActions: allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`],
            getCurrencySymbol,
            getCurrencyDecimals,
            isVendorMatchingBetaEnabled,
        };
        if (isIOUReport(reportID)) {
            const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
            const invite = moveIOUReportToPolicyAndInviteSubmitter(
                report,
                policy,
                filteredReportActions,
                reportPreviewAction,
                currentUserAccountID,
                submitterLogin,
                hasSubmitterPersonalDetail,
                rules,
                expenseData,
                reportTransactions,
            );
            if (!invite?.policyExpenseChatReportID) {
                moveIOUReportToPolicy(report, policy, reportPreviewAction, currentUserAccountID, submitterLogin, rules, expenseData, false, reportTransactions);
            }
            refreshSearch();
            return;
            // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
        }

        if (isExpenseReport(report) && isPolicyAdmin(policy) && report.ownerAccountID && !isPolicyMember(policy, submitterLogin)) {
            const employeeList = policy?.employeeList;
            changeReportPolicyAndInviteSubmitter({
                ...expenseData,
                getCurrencyDecimals,
                report,
                parentReport,
                policy,
                currentUser: {
                    accountID: currentUserPersonalDetails.accountID,
                    displayName: currentUserPersonalDetails.displayName,
                    email: currentUserPersonalDetails.email,
                    avatar: currentUserPersonalDetails.avatar,
                },
                submitterLogin,
                managerLogin,
                hasViolationsParam: hasViolations,
                isChangePolicyTrainingModalDismissed: shouldSkipChangePolicyTrainingModal,
                isASAPSubmitBetaEnabled,
                employeeList,
                personalDetailsByLogins: getPersonalDetailsByLogin(),
                isReportLastVisibleArchived,
                reportActionsList: filteredReportActions,
                reportPreviewAction,
                isTrackIntentUser,
                reportTransactions,
                rules,
                delegateAccountID,
            });
            refreshSearch();
            return;
        }

        changeReportPolicy({
            ...expenseData,
            getCurrencyDecimals,
            report,
            parentReport,
            policy,
            currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            email: session?.email ?? '',
            ownerLogin: submitterLogin,
            managerLogin,
            hasViolationsParam: hasViolations,
            isChangePolicyTrainingModalDismissed: shouldSkipChangePolicyTrainingModal,
            isASAPSubmitBetaEnabled,
            isReportLastVisibleArchived,
            reportPreviewAction,
            isTrackIntentUser,
            reportTransactions,
            rules,
            delegateAccountID,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
        });
        refreshSearch();
    };

    const validateAndMoveReport = (event?: PressEvent, startWithLoading?: StartWithLoading) => {
        const policy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${currentSelection}`];
        if (!currentSelection || !policy) {
            return;
        }
        // This check runs before the spinner starts, so a blocked move opens its dialog without a flash of the spinner
        if (blockDistanceRequestIfNeeded(currentSelection)) {
            return;
        }
        return startWithLoading ? startWithLoading(() => moveReport(currentSelection, policy)) : moveReport(currentSelection, policy);
    };

    const {data, shouldShowNoResultsFoundMessage, shouldShowSearchInput} = useWorkspaceList({
        policies,
        currentUserLogin: session?.email,
        shouldShowPendingDeletePolicy: false,
        selectedPolicyIDs: currentSelection ? [currentSelection] : undefined,
        // Pass the frozen selection (and an empty array, never undefined) so the list keeps the originally-selected
        // workspace pinned and never falls back to sorting the live selection to the top, which would make the tapped one jump.
        policyIDsToSortToTop: initialSelection ? [initialSelection] : [],
        searchTerm: debouncedSearchTerm,
        localeCompare,
        additionalFilter: (newPolicy) => {
            const isReportSettled = isSettled(report);
            const isEligible = isWorkspaceEligibleForReportChange(submitterLogin, newPolicy, report);
            if (isReportSettled) {
                return isEligible && isPolicyAdmin(newPolicy, session?.email);
            }
            return isEligible;
        },
    });

    const textInputOptions = {
        label: shouldShowSearchInput ? translate('common.search') : undefined,
        value: searchTerm,
        onChangeText: setSearchTerm,
        headerMessage: shouldShowNoResultsFoundMessage ? translate('common.noResultsFound') : '',
    };

    const confirmButtonOptions = {
        showButton: true,
        text: translate('common.save'),
        onConfirm: validateAndMoveReport,
        isDisabled: !currentSelection || currentSelection === report.policyID,
    };

    if (!isMoneyRequestReport(report) || isMoneyRequestReportPendingDeletion(report)) {
        return <NotFoundPage />;
    }

    return (
        <ScreenWrapper
            testID="DynamicReportChangeWorkspacePage"
            enableEdgeToEdgeBottomSafeAreaPadding
            shouldEnableMaxHeight
        >
            {({didScreenTransitionEnd}) => (
                <>
                    <CollapsibleHeaderOnKeyboard alwaysCollapseHeaderOnKeyboard>
                        <HeaderWithBackButtonAndTitle
                            title={translate('iou.changeWorkspace')}
                            onBackButtonPress={() => {
                                Navigation.goBack(navigateBackFromChangeWorkspacePath);
                            }}
                        />
                    </CollapsibleHeaderOnKeyboard>
                    {shouldShowLoadingIndicator ? (
                        <View style={[styles.flex1, styles.fullScreenLoading]}>
                            <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                        </View>
                    ) : (
                        <SelectionList<WorkspaceListItemType>
                            ListItem={UserListItem}
                            data={data}
                            onSelectRow={(option) => setDraftPolicyID(option.policyID)}
                            textInputOptions={textInputOptions}
                            confirmButtonOptions={confirmButtonOptions}
                            initiallyFocusedItemKey={initialSelection}
                            shouldScrollToFocusedIndexOnMount={false}
                            shouldUpdateFocusedIndex
                            shouldShowLoadingPlaceholder={!didScreenTransitionEnd}
                            disableMaintainingScrollPosition
                            addBottomSafeAreaPadding
                            shouldFooterBeInsideList={shouldFooterBeInsideList}
                        />
                    )}
                </>
            )}
        </ScreenWrapper>
    );
}

export default withReportOrNotFound()(DynamicReportChangeWorkspacePage);
