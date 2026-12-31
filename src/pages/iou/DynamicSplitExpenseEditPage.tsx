import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemFieldHTML from '@components/MenuItem/presets/MenuItemFieldHTML';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import {useSearchResultsContext} from '@components/Search/SearchContext';
import Switch from '@components/Switch';
import Text from '@components/Text';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useAllTransactions from '@hooks/useAllTransactions';
import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useFrozenSplitTransactionIDs from '@hooks/useFrozenSplitTransactionIDs';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import usePrevious from '@hooks/usePrevious';
import {useReportName} from '@hooks/useReportNames';
import useReportOrReportDraft from '@hooks/useReportOrReportDraft';
import useSplitEffectivePolicy from '@hooks/useSplitEffectivePolicy';
import useSubmittedAndForwardedReportActions from '@hooks/useSubmittedAndForwardedReportActions';
import useThemeStyles from '@hooks/useThemeStyles';
import type {ViolationField} from '@hooks/useViolations';

import {initDraftSplitExpenseDataForEdit, removeSplitExpenseField, updateSplitExpenseDraftField, updateSplitExpenseField} from '@libs/actions/IOU/SplitExpenseItems';
import {openPolicyCategoriesPage} from '@libs/actions/Policy/Category';
import {openPolicyTagsPage} from '@libs/actions/Policy/Tag';
import {getDecodedLeafCategoryName, isCategoryDescriptionRequired, isCategoryMissing} from '@libs/CategoryUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isBillableEnabledOnPolicy} from '@libs/MoneyRequestReportUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {RightModalNavigatorParamList} from '@libs/Navigation/types';
import {hasEnabledOptions} from '@libs/OptionsListUtils';
import Parser from '@libs/Parser';
import {
    arePolicyRulesEnabled,
    canShowReimbursableToggleForPolicy,
    getDistanceRateCustomUnitRate,
    getTagLists,
    hasAnyPaidPolicy,
    isGroupPolicyByType,
    isTaxTrackingEnabled,
} from '@libs/PolicyUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {isSplitAction} from '@libs/ReportSecondaryActionUtils';
import type {TransactionDetails} from '@libs/ReportUtils';
import {getParsedComment, getReportOrDraftReport, getTransactionDetails, isSelfDM} from '@libs/ReportUtils';
import {getTagVisibility, hasEnabledTags} from '@libs/TagsOptionsListUtils';
import startOpenCategoryPickerSpan from '@libs/telemetry/startOpenCategoryPickerSpan';
import {
    getDistanceInMeters,
    getRateID,
    getTag,
    getTagForDisplay,
    getTaxName,
    isCardTransactionReimbursableEditable,
    isDistanceRequest,
    isManagedCardTransaction,
    isManualDistanceRequest,
    isOdometerDistanceRequest,
    isPerDiemRequest,
    isTimeRequest,
} from '@libs/TransactionUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {personalDetailsLoginSelector} from '@src/selectors/PersonalDetails';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import {policyTypeSelector} from '@selectors/Policy';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect} from 'react';
import {View} from 'react-native';

type DynamicSplitExpenseEditPageProps = PlatformStackScreenProps<RightModalNavigatorParamList, typeof SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_EDIT>;

type SplitToggleRowProps = {
    label: string;
    sentryLabel: SentryLabel;
    isOn: boolean;
    onToggle: (value: boolean) => void;
};

function SplitToggleRow({label, sentryLabel, isOn, onToggle}: SplitToggleRowProps) {
    const styles = useThemeStyles();
    return (
        <View style={[styles.flexRow, styles.optionRow, styles.justifyContentBetween, styles.alignItemsCenter, styles.mh5]}>
            <Text>{label}</Text>
            <Switch
                accessibilityLabel={label}
                sentryLabel={sentryLabel}
                isOn={isOn}
                onToggle={onToggle}
            />
        </View>
    );
}

