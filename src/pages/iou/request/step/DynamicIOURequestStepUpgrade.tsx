import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import {useSearchQueryContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import WorkspaceConfirmationForm from '@components/WorkspaceConfirmationForm';
import type {WorkspaceConfirmationSubmitFunctionParams} from '@components/WorkspaceConfirmationForm';

import useActivePolicy from '@hooks/useActivePolicy';
import useChangeTransactionsReportReports from '@hooks/useChangeTransactionsReportReports';
import useConfirmModal from '@hooks/useConfirmModal';
import useCreateNewReport from '@hooks/useCreateNewReport';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useHasActiveAdminPolicies from '@hooks/useHasActiveAdminPolicies';
import useHasOwnedPaidPolicy from '@hooks/useHasOwnedPaidPolicy';
import useLastWorkspaceNumber from '@hooks/useLastWorkspaceNumber';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePersonalAndWorkspaceCardList from '@hooks/usePersonalAndWorkspaceCardList';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {createNewReport} from '@libs/actions/Report';
import {changeTransactionsReport, setTransactionReport} from '@libs/actions/Transaction';
import type CreateWorkspaceParams from '@libs/API/parameters/CreateWorkspaceParams';
import getAllMatchingQueryParams from '@libs/getAllMatchingQueryParams';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getPlatform from '@libs/getPlatform';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import {getCreatedReportDestination, navigateToCreatedReportInReports} from '@libs/Navigation/helpers/getCreateReportRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {getParticipantsOption} from '@libs/OptionsListUtils';
import {getPersonalDetailsForAccountID, hasViolations as hasViolationsReportUtils} from '@libs/ReportUtils';

import UpgradeConfirmation from '@pages/workspace/upgrade/UpgradeConfirmation';
import UpgradeIntro from '@pages/workspace/upgrade/UpgradeIntro';

import {setCustomUnitRateID, setMoneyRequestParticipants} from '@userActions/IOU/MoneyRequest';

import CONST from '@src/CONST';
import * as Policy from '@src/libs/actions/Policy/Policy';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PersonalDetails, Transaction} from '@src/types/onyx';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import React, {useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

type DynamicIOURequestStepUpgradeProps = PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_UPGRADE>;

function DynamicIOURequestStepUpgrade({
    route: {
        params: {transactionID, action, reportID, shouldSubmitExpense, upgradePath, iouType, upgradeBackTo, shouldReturnToConfirmation},
    },
}: DynamicIOURequestStepUpgradeProps) {
    const styles = useThemeStyles();

    const {translate, formatPhoneNumber} = useLocalize();
    const {isOffline} = useNetwork();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const personalDetails = usePersonalDetails();
    const activePolicy = useActivePolicy();
    const personalPolicy = usePersonalPolicy();
    const searchCardList = usePersonalAndWorkspaceCardList();
    const hasActiveAdminPolicies = useHasActiveAdminPolicies();
    const hasOwnedPaidPolicy = useHasOwnedPaidPolicy();
    const lastWorkspaceNumber = useLastWorkspaceNumber();

    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`);
    const [selectedReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);

    const isTrack = iouType === CONST.IOU.TYPE.TRACK;
    const [isUpgraded, setIsUpgraded] = useState(false);
    const [showConfirmationForm, setShowConfirmationForm] = useState(false);
    const [createdPolicyName, setCreatedPolicyName] = useState('');
    const {showConfirmModal} = useConfirmModal();
    const policyDataRef = useRef<CreateWorkspaceParams | null>(null);
    const isDistanceRateUpgrade = upgradePath === CONST.UPGRADE_PATHS.DISTANCE_RATES;
    const isCategorizing = upgradePath === CONST.UPGRADE_PATHS.CATEGORIES;
    const isReporting = upgradePath === CONST.UPGRADE_PATHS.REPORTS;
    const platform = getPlatform();
    const isWeb = platform === CONST.PLATFORM.WEB;
    const {isRestrictedPolicyCreation} = usePreferredPolicy();
    const createReportForCurrentUser = useCreateNewReport();

    // Hooks for bulk move functionality
    const {selectedTransactions, areAllMatchingItemsSelected, excludedTransactions} = useSearchSelectionContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {currentSearchQueryJSON} = useSearchQueryContext();
    const selectedTransactionsKeys = Object.keys(selectedTransactions);
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [selfDMReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(selfDMReportID)}`);
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    // Search-selected transactions are not in COLLECTION.TRANSACTION — extract from `selectedTransactions` directly.
    const transactions = Object.values(selectedTransactions)
        .map((transactionItem) => transactionItem.transaction)
        .filter((item): item is Transaction => !!item);

    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const reports = useChangeTransactionsReportReports(transactions, undefined);
    const hasViolations = hasViolationsReportUtils(undefined, transactionViolations, session?.accountID ?? CONST.DEFAULT_NUMBER_ID, session?.email ?? '');
    const ownerAccountID = selectedReport?.ownerAccountID ?? currentUserPersonalDetails.accountID;

    // The lookup gives back partial details, without an accountID when the owner's details are not loaded. createNewReport types its
    // owner as full personal details, so an honest type needs createNewReport and the optimistic report it builds retyped first.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const ownerPersonalDetails = getPersonalDetailsForAccountID(ownerAccountID, personalDetails) as PersonalDetails;

    const feature = Object.values(CONST.UPGRADE_FEATURE_INTRO_MAPPING)
        .filter((value) => value.id !== CONST.UPGRADE_FEATURE_INTRO_MAPPING.policyPreventMemberChangingTitle.id)
        .find((f) => f.alias === upgradePath);

    const navigateWithMicrotask = (route: Route) => {
        if (isWeb) {
            Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.navigate(route));
        } else {
            Navigation.navigate(route);
        }
    };

    const continueAfterUpgrade = async () => {
        const expenseReportID = policyDataRef.current?.expenseChatReportID ?? reportID;
        const policyID = policyDataRef.current?.policyID;

        // Bulk move expenses
        if (upgradePath === CONST.UPGRADE_PATHS.REPORTS && policyID && selectedTransactionsKeys.includes(transactionID)) {
            const [allPolicyCategories, allPolicyTags, rules, cardList, introSelected] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
                ONYXKEYS.COLLECTION.POLICY_TAGS,
                ONYXKEYS.COLLECTION.RULE,
                ONYXKEYS.CARD_LIST,
                ONYXKEYS.NVP_INTRO_SELECTED,
            ]);
            const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);
            const newPolicy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];

            const optimisticReport = createNewReport({
                ownerPersonalDetails,
                hasViolations,
                isASAPSubmitBetaEnabled,
                policy: newPolicy,
                isTrackIntentUser,
                getCurrencyDecimals,
                rules,
                personalDetailsByLogins: getPersonalDetailsByLogin(),
            });

            const policyTagList = policyID ? allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`] : {};
            const reportsForCall = {
                ...reports,
                [`${ONYXKEYS.COLLECTION.REPORT}${optimisticReport.reportID}`]: {...optimisticReport, transactionCount: 0, unheldNonReimbursableTotal: 0},
            };

            // Do not send all-matching query params offline because reconnecting reevaluates the query and can include newly matching expenses.
            // Move the explicit transaction list instead
            const allMatchingQueryParams = isOffline ? {} : getAllMatchingQueryParams(areAllMatchingItemsSelected, excludedTransactions, currentSearchQueryJSON);

            // Move ALL selected transactions to the new report
            changeTransactionsReport({
                isVendorMatchingBetaEnabled,
                transactionIDs: selectedTransactionsKeys,
                isASAPSubmitBetaEnabled,
                accountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                email: session?.email ?? '',
                currentUserPersonalDetails,
                newReport: optimisticReport,
                policy: newPolicy,
                policies: allPolicies,
                policyCategories: allPolicyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`],
                policyTagList,
                transactions,
                allTransactionViolation: transactionViolations,
                reports: reportsForCall,
                rules,
                cardList,
                searchCardList,
                selfDMReportActions,
                isTrackIntentUser,
                // Expenses move to the upgraded workspace (newPolicy), whose currency drives any distance calculation, so the personal-policy currency is never read here.
                personalPolicyOutputCurrency: undefined,
                delegateAccountID,
                getCurrencyDecimals,
                getCurrencySymbol,
                ...allMatchingQueryParams,
                personalDetailsByLogins: getPersonalDetailsByLogin(),
            });

            clearSelectedTransactions();

            Navigation.dismissModal();
            return;
        }

        if (shouldSubmitExpense) {
            setMoneyRequestParticipants(transactionID, [
                {
                    selected: true,
                    accountID: 0,
                    isPolicyExpenseChat: true,
                    reportID: expenseReportID,
                    policyID: policyDataRef.current?.policyID,
                    searchText: policyDataRef.current?.policyName,
                },
            ]);
        }

        switch (upgradePath) {
            case CONST.UPGRADE_PATHS.DISTANCE_RATES: {
                if (!policyID || !reportID) {
                    Navigation.goBack();
                    return;
                }

                // In case we get here from /:action/track/... route we need to navigate to
                // /:action/submit/... when shouldSubmitExpense === true as transaction is not selfDM anymore
                const backToRoute = shouldSubmitExpense ? ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(action, CONST.IOU.TYPE.SUBMIT, transactionID, reportID) : undefined;

                Navigation.goBack(backToRoute, {compareParams: false});

                // For track or split-expense, the existing transaction must stay anchored to its current
                // (self-DM) report — the new workspace only owns the freshly-created rate, not the expense
                // itself. Only the submit flow needs to relocate the optimistic transaction.
                const shouldKeepOriginalReport = isTrack || iouType === CONST.IOU.TYPE.SPLIT_EXPENSE;
                if (!shouldKeepOriginalReport) {
                    setTransactionReport(transactionID, {reportID: expenseReportID}, true);
                    // Let the confirmation step decide the distance rate because policy data is not fully available at this step.
                    // personalPolicyOutputCurrency is intentionally omitted: no transaction is passed, so setCustomUnitRateID never resolves a rate and the currency is never read.
                    setCustomUnitRateID(transactionID, '-1', undefined, undefined, false, undefined);
                    Navigation.setParams({reportID: expenseReportID});
                }

                navigateWithMicrotask(
                    ROUTES.WORKSPACE_CREATE_DISTANCE_RATE_UPGRADE.getRoute(policyID, transactionID, shouldKeepOriginalReport ? reportID : expenseReportID, iouType, action),
                );
                break;
            }
            case CONST.UPGRADE_PATHS.REPORTS:
                if (action === CONST.IOU.ACTION.CREATE && policyID) {
                    // The report is opened from a reports search below, so that search's results get it too.
                    const createdReportDestination = getCreatedReportDestination(currentUserPersonalDetails.accountID);
                    const {reportID: newReportID} = createReportForCurrentUser(policyID, {additionalSnapshotHashes: createdReportDestination.additionalSnapshotHashes});
                    Navigation.goBack();
                    // Wait until the upgrade RHP is closed before opening the created report from Reports.
                    Navigation.setNavigationActionToMicrotaskQueue(() => {
                        navigateToCreatedReportInReports(newReportID, createdReportDestination);
                    });
                } else {
                    Navigation.goBack();
                    // `getActiveRoute()` still resolves to the upgrade screen here, so anchor the suffix to the expense's report instead.
                    navigateWithMicrotask(
                        createDynamicRoute(
                            DYNAMIC_ROUTES.MONEY_REQUEST_STEP_REPORT.getRoute(action, CONST.IOU.TYPE.SUBMIT, transactionID, reportID),
                            ROUTES.REPORT_WITH_ID.getRoute(reportID),
                        ),
                    );
                }

                break;
            case CONST.UPGRADE_PATHS.CATEGORIES:
                Navigation.goBack();
                if (shouldReturnToConfirmation) {
                    break;
                }
                navigateWithMicrotask(
                    upgradeBackTo ?? createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_CATEGORY.getRoute({action, iouType: CONST.IOU.TYPE.SUBMIT, transactionID, reportID})),
                );

                break;
            default:
                Navigation.goBack();
        }
    };

    const participant = transaction?.participants?.[0];
    const adminParticipant =
        isDistanceRateUpgrade && participant?.accountID
            ? {participant: getParticipantsOption(participant, personalDetails, translate, formatPhoneNumber), doesPersonalDetailExist: !!personalDetails?.[participant.accountID]}
            : undefined;

    const getWorkspaceCreationOnyxData = async () => {
        const [introSelected, onboardingPurposeSelected, onboarding, conciergeChat] = await Onyx.multiGet([
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.ONBOARDING_PURPOSE_SELECTED,
            ONYXKEYS.NVP_ONBOARDING,
            `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`,
        ]);
        return {introSelected, onboardingPurposeSelected, isSelfTourViewed: hasSeenTourSelector(onboarding), conciergeChat};
    };

    const createWorkspaceForUpgrade = async () => {
        if (isRestrictedPolicyCreation) {
            showConfirmModal({
                title: translate('workspace.upgrade.commonFeatures.upgradeWorkspaceWarning'),
                prompt: translate('workspace.upgrade.commonFeatures.upgradeWorkspaceWarningForRestrictedPolicyCreationPrompt'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }

        if (isCategorizing || isReporting) {
            setShowConfirmationForm(true);
            return;
        }

        const email = currentUserPersonalDetails?.email ?? '';
        const {introSelected, onboardingPurposeSelected, isSelfTourViewed, conciergeChat} = await getWorkspaceCreationOnyxData();

        // In the split-expense flow inherit the user's chosen default currency (personal policy
        // `outputCurrency`) rather than the geo-derived `localCurrencyCode`.
        const isSplitExpense = iouType === CONST.IOU.TYPE.SPLIT_EXPENSE;
        const upgradeCurrency = (isSplitExpense ? personalPolicy?.outputCurrency : undefined) ?? currentUserPersonalDetails?.localCurrencyCode ?? '';
        const policyData = Policy.createWorkspace({
            policyOwner: undefined,
            policyName: Policy.generateDefaultWorkspaceName(email, currentUserPersonalDetails?.displayName, lastWorkspaceNumber, translate),
            policyID: undefined,
            engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
            currency: upgradeCurrency,
            featuresMap: [
                {
                    id: CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED,
                    enabled: isDistanceRateUpgrade,
                },
            ],
            adminParticipant,
            hasOutstandingChildRequest: false,
            introSelected,
            activePolicy,
            conciergeChat,
            currentUserAccountIDParam: currentUserPersonalDetails.accountID,
            currentUserEmailParam: email,
            onboardingPurposeSelected,
            isSelfTourViewed,
            hasActiveAdminPolicies,
            delegateAccountID,
            hasOwnedPaidPolicy,
        });
        setIsUpgraded(true);
        policyDataRef.current = policyData;
    };

    const createWorkspaceFromForm = async (params: WorkspaceConfirmationSubmitFunctionParams) => {
        const {introSelected, onboardingPurposeSelected, isSelfTourViewed, conciergeChat} = await getWorkspaceCreationOnyxData();
        const policyData = Policy.createWorkspace({
            policyOwner: params.owner,
            makeMeAdmin: params.makeMeAdmin,
            policyName: params.name,
            policyID: params.policyID,
            currency: params.currency,
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- createWorkspace expects a File, but dropping the native image returned by the form would lose the avatar.
            file: params.avatarFile as File,
            engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
            introSelected,
            activePolicy,
            conciergeChat,
            currentUserAccountIDParam: currentUserPersonalDetails.accountID,
            currentUserEmailParam: currentUserPersonalDetails.email ?? '',
            onboardingPurposeSelected,
            isSelfTourViewed,
            hasActiveAdminPolicies,
            delegateAccountID,
            hasOwnedPaidPolicy,
        });
        policyDataRef.current = policyData;
        setCreatedPolicyName(params.name);
        setShowConfirmationForm(false);
        setIsUpgraded(true);
    };

    return (
        <ScreenWrapper
            shouldShowOfflineIndicator
            testID="workspaceUpgradePage"
            offlineIndicatorStyle={styles.mtAuto}
            shouldShowOfflineIndicatorInWideScreen={!isUpgraded && !showConfirmationForm}
        >
            {(!!isUpgraded || !showConfirmationForm) && <HeaderWithBackButtonAndTitle title={translate('common.upgrade')} />}
            {!showConfirmationForm && (
                <ScrollView contentContainerStyle={styles.flexGrow1}>
                    {!!isUpgraded && (
                        <UpgradeConfirmation
                            afterUpgradeAcknowledged={continueAfterUpgrade}
                            confirmSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.UPGRADE.EXPENSE_CONFIRMATION_GOT_IT}
                            policyName={createdPolicyName}
                            isCategorizing={isCategorizing}
                            isReporting={isReporting}
                            isDistanceRateUpgrade={isDistanceRateUpgrade}
                        />
                    )}
                    {!isUpgraded && (
                        <UpgradeIntro
                            feature={feature}
                            onUpgrade={createWorkspaceForUpgrade}
                            upgradeSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.UPGRADE.EXPENSE_UPGRADE}
                            buttonDisabled={isOffline}
                            loading={false}
                            isCategorizing={isCategorizing}
                            isReporting={isReporting}
                            isDistanceRateUpgrade={isDistanceRateUpgrade}
                        />
                    )}
                </ScrollView>
            )}
            {!isUpgraded && showConfirmationForm && (
                <WorkspaceConfirmationForm
                    policyOwnerEmail={session?.email ?? ''}
                    onSubmit={createWorkspaceFromForm}
                    onBackButtonPress={() => setShowConfirmationForm(false)}
                    addBottomSafeAreaPadding={false}
                />
            )}
        </ScreenWrapper>
    );
}

export default DynamicIOURequestStepUpgrade;
