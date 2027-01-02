import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import CollapsibleHeaderOnKeyboard from '@components/CollapsibleHeaderOnKeyboard';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScreenWrapper from '@components/ScreenWrapper';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions} from '@components/Search/SearchContext';
import type {SplitListItemType} from '@components/SelectionList/ListItem/types';
import TabSelector from '@components/TabSelector/TabSelector';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useAllTransactions from '@hooks/useAllTransactions';
import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useFrozenSplitTransactionIDs from '@hooks/useFrozenSplitTransactionIDs';
import useGetIOUReportFromReportAction from '@hooks/useGetIOUReportFromReportAction';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import usePressLoading from '@hooks/usePressLoading';
import useReportOrReportDraft from '@hooks/useReportOrReportDraft';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSplitEffectivePolicy from '@hooks/useSplitEffectivePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {getIOUActionForTransactions} from '@libs/actions/IOU/Duplicate';
import {getIOURequestPolicyID} from '@libs/actions/IOU/MoneyRequest';
import {
    addSplitExpenseField,
    clearSplitTransactionDraftErrors,
    evenlyDistributeSplitExpenseAmounts,
    initDraftSplitExpenseDataForEdit,
    initSplitExpenseItemData,
    resolveSplitItemReportID,
    updateSplitExpenseAmountField,
} from '@libs/actions/IOU/SplitExpenseItems';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import DateUtils from '@libs/DateUtils';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getLatestErrorMessage} from '@libs/ErrorUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {calculateSplitAmountFromPercentage, calculateSplitPercentagesFromAmounts} from '@libs/IOUUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import OnyxTabNavigator, {TabScreenWithFocusTrapWrapper, TopTab} from '@libs/Navigation/OnyxTabNavigator';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {isSplitAction} from '@libs/ReportSecondaryActionUtils';
import {getTransactionDetails, isReportApproved, isSelfDM, isSettled as isSettledReportUtils} from '@libs/ReportUtils';
import type {TransactionDetails} from '@libs/ReportUtils';
import {getActiveGroupSearchHashes} from '@libs/SearchUIUtils';
import {computeSplitSaveErrorMessage, computeSplitWarningMessage} from '@libs/SplitExpenseUtils';
import type {TranslationPathOrText} from '@libs/TransactionPreviewUtils';
import {getChildTransactions, getExpenseTypeTranslationKey, getTransactionType, isDistanceRequest, isManagedCardTransaction, isPerDiemRequest} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Transaction} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import KeyboardUtils from '@src/utils/keyboard';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';
import {authTokenTypeSelector} from '@selectors/Session';
import {deepEqual} from 'fast-equals';
import React, {useEffect} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import SplitList from './SplitList';
import updateSplitTransactionsFromSplitExpensesFlow from './updateSplitTransactionsFromSplitExpensesFlow';

type DynamicSplitExpensePageProps = PlatformStackScreenProps<
    MoneyRequestNavigatorParamList,
    typeof SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE | typeof SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_SEARCH
>;

const TAB_NAVIGATOR_HEIGHT_LANDSCAPE = variables.tabSelectorButtonHeight + variables.tabSelectorButtonPadding;

/** The keys of the panels in the side panel navigator, with the one on screen last. Empty when it is closed. */
function getOpenPanelKeys() {
    const topmostRoute = navigationRef.getRootState()?.routes.at(-1);
    return topmostRoute?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR ? (topmostRoute.state?.routes.map(({key}) => key) ?? []) : [];
}