function DynamicSplitExpenseEditPage({route}: DynamicSplitExpenseEditPageProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const {translate, toLocaleDigit} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const {convertToDisplayString, getCurrencySymbol, getCurrencyDecimals} = useCurrencyListActions();
    const {currentSearchResults} = useSearchResultsContext();

    const {reportID, originalTransactionID: transactionID, editSplitExpenseTransactionID: splitExpenseTransactionID = ''} = route.params;
    const backTo = useDynamicBackPath(DYNAMIC_ROUTES.SPLIT_EXPENSE_EDIT.path);

    const [splitExpenseDraftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`);
    const [originalTransactionDraft] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${splitExpenseDraftTransaction?.comment?.originalTransactionID}`);
    const accountIDToName = useMentionedAccountIDToNameMap(splitExpenseDraftTransaction?.comment?.comment ?? '');

    const allTransactions = useAllTransactions();

    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);

    const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`];
    const originalTransaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transaction?.comment?.originalTransactionID)}`];

    const report = useReportOrReportDraft(reportID);
    const parentReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`];
    const currentReport = report ?? currentSearchResults?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`];
    const [currentReportOwnerLogin] = useAllPersonalDetails(personalDetailsLoginSelector(currentReport?.ownerAccountID));
    const [currentReportManagerLogin] = useAllPersonalDetails(personalDetailsLoginSelector(currentReport?.managerID));
    const currentReportSubmittedAndForwardedActions = useSubmittedAndForwardedReportActions(currentReport?.reportID);

    const personalPolicy = usePersonalPolicy();
    const effectivePolicy = useSplitEffectivePolicy(currentReport, splitExpenseDraftTransaction, transaction);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [personalDetails] = useAllPersonalDetails();

    // Detect selfDM splits whose source workspace is gone: nothing for the Rate step to render.
    const hasAnyPaidWorkspace = hasAnyPaidPolicy(allPolicies ?? {});
    const {policyForMovingExpenses, shouldSelectPolicy, shouldNavigateToUpgradePath} = usePolicyForMovingExpenses();

    const effectivePolicyID = effectivePolicy?.id;

    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${effectivePolicyID}`);

    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${effectivePolicyID}`);
    const {login, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();

    const fetchData = () => {
        if (!policyCategories) {
            openPolicyCategoriesPage(effectivePolicyID ?? String(CONST.DEFAULT_NUMBER_ID));
        }
        if (!policyTags) {
            openPolicyTagsPage(effectivePolicyID ?? String(CONST.DEFAULT_NUMBER_ID));
        }
    };

    // Fetch categories and tags on mount to ensure the screen has the latest data,
    // especially when the edit-split flow is opened from the search screen where these
    // values are not fetched initially.
    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const [draftTransactionWithSplitExpenses] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
    const splitExpensesList = draftTransactionWithSplitExpenses?.comment?.splitExpenses;

    const splitExpenseItem = splitExpensesList?.find((item) => item.transactionID === splitExpenseTransactionID);
    const originalSign = (splitExpenseItem?.amount ?? 0) < 0 ? -1 : 1;

    const frozenSplitTransactionIDs = useFrozenSplitTransactionIDs({
        splitExpenses: splitExpensesList ?? [],
        allTransactions,
        allReports,
        fallbackReport: report,
        searchResultsData: currentSearchResults?.data,
        originalTransaction,
        currentUserLogin: login ?? '',
        currentUserAccountID,
        rules,
        personalDetails,
        allPolicies,
        parentReport,
    });
    const frozenSplitsContext = {frozenSplitTransactionIDs, searchResultsData: currentSearchResults?.data};

    // Card and per diem require exact sum: hide Remove when every other split is frozen.
    const requiresExactSum = isManagedCardTransaction(transaction) || isPerDiemRequest(transaction);
    const otherSplitExpenses = splitExpensesList?.filter((item) => item.transactionID !== splitExpenseTransactionID) ?? [];
    const canRemoveSplit = !requiresExactSum || otherSplitExpenses.some((item) => !frozenSplitTransactionIDs.has(item.transactionID));

    // The draft here is the unsaved split transaction, not a REPORT_DRAFT entry: its report is the expense report being split.
    const draftTransactionReport = getReportOrDraftReport({reportID: splitExpenseDraftTransaction?.reportID, reportDraft: {}});
    const isSelfDMSplit = isSelfDM(draftTransactionReport);
    const isExpenseUnreported = isSelfDMSplit;
    const [draftTransactionPolicyType] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${draftTransactionReport?.policyID}`, {
        selector: policyTypeSelector,
    });
    const isPolicyExpenseChat = isGroupPolicyByType(draftTransactionPolicyType);
    const derivedCurrentReportName = useReportName(currentReport?.reportID);

    const originalTransactionCategory = transaction?.category ?? '';
    const originalTransactionTag = transaction?.tag ?? '';

    const transactionTag = getTag(splitExpenseDraftTransaction);
    const policyTagLists = getTagLists(policyTags);

    // Mirror MoneyRequestView's `shouldShowTag`, plus always surface the row when the original
    // (parent) transaction carried a tag, for the same reason as `shouldShowCategory` below: workspace
    // deletion leaves the gate flags false, but the preserved tag should still be re-selectable.
    const shouldShowTags = !!originalTransactionTag || ((isPolicyExpenseChat || isExpenseUnreported) && !!(transactionTag || hasEnabledTags(policyTagLists)));
    const tagVisibility = getTagVisibility({
        shouldShowTags,
        policy: effectivePolicy,
        policyTags,
        transaction: splitExpenseDraftTransaction,
    });

    const previousTagVisibility = usePrevious(tagVisibility);

    const splitExpenseDraftTransactionDetails: Partial<TransactionDetails> = getTransactionDetails(splitExpenseDraftTransaction) ?? {};
    const currentDescription = getParsedComment(Parser.htmlToMarkdown(splitExpenseDraftTransactionDetails?.comment ?? '', {accountIDToName}));

    const transactionCategory = splitExpenseDraftTransactionDetails?.category ?? '';
    const categoryForDisplay = isCategoryMissing(transactionCategory) ? '' : transactionCategory;
    const hasOriginalCategory = !!originalTransactionCategory && !isCategoryMissing(originalTransactionCategory);
    const shouldShowCategory =
        hasOriginalCategory ||
        (isPolicyExpenseChat && (!!categoryForDisplay || hasEnabledOptions(policyCategories ?? {}))) ||
        (isExpenseUnreported && (!effectivePolicy || hasEnabledOptions(policyCategories ?? {})));

    const isSplitAvailable =
        report &&
        transaction &&
        isSplitAction({
            report: currentReport,
            reportTransactions: [transaction],
            originalTransaction,
            currentUserLogin: login ?? '',
            currentUserAccountID,
            rules,
            reportOwnerLogin: currentReportOwnerLogin,
            reportManagerLogin: currentReportManagerLogin,
            policy: effectivePolicy,
            parentReport,
            reportActions: currentReportSubmittedAndForwardedActions,
        });

    const isCategoryRequired = !!effectivePolicy?.requiresCategory && !isSelfDMSplit;
    const categoryValue = getDecodedLeafCategoryName(splitExpenseDraftTransactionDetails?.category ?? '');
    const reportName = getReportName(currentReport, derivedCurrentReportName) || parentReport?.reportName;
    const isDescriptionRequired = isCategoryDescriptionRequired(policyCategories, splitExpenseDraftTransactionDetails?.category, arePolicyRulesEnabled(effectivePolicy, policyCategories));

    const isSplitPerDiemRequest = isPerDiemRequest(transaction);
    const isSplitTimeRequest = isTimeRequest(transaction);
    const isTaxEnabled =
        (isPolicyExpenseChat || isExpenseUnreported) &&
        isTaxTrackingEnabled(true, effectivePolicy, isDistanceRequest(splitExpenseDraftTransaction), isSplitPerDiemRequest, isSplitTimeRequest);
    const shouldShowTaxDisabledAlert = !isTaxEnabled && !!splitExpenseDraftTransaction?.taxCode && !isSplitPerDiemRequest && !isSplitTimeRequest;
    const shouldShowTax = isTaxEnabled || shouldShowTaxDisabledAlert;
    const taxRatesDescription = effectivePolicy?.taxRates?.name;
    const taxRateTitle = getTaxName(translate, effectivePolicy, splitExpenseDraftTransaction);

    const showTaxDisabledAlert = () => {
        showConfirmModal({
            title: translate('iou.taxDisabledAlert.title'),
            prompt: translate('iou.taxDisabledAlert.prompt'),
            confirmText: translate('iou.taxDisabledAlert.confirmText'),
            cancelText: translate('common.cancel'),
        }).then(({action}) => {
            if (action !== ModalActions.CONFIRM) {
                return;
            }
            updateSplitExpenseDraftField({taxCode: '', taxValue: '', taxAmount: 0});
        });
    };

    const shouldShowBillable = (isPolicyExpenseChat || isExpenseUnreported) && (!!splitExpenseDraftTransactionDetails?.billable || isBillableEnabledOnPolicy(effectivePolicy));
    const currentReimbursable = splitExpenseDraftTransaction?.reimbursable ?? transaction?.reimbursable;
    // The workspace cash expense rules don't apply to card expenses, which follow their card feed's reimbursable setting instead
    const shouldShowReimbursable =
        (isPolicyExpenseChat || (isExpenseUnreported && !!effectivePolicy)) &&
        (isManagedCardTransaction(transaction) || canShowReimbursableToggleForPolicy(effectivePolicy, currentReimbursable)) &&
        isCardTransactionReimbursableEditable(transaction);

    const isDistance = isDistanceRequest(splitExpenseDraftTransaction);
    const isManualDistance = isManualDistanceRequest(splitExpenseDraftTransaction);
    const isOdometerDistance = isOdometerDistanceRequest(splitExpenseDraftTransaction);
    const {
        unit,
        rate,
        name: rateName,
    } = DistanceRequestUtils.getRate({
        transaction: splitExpenseDraftTransaction,
        policy: effectivePolicy,
        personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
    });
    const distance = getDistanceInMeters(splitExpenseDraftTransaction, unit);
    // A $0 rate's distance * rate is always 0, which would clobber a manually-edited nonzero amount on a split
    // whose distance and rate haven't actually changed in this editing session
    const isUneditedZeroRateSplit =
        rate === 0 &&
        getRateID(splitExpenseDraftTransaction) === splitExpenseItem?.customUnit?.customUnitRateID &&
        splitExpenseDraftTransaction?.comment?.customUnit?.quantity === splitExpenseItem?.customUnit?.quantity;
    const currentAmount =
        isDistance && distance && rate !== undefined && !isUneditedZeroRateSplit
            ? DistanceRequestUtils.getDistanceRequestAmount(distance, unit, rate) * originalSign
            : Math.abs(Number(splitExpenseDraftTransaction?.amount)) * originalSign;
    const distanceToDisplay = DistanceRequestUtils.getDistanceForDisplay(true, distance, unit, translate, false, isManualDistance);
    const currentRateID = getRateID(splitExpenseDraftTransaction);
    const rates = DistanceRequestUtils.getMileageRates(effectivePolicy, false, currentRateID);

    const currency = splitExpenseDraftTransactionDetails.currency ?? CONST.CURRENCY.USD;

    // Compute the header merchant from current distance and rate when available,
    // so that a stale stored merchant (e.g. "Pending..." set before the MAP route was calculated)
    // does not appear in the title. Falls back to the stored merchant otherwise.
    const merchantToDisplay =
        isDistance && distance && rate !== undefined && unit
            ? DistanceRequestUtils.getDistanceMerchant(true, distance, unit, rate, currency, translate, toLocaleDigit, getCurrencySymbol, true)
            : (splitExpenseDraftTransactionDetails?.merchant ?? '');

    const isP2PRate = currentRateID === CONST.CUSTOM_UNITS.FAKE_P2P_ID;
    const rawPolicyRate = !isP2PRate && currentRateID && effectivePolicy ? getDistanceRateCustomUnitRate(effectivePolicy, currentRateID) : undefined;
    const isRateBroken =
        isDistance &&
        !isP2PRate &&
        (!rates[currentRateID] || rate === undefined || rawPolicyRate?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || rawPolicyRate?.enabled === false);
    const policyWithAvailableRates = effectivePolicy ?? policyForMovingExpenses;
    const hasAvailableEnabledRates = Object.keys(DistanceRequestUtils.getMileageRates(policyWithAvailableRates)).length > 0;

    // `shouldSelectPolicy` means rates exist across workspaces but none is resolved yet — keep it flagged out-of-policy.
    const isCustomUnitOutOfPolicy = isSelfDMSplit
        ? isRateBroken || (isDistance && isP2PRate && (hasAvailableEnabledRates || shouldSelectPolicy))
        : !rates[currentRateID] || (isDistance && rate === undefined);
    const rateToDisplay = DistanceRequestUtils.getRateForExpenseDisplay(rateName, isCustomUnitOutOfPolicy, unit, rate, currency, translate, toLocaleDigit, getCurrencySymbol, isOffline);

    const getErrorForField = (field: ViolationField) => {
        if (isCustomUnitOutOfPolicy && field === 'customUnitRateID') {
            return translate('violations.customUnitOutOfPolicy');
        }

        return '';
    };

    const isRateInteractive = !isSelfDMSplit || isRateBroken || hasAvailableEnabledRates || !hasAnyPaidWorkspace || shouldSelectPolicy;
    const rateErrorText = getErrorForField('customUnitRateID');

    const distanceRequestFields = isDistance ? (
        <>
            <MenuItemField
                sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.EDIT_DISTANCE_FIELD}
                name={translate('common.distance')}
                value={distanceToDisplay}
                onPress={() => {
                    if (isOdometerDistance) {
                        Navigation.navigate(
                            ROUTES.MONEY_REQUEST_STEP_DISTANCE_ODOMETER.getRoute(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.SPLIT_EXPENSE, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID),
                        );
                        return;
                    }

                    if (isManualDistance) {
                        Navigation.navigate(
                            createDynamicRoute(
                                DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DISTANCE_MANUAL.getRoute(
                                    CONST.IOU.ACTION.EDIT,
                                    CONST.IOU.TYPE.SPLIT_EXPENSE,
                                    CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                                    reportID,
                                ),
                            ),
                        );
                        return;
                    }

                    initDraftSplitExpenseDataForEdit(
                        originalTransactionDraft,
                        allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionDraft?.comment?.originalTransactionID}`],
                        splitExpenseTransactionID,
                        reportID,
                        CONST.IOU.OPTIMISTIC_DISTANCE_SPLIT_TRANSACTION_ID,
                    );
                    Navigation.navigate(
                        createDynamicRoute(
                            DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DISTANCE.getRoute(
                                CONST.IOU.ACTION.EDIT,
                                CONST.IOU.TYPE.SPLIT_EXPENSE,
                                CONST.IOU.OPTIMISTIC_DISTANCE_SPLIT_TRANSACTION_ID,
                                reportID,
                            ),
                        ),
                    );
                }}
            />
            <MenuItem.Root
                sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.EDIT_RATE_FIELD}
                onPress={
                    isRateInteractive
                        ? callIfAuthenticated(() => {
                              const rateRoute = createDynamicRoute(
                                  DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DISTANCE_RATE.getRoute(
                                      CONST.IOU.ACTION.EDIT,
                                      CONST.IOU.TYPE.SPLIT_EXPENSE,
                                      CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                                      reportID,
                                  ),
                              );

                              // SelfDM split whose source workspace is gone and user has no other paid workspace:
                              // mirror the selfDM track-expense Rate flow (MoneyRequestView) and route through the
                              // IOU-level upgrade screen so the user can create a workspace, then a distance rate.
                              // Use OPTIMISTIC_TRANSACTION_ID so the post-upgrade hop back into the rate step picks
                              // up the same SPLIT_TRANSACTION_DRAFT this screen reads from (see line 57 above).
                              if (isSelfDMSplit && !effectivePolicy && !hasAnyPaidWorkspace && reportID) {
                                  Navigation.navigate(
                                      createDynamicRoute(
                                          DYNAMIC_ROUTES.MONEY_REQUEST_UPGRADE.getRoute({
                                              action: CONST.IOU.ACTION.EDIT,
                                              iouType: CONST.IOU.TYPE.SPLIT_EXPENSE,
                                              transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                                              reportID,
                                              upgradePath: CONST.UPGRADE_PATHS.DISTANCE_RATES,
                                          }),
                                      ),
                                  );
                                  return;
                              }

                              // SelfDM split with paid workspaces but none is default/active paid (e.g. personal
                              // is the active policy): open the workspace selector first — same UX as the parent
                              // self-DM expense's Rate field in MoneyRequestView and the Category branch below.
                              if (!effectivePolicy && shouldSelectPolicy) {
                                  Navigation.navigate(ROUTES.SET_DEFAULT_WORKSPACE.getRoute(rateRoute));
                                  return;
                              }

                              Navigation.navigate(rateRoute);
                          }, session)
                        : undefined
                }
            >
                <MenuItemField.Row
                    name={translate('common.rate')}
                    value={rateToDisplay}
                >
                    {!!rateErrorText && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                    {isRateInteractive && <MenuItem.Chevron />}
                </MenuItemField.Row>
                {!!rateErrorText && (
                    <MenuItem.HelpText
                        isError
                        message={rateErrorText}
                    />
                )}
            </MenuItem.Root>
        </>
    ) : null;

    return (
        <ScreenWrapper testID="DynamicSplitExpenseEditPage">
            <FullPageNotFoundView shouldShow={!reportID || isEmptyObject(splitExpenseDraftTransaction) || !isSplitAvailable}>
                <View style={[styles.flex1]}>
                    <HeaderWithBackButtonAndTitle
                        title={translate('iou.splitExpenseEditTitle', convertToDisplayString(currentAmount, splitExpenseDraftTransactionDetails?.currency), merchantToDisplay)}
                        onBackButtonPress={() => Navigation.goBack(backTo)}
                    />
                    <ScrollView>
                        <MenuItemFieldHTML
                            sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.EDIT_DESCRIPTION_FIELD}
                            key={translate('common.description')}
                            name={translate('common.description')}
                            value={currentDescription}
                            onPress={() => {
                                Navigation.navigate(
                                    createDynamicRoute(
                                        DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DESCRIPTION.getRoute(
                                            CONST.IOU.ACTION.EDIT,
                                            CONST.IOU.TYPE.SPLIT_EXPENSE,
                                            CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                                            reportID,
                                        ),
                                    ),
                                );
                            }}
                        >
                            {!currentDescription && isDescriptionRequired && <MenuItem.RightLabel>{translate('common.required')}</MenuItem.RightLabel>}
                        </MenuItemFieldHTML>
                        {distanceRequestFields}
                        {shouldShowCategory && (
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.EDIT_CATEGORY_FIELD}
                                key={translate('common.category')}
                                name={translate('common.category')}
                                value={categoryValue}
                                numberOfLinesValue={2}
                                onPress={() => {
                                    const categoryRoute = createDynamicRoute(
                                        DYNAMIC_ROUTES.MONEY_REQUEST_STEP_CATEGORY.getRoute({
                                            action: CONST.IOU.ACTION.EDIT,
                                            iouType: CONST.IOU.TYPE.SPLIT_EXPENSE,
                                            transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                                            reportID,
                                        }),
                                    );
                                    if (shouldNavigateToUpgradePath) {
                                        Navigation.navigate(
                                            createDynamicRoute(
                                                DYNAMIC_ROUTES.MONEY_REQUEST_UPGRADE.getRoute({
                                                    action: CONST.IOU.ACTION.EDIT,
                                                    iouType: CONST.IOU.TYPE.SPLIT_EXPENSE,
                                                    transactionID: CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                                                    reportID,
                                                    upgradePath: CONST.UPGRADE_PATHS.CATEGORIES,
                                                    upgradeBackTo: categoryRoute,
                                                }),
                                            ),
                                        );
                                        return;
                                    }
                                    if (!effectivePolicy && shouldSelectPolicy) {
                                        Navigation.navigate(ROUTES.SET_DEFAULT_WORKSPACE.getRoute(categoryRoute));
                                        return;
                                    }
                                    startOpenCategoryPickerSpan();
                                    Navigation.navigate(categoryRoute);
                                }}
                            >
                                {!categoryValue && isCategoryRequired && <MenuItem.RightLabel>{translate('common.required')}</MenuItem.RightLabel>}
                            </MenuItemField>
                        )}
                        {shouldShowTags &&
                            policyTagLists.map(({name}, index) => {
                                const tagVisibilityItem = tagVisibility.at(index);
                                const shouldShow = tagVisibilityItem?.shouldShow ?? false;
                                const isTagRequired = tagVisibilityItem?.isTagRequired ?? false;
                                const prevShouldShow = previousTagVisibility.at(index)?.shouldShow ?? false;

                                if (!shouldShow) {
                                    return null;
                                }

                                const tagForDisplay = getTagForDisplay(splitExpenseDraftTransaction, index);

                                return (
                                    <MenuItem.Highlight
                                        key={name}
                                        isHighlighted={!tagForDisplay && !prevShouldShow}
                                    >
                                        <MenuItemField
                                            sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.EDIT_TAG_FIELD}
                                            name={name}
                                            value={tagForDisplay}
                                            numberOfLinesValue={2}
                                            onPress={() => {
                                                Navigation.navigate(
                                                    createDynamicRoute(
                                                        DYNAMIC_ROUTES.MONEY_REQUEST_STEP_TAG.getRoute(
                                                            CONST.IOU.ACTION.EDIT,
                                                            CONST.IOU.TYPE.SPLIT_EXPENSE,
                                                            index,
                                                            CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                                                            reportID,
                                                        ),
                                                    ),
                                                );
                                            }}
                                        >
                                            {isTagRequired && !tagForDisplay && <MenuItem.RightLabel>{translate('common.required')}</MenuItem.RightLabel>}
                                        </MenuItemField>
                                    </MenuItem.Highlight>
                                );
                            })}
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.EDIT_DATE_FIELD}
                            key={translate('common.date')}
                            name={translate('common.date')}
                            value={splitExpenseDraftTransactionDetails?.created}
                            numberOfLinesValue={2}
                            onPress={() => {
                                Navigation.navigate(
                                    createDynamicRoute(
                                        DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DATE.getRoute(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.SPLIT_EXPENSE, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID),
                                    ),
                                );
                            }}
                        />
                        {shouldShowTax && (
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.EDIT_TAX_FIELD}
                                key={translate('common.tax')}
                                name={taxRatesDescription ?? translate('common.tax')}
                                value={taxRateTitle}
                                numberOfLinesValue={2}
                                onPress={() => {
                                    if (shouldShowTaxDisabledAlert) {
                                        showTaxDisabledAlert();
                                        return;
                                    }
                                    Navigation.navigate(
                                        createDynamicRoute(
                                            DYNAMIC_ROUTES.MONEY_REQUEST_STEP_TAX_RATE.getRoute(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.SPLIT, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID),
                                        ),
                                    );
                                }}
                            />
                        )}
                        {shouldShowReimbursable && (
                            <SplitToggleRow
                                label={translate('common.reimbursable')}
                                sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.REIMBURSABLE_SWITCH}
                                isOn={splitExpenseDraftTransaction?.reimbursable ?? true}
                                onToggle={(value) => updateSplitExpenseDraftField({reimbursable: value})}
                            />
                        )}
                        {shouldShowBillable && (
                            <SplitToggleRow
                                label={translate('common.billable')}
                                sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.BILLABLE_SWITCH}
                                isOn={splitExpenseDraftTransaction?.billable ?? false}
                                onToggle={(value) => updateSplitExpenseDraftField({billable: value})}
                            />
                        )}
                        <MenuItemField
                            key={translate('common.report')}
                            name={translate('common.report')}
                            value={reportName}
                            numberOfLinesValue={2}
                        />
                    </ScrollView>
                    <FixedFooter style={styles.mtAuto}>
                        {Number(splitExpensesList?.length) > 1 && canRemoveSplit && (
                            <Button
                                variant={CONST.BUTTON_VARIANT.DANGER}
                                size={CONST.BUTTON_SIZE.LARGE}
                                style={[styles.w100, styles.mb4]}
                                onPress={() => {
                                    removeSplitExpenseField(
                                        draftTransactionWithSplitExpenses,
                                        transaction,
                                        splitExpenseTransactionID,
                                        getCurrencyDecimals,
                                        effectivePolicy,
                                        frozenSplitsContext,
                                    );
                                    Navigation.goBack(backTo);
                                }}
                                sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.REMOVE_SPLIT_BUTTON}
                            >
                                <Button.KeyboardShortcut enterKeyEventListenerPriority={1} />
                                <Button.Text>{translate('iou.removeSplit')}</Button.Text>
                            </Button>
                        )}
                        <Button
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            size={CONST.BUTTON_SIZE.LARGE}
                            style={[styles.w100]}
                            onPress={() => {
                                updateSplitExpenseField(
                                    splitExpenseDraftTransaction,
                                    originalTransactionDraft,
                                    splitExpenseTransactionID,
                                    transaction,
                                    effectivePolicy,
                                    isSelfDMSplit,
                                    personalPolicy?.outputCurrency,
                                    getCurrencySymbol,
                                    allPolicies,
                                    frozenSplitsContext,
                                );
                                Navigation.goBack(backTo);
                            }}
                            sentryLabel={CONST.SENTRY_LABEL.SPLIT_EXPENSE.EDIT_SAVE_BUTTON}
                        >
                            <Button.KeyboardShortcut enterKeyEventListenerPriority={1} />
                            <Button.Text>{translate('common.save')}</Button.Text>
                        </Button>
                    </FixedFooter>
                </View>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default DynamicSplitExpenseEditPage;