function DynamicSplitExpensePage({route, navigation}: DynamicSplitExpensePageProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale, formatPhoneNumber} = useLocalize();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const delegateAccountID = useDelegateAccountID();

    const {splitReportID: reportID, originalTransactionID: transactionID, splitExpenseTransactionID} = route.params;

    // The search variant is a separate dynamic route, so the suffix to strip depends on which screen is rendered.
    const dynamicRouteSuffix =
        route.name === SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_SEARCH ? DYNAMIC_ROUTES.MONEY_REQUEST_SPLIT_EXPENSE_SEARCH.path : DYNAMIC_ROUTES.MONEY_REQUEST_SPLIT_EXPENSE.path;
    const backPath = useDynamicBackPath(dynamicRouteSuffix);

    const {shouldUseNarrowLayout, isInLandscapeMode} = useResponsiveLayout();
    const {showConfirmModal} = useConfirmModal();
    const {isOffline} = useNetwork();

    const [errorMessage, setErrorMessage] = React.useState<string>('');
    const {currentSearchResults} = useSearchResultsContext();
    const {currentSearchHash, currentSearchQueryJSON} = useSearchQueryContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();

    const {getCurrencyDecimals, convertToDisplayString, getCurrencySymbol} = useCurrencyListActions();

    const [selectedTab] = useOnyx(`${ONYXKEYS.COLLECTION.SELECTED_TAB}${CONST.TAB.SPLIT_EXPENSE_TAB_TYPE}`);
    const [draftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const draftTransactionReport = useReportOrReportDraft(draftTransaction?.reportID);
    const parentTransactionReport = useReportOrReportDraft(draftTransactionReport?.parentReportID);
    const expenseReport = draftTransactionReport?.type === CONST.REPORT.TYPE.EXPENSE ? draftTransactionReport : parentTransactionReport;
    const [expenseReportPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(expenseReport?.policyID)}`);
    const allTransactions = useAllTransactions();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();

    const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`];
    const originalTransaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transaction?.comment?.originalTransactionID)}`];
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [personalDetails] = useAllPersonalDetails();
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const [allReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const parentReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`];
    const currentReport = report ?? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`];
    const personalPolicy = usePersonalPolicy();
    const effectivePolicy = useSplitEffectivePolicy(currentReport, draftTransaction, transaction);
    const {policyForMovingExpenses, shouldSelectPolicy} = usePolicyForMovingExpenses();

    // `effectivePolicy` is undefined for a self-DM split on the personal (P2P) rate, so fall back to the
    // moving-expenses policy to detect whether a workspace with selectable rates exists.
    const policyWithAvailableRates = effectivePolicy ?? policyForMovingExpenses;

    // When the user belongs to more than one eligible workspace, `usePolicyForMovingExpenses` can't resolve a
    // default (`shouldSelectPolicy: true`). Derive availability from the actual enabled rates across all
    // policies rather than `shouldSelectPolicy` alone — otherwise the P2P split is blocked with no rate to pick.
    const hasAvailableEnabledRates =
        Object.keys(DistanceRequestUtils.getMileageRates(policyWithAvailableRates)).length > 0 ||
        (shouldSelectPolicy && Object.values(allPolicies ?? {}).some((policyItem) => Object.keys(DistanceRequestUtils.getMileageRates(policyItem)).length > 0));

    const isSearchBackPath = backPath.replace(/^\//, '').startsWith(ROUTES.SEARCH_ROOT.route);
    const activeGroupSearchHashes = isSearchBackPath ? getActiveGroupSearchHashes(currentSearchResults?.data, currentSearchQueryJSON) : [];

    const isSplitAvailable =
        report &&
        transaction &&
        isSplitAction({
            report: currentReport,
            reportTransactions: [transaction],
            originalTransaction,
            currentUserLogin: currentUserPersonalDetails.login ?? '',
            currentUserAccountID: currentUserPersonalDetails.accountID,
            rules,
            reportOwnerLogin: getLoginByAccountID(currentReport?.ownerAccountID, personalDetails),
            reportManagerLogin: getLoginByAccountID(currentReport?.managerID, personalDetails),
            policy: effectivePolicy,
            parentReport,
            reportActions: allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${currentReport?.reportID}`],
        });

    const transactionDetails: Partial<TransactionDetails> = getTransactionDetails(transaction, effectivePolicy, true) ?? {};
    let transactionDetailsAmount;
    // `initSplitExpense` computes the total against the fallback rate for self-DM splits
    // where the original rate was deleted from the workspace, and stores it on the draft.
    const draftAmount = draftTransaction?.amount;
    const signedAmount = transactionDetails?.amount;
    if (typeof draftAmount === 'number' && draftAmount !== 0) {
        const sign = typeof signedAmount === 'number' && signedAmount < 0 ? -1 : 1;
        transactionDetailsAmount = sign * Math.abs(draftAmount);
    } else if (typeof signedAmount !== 'number') {
        transactionDetailsAmount = 0;
    } else {
        transactionDetailsAmount = signedAmount;
    }
    const splitExpenses = draftTransaction?.comment?.splitExpenses ?? [];
    const sumOfSplitExpenses = splitExpenses.reduce((acc, item) => acc + (item.amount ?? 0), 0);
    const currencySymbol = getCurrencySymbol(transactionDetails.currency ?? '') ?? transactionDetails.currency ?? CONST.CURRENCY.USD;

    const frozenSplitTransactionIDs = useFrozenSplitTransactionIDs({
        splitExpenses,
        allTransactions,
        allReports,
        fallbackReport: report,
        searchResultsData: currentSearchResults?.data,
        originalTransaction,
        currentUserLogin: currentUserPersonalDetails.login ?? '',
        currentUserAccountID: currentUserPersonalDetails.accountID,
        rules,
        personalDetails,
        allPolicies,
        parentReport,
    });
    const frozenSplitsContext = {frozenSplitTransactionIDs, searchResultsData: currentSearchResults?.data};

    useEffect(() => {
        setErrorMessage('');
    }, [splitExpenses.length]);

    const isPerDiem = isPerDiemRequest(transaction);
    const isDistance = isDistanceRequest(transaction);
    const isCard = isManagedCardTransaction(transaction);
    const originalTransactionID = draftTransaction?.comment?.originalTransactionID ?? CONST.IOU.OPTIMISTIC_TRANSACTION_ID;

    // For selfDM expenses, the IOU action lives in the selfDM report, not in an expense report.
    const iouReportIDForActions = expenseReport?.reportID ?? (isSelfDM(draftTransactionReport) ? draftTransactionReport?.reportID : undefined);
    const iouActions = getIOUActionForTransactions([originalTransactionID], allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportIDForActions}`]).filter(
        (action) => action.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
    );
    const {iouReport} = useGetIOUReportFromReportAction(iouActions.at(0));

    // The SELECTED_TAB collection is typed with the IOU request tabs, but this page stores a split tab in it.
    const selectedSplitTab: string | undefined = selectedTab;
    const isPercentageMode = selectedSplitTab === CONST.TAB.SPLIT.PERCENTAGE;
    const isDateMode = selectedSplitTab === CONST.TAB.SPLIT.DATE;
    const childTransactions = getChildTransactions(allTransactions, transactionID);
    const allTransactionComments = [transaction?.comment?.comment, ...childTransactions.map((child) => child?.comment?.comment)].filter(Boolean).join(' ');
    const accountIDToName = useMentionedAccountIDToNameMap(allTransactionComments);
    const isDraftSelfDMContext = isSelfDM(draftTransactionReport);
    const splitFieldDataFromChildTransactions = childTransactions.map((childTransaction) => {
        const childTransactionReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${childTransaction?.reportID}`];
        const itemReportID = resolveSplitItemReportID({
            childTransaction,
            allReports,
            selfDMContextReportID: isDraftSelfDMContext ? draftTransactionReport?.reportID : undefined,
            selfDMReportIDFallback: selfDMReportID,
        });
        return initSplitExpenseItemData(childTransaction, childTransactionReport, {isManuallyEdited: true, reportID: itemReportID, policy: effectivePolicy, getCurrencyDecimals});
    });
    const transactionReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`];
    const splitFieldDataFromOriginalTransaction = initSplitExpenseItemData(transaction, transactionReport, {isManuallyEdited: true, policy: effectivePolicy, getCurrencyDecimals});
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const icons = useMemoizedLazyExpensifyIcons(['ArrowsLeftRight', 'Plus']);

    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);

    const isInitialSplit = childTransactions.length === 0;

    // Check if the transaction has customUnitOutOfPolicy violation (distance rate error)
    const currentTransactionViolations = transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] ?? [];
    const hasCustomUnitOutOfPolicyViolation = currentTransactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY);

    let isUnitRateIDOutOfPolicy = false;
    // A $0 rate can't turn an amount into a distance, so a split that carries an amount under a $0 rate still needs its own distance
    let hasZeroRateSplitMissingQuantity = false;
    for (const splitExpense of splitExpenses) {
        const splitTransaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(splitExpense.transactionID)}`] ?? transaction;
        const isEditable = !frozenSplitTransactionIDs.has(splitExpense.transactionID);
        if (!splitTransaction || !isEditable) {
            continue;
        }
        const isSplitDistance = isDistanceRequest(splitTransaction);
        if (!isSplitDistance) {
            continue;
        }
        const currentRateID = splitExpense?.customUnit?.customUnitRateID ?? String(CONST.DEFAULT_NUMBER_ID);
        if (currentRateID === CONST.CUSTOM_UNITS.FAKE_P2P_ID) {
            if (isDraftSelfDMContext && hasAvailableEnabledRates) {
                isUnitRateIDOutOfPolicy = true;
            }
            continue;
        }

        // `effectivePolicy` is undefined when the top-level draft is still on the personal rate, so resolve
        // the split's picked rate across all policies too — like the per-split edit screen does.
        const splitSelectedRate =
            (effectivePolicy ? DistanceRequestUtils.getMileageRates(effectivePolicy, false, currentRateID)[currentRateID] : undefined) ??
            DistanceRequestUtils.getEnabledRateByCustomUnitRateIDFromAnyPolicy(currentRateID, allPolicies);
        if (splitSelectedRate?.rate === undefined) {
            isUnitRateIDOutOfPolicy = true;
        } else if (splitSelectedRate.rate === 0 && !splitExpense.customUnit?.quantity && !!splitExpense.amount) {
            hasZeroRateSplitMissingQuantity = true;
        }
    }

    useEffect(() => {
        const errorString = getLatestErrorMessage(draftTransaction ?? {});

        if (errorString) {
            setErrorMessage(errorString);
        }
    }, [draftTransaction, draftTransaction?.errors]);

    useEffect(() => {
        setErrorMessage('');
    }, [sumOfSplitExpenses, splitExpenses]);

    const onAddSplitExpense = () => {
        if (draftTransaction?.errors) {
            clearSplitTransactionDraftErrors(transactionID);
        }
        addSplitExpenseField(
            transaction,
            draftTransaction,
            transactionReport,
            effectivePolicy,
            isDraftSelfDMContext,
            personalPolicy?.outputCurrency,
            getCurrencySymbol,
            getCurrencyDecimals,
            allPolicies,
            frozenSplitsContext,
        );
    };

    const onMakeSplitsEven = () => {
        if (!draftTransaction) {
            return;
        }
        evenlyDistributeSplitExpenseAmounts(
            draftTransaction,
            transaction,
            effectivePolicy,
            isDraftSelfDMContext,
            personalPolicy?.outputCurrency,
            getCurrencySymbol,
            getCurrencyDecimals,
            allPolicies,
        );
    };

    // Shared by the Save buttons of all tabs, so switching tabs while one of them waits can't save twice
    const {isLoading: isSaving, startWithLoading} = usePressLoading();

    const onSaveSplitExpense = () => {
        if (isPerDiemRequest(transaction) && hasCustomUnitOutOfPolicyViolation) {
            showConfirmModal({
                title: translate('iou.splitExpense'),
                prompt: translate('iou.splitExpensePerDiemRateErrorModalDescription'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }
        if (isUnitRateIDOutOfPolicy) {
            showConfirmModal({
                title: translate('iou.splitExpense'),
                prompt: translate('iou.splitExpenseDistanceErrorModalDescription'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }
        if (hasZeroRateSplitMissingQuantity) {
            setErrorMessage(translate('iou.splitExpenseZeroDistance'));
            return;
        }

        if (splitExpenses.length <= 1 && !childTransactions.length) {
            const splitFieldDataFromOriginalTransactionWithoutID = {...splitFieldDataFromOriginalTransaction, transactionID: ''};
            const splitExpenseWithoutID = {...splitExpenses.at(0), transactionID: ''};
            // When we try to save one split during splits creation and if the data is identical to the original transaction we should close the split flow
            if (!childTransactions.length && deepEqual(splitFieldDataFromOriginalTransactionWithoutID, splitExpenseWithoutID)) {
                Navigation.dismissToPreviousRHP();
                return;
            }
            // When we try to save splits during editing splits and if the data is identical to the already created transactions we should close the split flow
            if (childTransactions.length && deepEqual(splitFieldDataFromChildTransactions, splitExpenses)) {
                Navigation.dismissToPreviousRHP();
                return;
            }
            // When we try to save one split during splits creation and if the data is not identical to the original transaction we should show the error
            setErrorMessage(translate('iou.splitExpenseOneMoreSplit'));
            return;
        }
        if (draftTransaction?.errors) {
            clearSplitTransactionDraftErrors(transactionID);
        }

        const saveError = computeSplitSaveErrorMessage({
            splitExpenses,
            transactionDetailsAmount,
            currency: transactionDetails?.currency ?? CONST.CURRENCY.USD,
            isDistance,
            isPerDiem,
            isCard,
            translate,
            convertToDisplayString,
        });
        if (saveError) {
            setErrorMessage(saveError);
            return;
        }

        // When we try to save splits during editing splits and if the data is identical to the already created transactions we should close the split flow
        if (deepEqual(splitFieldDataFromChildTransactions, splitExpenses)) {
            Navigation.dismissToPreviousRHP();
            return;
        }

        const panelKeysAtPress = getOpenPanelKeys();
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- compared with the live transactions that are read when the save starts
        const transactionAtPress = Onyx.get(transactionKey);
        startWithLoading(async () => {
            const [
                reportDrafts,
                allSnapshots,
                policyRecentlyUsedCurrencies,
                quickAction,
                allPolicyTags,
                policyCategories,
                policyRecentlyUsedCategories,
                introSelected,
                allReportTransactions,
                allTransactionViolations,
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- save-time read of the live transactions and violations; a Search snapshot would not match the live violations the next step is checked against
            ] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.REPORT_DRAFT,
                ONYXKEYS.COLLECTION.SNAPSHOT,
                ONYXKEYS.RECENTLY_USED_CURRENCIES,
                ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
                ONYXKEYS.COLLECTION.POLICY_TAGS,
                `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(expenseReport?.policyID)}`,
                `${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES}${getIOURequestPolicyID(transaction, currentReport)}`,
                ONYXKEYS.NVP_INTRO_SELECTED,
                ONYXKEYS.COLLECTION.TRANSACTION,
                ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
            ]);
            // Splitting an expense that was deleted since the press would bring it back. One that wasn't stored at the press either is only in the search results.
            const isDeleted = (storedTransaction: OnyxEntry<Transaction>) => !storedTransaction || storedTransaction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
            if (!isDeleted(await transactionAtPress) && isDeleted(allReportTransactions?.[transactionKey])) {
                return;
            }
            // On a busy device the user can open another panel before this runs, and leaving the split flow would close that one.
            const topmostPanelKey = getOpenPanelKeys().at(-1);
            const isOtherPanelOpen = !!topmostPanelKey && !panelKeysAtPress.includes(topmostPanelKey);
            updateSplitTransactionsFromSplitExpensesFlow({
                coveredFlowNavigation: isOtherPanelOpen ? navigation.getParent() : undefined,
                translate,
                isVendorMatchingBetaEnabled,
                getCurrencyDecimals,
                getCurrencySymbol,
                allTransactionsList: allTransactions,
                reportTransactionsAndViolations: getReportTransactionsAndViolationsIndex(allReportTransactions, allTransactionViolations),
                allReportsList: allReports,
                reportDrafts,
                allReportActionsList: allReportActions,
                allReportNameValuePairsList: allReportNameValuePairs,
                allSnapshots,
                allPolicyTags,
                transactionData: {
                    reportID: draftTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID),
                    originalTransactionID: draftTransaction?.comment?.originalTransactionID ?? String(CONST.DEFAULT_NUMBER_ID),
                    splitExpenses,
                    splitExpensesTotal: draftTransaction?.comment?.splitExpensesTotal ?? 0,
                },
                searchContext: {
                    currentSearchHash: isSearchBackPath ? currentSearchHash : undefined,
                    currentSearchQueryJSON: isSearchBackPath ? currentSearchQueryJSON : undefined,
                    activeGroupSearchHashes,
                    clearSelectedTransactions,
                },
                policyCategories,
                policy: expenseReportPolicy,
                policyRecentlyUsedCategories,
                iouReport,
                firstIOU: iouActions.at(0),
                extraIOUActions: iouActions.slice(1),
                isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                currentUserPersonalDetails,
                transactionViolations,
                policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
                quickAction,
                personalDetails,
                transactionReport: draftTransactionReport,
                expenseReport,
                isOffline,
                delegateAccountID,
                isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                formatPhoneNumber,
                rules,
                accountIDToName,
                personalDetailsByLogins: getPersonalDetailsByLogin(),
            });
        });
    };

    const onSplitExpenseValueChange = (id: string, value: number, mode: ValueOf<typeof CONST.TAB.SPLIT>) => {
        if (mode === CONST.TAB.SPLIT.AMOUNT || mode === CONST.TAB.SPLIT.DATE) {
            const amountInCents = convertToBackendAmount(value);
            updateSplitExpenseAmountField(
                draftTransaction,
                id,
                amountInCents,
                effectivePolicy,
                isDraftSelfDMContext,
                personalPolicy?.outputCurrency,
                getCurrencySymbol,
                getCurrencyDecimals,
                allPolicies,
                frozenSplitsContext,
            );
        } else {
            const amountInCents = calculateSplitAmountFromPercentage(transactionDetailsAmount, value);
            updateSplitExpenseAmountField(
                draftTransaction,
                id,
                amountInCents,
                effectivePolicy,
                isDraftSelfDMContext,
                personalPolicy?.outputCurrency,
                getCurrencySymbol,
                getCurrencyDecimals,
                allPolicies,
                frozenSplitsContext,
            );
        }
    };

    const getTranslatedText = (item: TranslationPathOrText) => (item.translationPath ? translate(item.translationPath) : (item.text ?? ''));

    const dotSeparator: TranslationPathOrText = {text: ` ${CONST.DOT_SEPARATOR} `};
    const transactionTypeTranslationPath = {translationPath: getExpenseTypeTranslationKey(getTransactionType(transaction))};
    const splitExpensesArray = draftTransaction?.comment?.splitExpenses ?? [];

    const splitAmounts = splitExpensesArray.map((item) => Number(item.amount ?? 0));
    const adjustedPercentages = calculateSplitPercentagesFromAmounts(splitAmounts, transactionDetailsAmount);

    const options: SplitListItemType[] = splitExpensesArray.map((item, index): SplitListItemType => {
        const previewHeaderText: TranslationPathOrText[] = [transactionTypeTranslationPath];
        const currentTransaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${item?.transactionID}`];
        const currentItemReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${currentTransaction?.reportID}`];
        const isApproved = isReportApproved({report: currentItemReport});
        const isSettled = isSettledReportUtils(currentItemReport?.reportID);
        const percentage = adjustedPercentages.at(index) ?? 0;

        const date = DateUtils.formatToMonthDayWithOptionalYearInUTC(item.created, dateFnsLocale);
        previewHeaderText.unshift({text: date}, dotSeparator);

        if (isApproved) {
            previewHeaderText.push(dotSeparator, {text: translate('iou.approved')});
        } else if (isSettled) {
            previewHeaderText.push(dotSeparator, {text: translate('iou.settledExpensify')});
        }

        const headerText = previewHeaderText.reduce((text, currentKey) => {
            return `${text}${getTranslatedText(currentKey)}`;
        }, '');

        return {
            ...item,
            headerText,
            originalAmount: transactionDetailsAmount,
            amount: Number(item.amount),
            merchant: item?.merchant ?? '',
            currency: draftTransaction?.currency ?? CONST.CURRENCY.USD,
            transactionID: item?.transactionID ?? CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
            currencySymbol,
            mode: CONST.TAB.SPLIT.AMOUNT,
            percentage,
            onSplitExpenseValueChange,
            isSelected: splitExpenseTransactionID === item.transactionID,
            keyForList: item?.transactionID,
            isEditable: !frozenSplitTransactionIDs.has(item.transactionID),
        };
    });

    const warningMessage = computeSplitWarningMessage({
        splitExpenses,
        transactionDetailsAmount,
        currency: transactionDetails?.currency ?? CONST.CURRENCY.USD,
        translate,
        convertToDisplayString,
    });

    const footerContent = (
        <View style={[styles.ph5, styles.pb5]}>
            {(!!errorMessage || !!warningMessage) && (
                <FormHelpMessage
                    style={[styles.ph1, styles.mb2]}
                    isError={!!errorMessage}
                    isInfo={!errorMessage && !!warningMessage}
                    message={errorMessage || warningMessage}
                />
            )}
            <Button
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.LARGE}
                style={[styles.w100]}
                onPress={onSaveSplitExpense}
                isLoading={isSaving}
                sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.SAVE_BUTTON}
            >
                <Button.KeyboardShortcut enterKeyEventListenerPriority={1} />
                <Button.Text>{translate('common.save')}</Button.Text>
            </Button>
        </View>
    );

    const listFooterContent = (
        <>
            <View style={[styles.w100, styles.flexColumn, styles.mt1, shouldUseNarrowLayout && styles.mb3]}>
                <MenuItem.Root
                    onPress={callIfAuthenticated(onAddSplitExpense, session)}
                    style={[styles.ph4]}
                    sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.ADD_SPLIT_BUTTON}
                >
                    <MenuItem.Row>
                        <MenuItem.Leading>
                            <MenuItem.Icon src={icons.Plus} />
                        </MenuItem.Leading>
                        <MenuItem.Content>
                            <MenuItem.Title>{translate('iou.addSplit')}</MenuItem.Title>
                        </MenuItem.Content>
                    </MenuItem.Row>
                </MenuItem.Root>
                {isInitialSplit && (
                    <MenuItem.Root
                        onPress={callIfAuthenticated(onMakeSplitsEven, session)}
                        style={[styles.ph4]}
                        sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.MAKE_SPLITS_EVEN_BUTTON}
                    >
                        <MenuItem.Row>
                            <MenuItem.Leading>
                                <MenuItem.Icon src={icons.ArrowsLeftRight} />
                            </MenuItem.Leading>
                            <MenuItem.Content>
                                <MenuItem.Title>{translate('iou.makeSplitsEven')}</MenuItem.Title>
                            </MenuItem.Content>
                        </MenuItem.Row>
                    </MenuItem.Root>
                )}
            </View>
            {isInLandscapeMode && footerContent}
        </>
    );

    const splitStartDate = draftTransaction?.comment?.splitsStartDate;
    const splitEndDate = draftTransaction?.comment?.splitsEndDate;
    const splitDatesTitle = DateUtils.getFormattedSplitDateRange(translate, splitStartDate, splitEndDate, dateFnsLocale);

    const handleDatePress = () => {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_SPLIT_EXPENSE_CREATE_DATE_RANGE.path));
    };

    const headerDateContent = (
        <View style={styles.pb3}>
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.SPLIT_DATES_FIELD}
                name={translate('iou.splitDates')}
                value={splitDatesTitle}
                numberOfLinesValue={2}
                onPress={handleDatePress}
            />
        </View>
    );

    const initiallyFocusedOptionKey = options.find((option) => option.transactionID === splitExpenseTransactionID)?.keyForList;

    let headerTitle = translate('iou.split');
    if (Number(splitExpenseTransactionID)) {
        headerTitle = translate('iou.editSplits');
    } else if (isPercentageMode) {
        headerTitle = translate('iou.splitByPercentage');
    } else if (isDateMode) {
        headerTitle = translate('iou.splitByDate');
    }

    const onSelectRow = (item: SplitListItemType) => {
        if (!item.isEditable) {
            showConfirmModal({
                title: translate('iou.splitExpenseCannotBeEditedModalTitle'),
                prompt: translate('iou.splitExpenseCannotBeEditedModalDescription'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }
        KeyboardUtils.dismiss({
            afterTransition: () => {
                initDraftSplitExpenseDataForEdit(draftTransaction, transaction, item.transactionID, item.reportID ?? reportID);
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.SPLIT_EXPENSE_EDIT.getRoute(item.reportID ?? reportID, item.transactionID)));
            },
        });
    };

    const collapsibleHeaderOffset = isInitialSplit ? TAB_NAVIGATOR_HEIGHT_LANDSCAPE : 0;

    return (
        <ScreenWrapper
            testID="SplitExpensePage"
            shouldEnableMaxHeight={canUseTouchScreen()}
            shouldDismissKeyboardBeforeClose={false}
        >
            <FullPageNotFoundView shouldShow={!reportID || isEmptyObject(draftTransaction) || !isSplitAvailable}>
                <View style={styles.flex1}>
                    <CollapsibleHeaderOnKeyboard collapsibleHeaderOffset={collapsibleHeaderOffset}>
                        <HeaderWithBackButtonAndTitle
                            title={headerTitle}
                            subtitle={translate('iou.splitExpenseSubtitle', convertToDisplayString(transactionDetailsAmount, transactionDetails?.currency), draftTransaction?.merchant ?? '')}
                            onBackButtonPress={() => Navigation.goBack(backPath)}
                        />
                    </CollapsibleHeaderOnKeyboard>

                    {isInitialSplit ? (
                        <View style={styles.flex1}>
                            <OnyxTabNavigator
                                id={CONST.TAB.SPLIT_EXPENSE_TAB_TYPE}
                                defaultSelectedTab={CONST.TAB.SPLIT.AMOUNT}
                                tabBar={TabSelector}
                            >
                                <TopTab.Screen name={CONST.TAB.SPLIT.AMOUNT}>
                                    {() => (
                                        <TabScreenWithFocusTrapWrapper>
                                            <View style={styles.flex1}>
                                                <SplitList
                                                    data={options}
                                                    initiallyFocusedOptionKey={initiallyFocusedOptionKey ?? undefined}
                                                    onSelectRow={onSelectRow}
                                                    listFooterContent={listFooterContent}
                                                    mode={CONST.TAB.SPLIT.AMOUNT}
                                                />
                                                {!isInLandscapeMode && footerContent}
                                            </View>
                                        </TabScreenWithFocusTrapWrapper>
                                    )}
                                </TopTab.Screen>
                                <TopTab.Screen name={CONST.TAB.SPLIT.PERCENTAGE}>
                                    {() => (
                                        <TabScreenWithFocusTrapWrapper>
                                            <View style={styles.flex1}>
                                                <SplitList
                                                    data={options}
                                                    initiallyFocusedOptionKey={initiallyFocusedOptionKey ?? undefined}
                                                    onSelectRow={onSelectRow}
                                                    listFooterContent={listFooterContent}
                                                    mode={CONST.TAB.SPLIT.PERCENTAGE}
                                                />
                                                {!isInLandscapeMode && footerContent}
                                            </View>
                                        </TabScreenWithFocusTrapWrapper>
                                    )}
                                </TopTab.Screen>
                                <TopTab.Screen name={CONST.TAB.SPLIT.DATE}>
                                    {() => (
                                        <TabScreenWithFocusTrapWrapper>
                                            <View style={styles.flex1}>
                                                {!isInLandscapeMode && headerDateContent}
                                                <SplitList
                                                    data={options}
                                                    initiallyFocusedOptionKey={initiallyFocusedOptionKey ?? undefined}
                                                    onSelectRow={onSelectRow}
                                                    listHeaderContent={isInLandscapeMode ? headerDateContent : undefined}
                                                    listFooterContent={listFooterContent}
                                                    mode={CONST.TAB.SPLIT.DATE}
                                                />
                                                {!isInLandscapeMode && footerContent}
                                            </View>
                                        </TabScreenWithFocusTrapWrapper>
                                    )}
                                </TopTab.Screen>
                            </OnyxTabNavigator>
                        </View>
                    ) : (
                        <View style={styles.flex1}>
                            <SplitList
                                data={options}
                                initiallyFocusedOptionKey={initiallyFocusedOptionKey ?? undefined}
                                onSelectRow={onSelectRow}
                                listFooterContent={listFooterContent}
                                mode={CONST.TAB.SPLIT.AMOUNT}
                            />
                            {!isInLandscapeMode && footerContent}
                        </View>
                    )}
                </View>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default DynamicSplitExpensePage;
