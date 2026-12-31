import type {AmountEditingRef} from '@components/AmountEditingController';
import Button from '@components/Button';
import KeypadAmountEditor from '@components/KeypadAmountEditor';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';
import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';

import useBlockDistanceRequest from '@hooks/useBlockDistanceRequest';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDefaultExpensePolicy from '@hooks/useDefaultExpensePolicy';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useDistanceRateOriginalPolicy from '@hooks/useDistanceRateOriginalPolicy';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useMoneyRequestParticipantsPolicyTags from '@hooks/useMoneyRequestParticipantsPolicyTags';
import useMoneyRequestPolicyTagsForReport from '@hooks/useMoneyRequestPolicyTagsForReport';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import usePolicyForTransaction from '@hooks/usePolicyForTransaction';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useReportAttributes from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSelfDMReport from '@hooks/useSelfDMReport';
import useThemeStyles from '@hooks/useThemeStyles';

import {setMoneyRequestDistance} from '@libs/actions/IOU/MoneyRequest';
import {setDraftSplitTransaction} from '@libs/actions/IOU/Split';
import {updateMoneyRequestDistance} from '@libs/actions/IOU/UpdateMoneyRequest';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import {getStringFieldHasUnsavedChanges} from '@libs/MoneyRequestUtils';
import closeFlowOnReturn from '@libs/Navigation/helpers/closeFlowOnReturn';
import Navigation from '@libs/Navigation/Navigation';
import {rand64, roundToTwoDecimalPlaces} from '@libs/NumberUtils';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {generateReportID, isMoneyRequestReport as isMoneyRequestReportReportUtils, isPolicyExpenseChat as isPolicyExpenseChatUtils} from '@libs/ReportUtils';
import runWithLoading from '@libs/runWithLoading';
import shouldUseDefaultExpensePolicyUtil from '@libs/shouldUseDefaultExpensePolicy';
import {getDistanceInMeters} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {hasSeenTourSelector} from '@src/selectors/Onboarding';
import {personalDetailsLoginSelector} from '@src/selectors/PersonalDetails';
import {reportPreviewActionsSelector} from '@src/selectors/ReportAction';
import {validTransactionDraftIDsSelector} from '@src/selectors/TransactionDraft';
import type Transaction from '@src/types/onyx/Transaction';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import type {OnyxEntry} from 'react-native-onyx';

import {useFocusEffect} from '@react-navigation/native';
import {getReportTransactionsFromCollections} from '@selectors/ReportTransactionsAndViolations';
import React, {useEffect, useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import handleMoneyRequestStepDistanceNavigation from './IOURequestStepDistance/handleMoneyRequestStepDistanceNavigation';
import StepScreenWrapper from './StepScreenWrapper';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type DynamicIOURequestStepDistanceManualProps = WithCurrentUserPersonalDetailsProps &
    WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_MANUAL | typeof SCREENS.MONEY_REQUEST.DISTANCE_CREATE> & {
        transaction: OnyxEntry<Transaction>;
    };

function DynamicIOURequestStepDistanceManual({
    report,
    route: {
        params: {action, iouType, reportID, transactionID, backToReport},
        name,
    },
    transaction,
    currentUserPersonalDetails,
    navigation,
}: DynamicIOURequestStepDistanceManualProps) {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DISTANCE_MANUAL.path);
    // The page is also mounted on the static distance create screen, where there is nothing to go back to within the flow.
    const backTo = name === SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_MANUAL ? backPath : undefined;
    const {translate, formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {isOffline} = useNetwork();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const styles = useThemeStyles();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const {isExtraSmallScreenHeight} = useResponsiveLayout();

    const isArchived = useReportIsArchived(report?.reportID);
    const selfDMReport = useSelfDMReport();
    const {policy} = usePolicyForTransaction({
        reportPolicyID: report?.policyID,
        action,
        iouType,
        transaction,
    });
    const personalPolicy = usePersonalPolicy();
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const {policyForMovingExpenses} = usePolicyForMovingExpenses();
    const reportAttributesDerived = useReportAttributes();

    const [selectedTab] = useOnyx(`${ONYXKEYS.COLLECTION.SELECTED_TAB}${CONST.TAB.DISTANCE_REQUEST_TYPE}`);
    const distanceOriginalPolicy = useDistanceRateOriginalPolicy(transaction?.comment?.customUnit?.customUnitRateID);
    const [personalDetails] = useAllPersonalDetails();
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [skipConfirmation] = useOnyx(`${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${transactionID}`);
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`);
    const [reportPolicyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(report?.policyID)}`);
    const [iouReportOwnerLogin] = useAllPersonalDetails(personalDetailsLoginSelector(parentReport?.ownerAccountID));
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const reportIDToCheck = isMoneyRequestReportReportUtils(report) ? report?.chatReportID : report?.reportID;
    const [reportDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportIDToCheck}`);
    const [chatReportPreviewActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportIDToCheck}`, {selector: reportPreviewActionsSelector});
    const textInput = useRef<BaseTextInputRef | null>(null);
    const numberFormRef = useRef<AmountEditingRef>(null);
    const focusTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const [formError, setFormError] = useState<string>('');

    const isEditing = action === CONST.IOU.ACTION.EDIT;
    const isEditingSplit = (iouType === CONST.IOU.TYPE.SPLIT || iouType === CONST.IOU.TYPE.SPLIT_EXPENSE) && isEditing;
    const isCreatingNewRequest = !backTo && !isEditing;
    const isTransactionDraft = shouldUseTransactionDraft(action, iouType);
    const currentUserAccountIDParam = currentUserPersonalDetails.accountID;
    const currentUserEmailParam = currentUserPersonalDetails.login ?? '';
    const delegateAccountID = useDelegateAccountID();
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);

    const shouldUseDefaultExpensePolicy = shouldUseDefaultExpensePolicyUtil(
        iouType,
        defaultExpensePolicy,
        amountOwed,
        userBillingGracePeriodEnds,
        ownerBillingGracePeriodEnd,
        currentUserAccountIDParam,
    );
    const shouldAutoReportToDefaultWorkspace = shouldUseDefaultExpensePolicy && (!!defaultExpensePolicy?.autoReporting || !!personalPolicy?.autoReporting);
    const blockDistanceRequestIfNeeded = useBlockDistanceRequest({
        policyID: report?.policyID ?? (shouldAutoReportToDefaultWorkspace ? defaultExpensePolicy?.id : undefined),
        isManualDistanceRequest: true,
        isEditingExistingDistanceRequest: isEditing,
    });

    // to make sure the correct distance amount and unit will be shown we use distance unit
    // from defaultExpensePolicy or current report's policy instead of from transaction and
    // then we use transaction data (distanceUnit and quantity) for conversions
    const mileageRate = DistanceRequestUtils.getRate({
        transaction,
        policy: shouldUseDefaultExpensePolicy ? defaultExpensePolicy : policy,
        useTransactionDistanceUnit: isEditing,
        personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
    });
    const unit = mileageRate.unit;
    const rate = mileageRate.rate ?? 0;
    const distanceInMeters = getDistanceInMeters(transaction, transaction?.comment?.customUnit?.distanceUnit ? transaction.comment.customUnit.distanceUnit : unit);
    const distance = typeof transaction?.comment?.customUnit?.quantity === 'number' ? roundToTwoDecimalPlaces(DistanceRequestUtils.convertDistanceUnit(distanceInMeters, unit)) : undefined;

    const committedDistance = distance?.toString() ?? '';
    // Mirrors the input so dirtiness compares the current value against the baseline instead of reading a ref
    const [typedDistance, setTypedDistance] = useState(committedDistance);

    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        shouldCloseRHPOnDiscard: action === CONST.IOU.ACTION.CREATE,
        getHasUnsavedChanges: () => getStringFieldHasUnsavedChanges(typedDistance, committedDistance, isCreatingNewRequest),
        onCancel: () => {
            focusTimeoutRef.current = setTimeout(() => textInput.current?.focus(), CONST.ANIMATED_TRANSITION);
        },
    });

    let shouldSkipConfirmation = false;
    if (skipConfirmation && report?.reportID) {
        shouldSkipConfirmation = !(isArchived || isPolicyExpenseChatUtils(report));
    }

    let buttonText: string;
    if (shouldSkipConfirmation) {
        buttonText = translate('iou.createExpense');
    } else {
        buttonText = isCreatingNewRequest ? translate('common.next') : translate('common.save');
    }

    // The transaction can hydrate after this screen mounts, so the mount-time mirror above can be
    // empty while the input already shows the committed distance. Re-seed it here or an untouched
    // screen reads as dirty and prompts on back.
    const [previousSync, setPreviousSync] = useState({selectedTab, committedDistance});
    if (previousSync.selectedTab !== selectedTab || previousSync.committedDistance !== committedDistance) {
        setPreviousSync({selectedTab, committedDistance});
        setTypedDistance(committedDistance);
    }

    // Sync the imperative editor with the React-owned `distance` whenever it or the selected tab changes.
    // This is syncing with an external (imperative) widget, which is a legitimate effect use case.
    useEffect(() => {
        // Skip when the input already shows this value, otherwise the caret jumps to the end. When `committedDistance` becomes
        // '', the editor has already reset itself from `value`, so this skips. The call is still needed for non-empty values,
        // which `value` ignores after mount, and for a tab switch while the committed value stays ''.
        if (numberFormRef.current?.getNumber() === committedDistance) {
            return;
        }
        numberFormRef.current?.updateNumber(committedDistance);
    }, [committedDistance, selectedTab]);

    useFocusEffect(() => {
        focusTimeoutRef.current = setTimeout(() => textInput.current?.focus(), CONST.ANIMATED_TRANSITION);
        return () => {
            if (!focusTimeoutRef.current) {
                return;
            }
            clearTimeout(focusTimeoutRef.current);
        };
    });

    const navigateBack = () => {
        Navigation.goBack(backTo);
    };

    const policyTagList = useMoneyRequestPolicyTagsForReport({report, currentUserAccountID: currentUserAccountIDParam});

    const {participants, participantsPolicyTags} = useMoneyRequestParticipantsPolicyTags({
        dateFnsLocale,
        currentUserAccountID: currentUserAccountIDParam,
        report,
        policy,
        personalDetails,
        conciergeReportID,
        isArchived,
        reportAttributesDerived,
        reportDraft,
        translate,
    });

    const navigateToNextPage = async (amount: string, startWithLoading?: StartWithLoading) => {
        const distanceAsFloat = roundToTwoDecimalPlaces(parseFloat(amount));

        if (action === CONST.IOU.ACTION.EDIT) {
            // In the split flow, when editing we use SPLIT_TRANSACTION_DRAFT to save draft value
            if (isEditingSplit && transaction) {
                const splitDraftTransaction = await Onyx.get(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
                setDraftSplitTransaction(
                    translate,
                    transaction.transactionID,
                    splitDraftTransaction ?? transaction,
                    {distance: distanceAsFloat},
                    getCurrencyDecimals,
                    getCurrencySymbol,
                    policy,
                    personalPolicy?.outputCurrency,
                );
                Navigation.goBack(backTo);
                return;
            }

            const transactionDistanceUnit = transaction?.comment?.customUnit?.distanceUnit;
            const isDistanceChanged = distance !== distanceAsFloat;
            const isDistanceUnitChanged = transactionDistanceUnit && transactionDistanceUnit !== unit;
            const shouldUpdateTransaction = isDistanceChanged || isDistanceUnitChanged;

            if (!shouldUpdateTransaction) {
                Navigation.goBack(backTo);
                return;
            }

            runWithLoading(async () => {
                const [rules, policyCategories, policyTags, reportPolicyTags, introSelected, recentWaypoints, parentReportNameValuePairs, allTransactions, allSavedTransactionViolations] =
                    // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- This RHP step never renders inside a SearchScopeProvider, so useOnyx would read the same live key; a one-shot read in the save handler is enough
                    await Onyx.multiGet([
                        ONYXKEYS.COLLECTION.RULE,
                        `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy?.id}`,
                        `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`,
                        `${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(parentReport?.policyID)}`,
                        ONYXKEYS.NVP_INTRO_SELECTED,
                        ONYXKEYS.NVP_RECENT_WAYPOINTS,
                        `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(parentReport?.reportID)}`,
                        ONYXKEYS.COLLECTION.TRANSACTION,
                        ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
                    ]);
                const iouReportTransactions = getReportTransactionsFromCollections(allTransactions, allSavedTransactionViolations, parentReport?.reportID);
                updateMoneyRequestDistance({
                    translate,
                    isVendorMatchingBetaEnabled,
                    transaction,
                    transactionThreadReport: report,
                    parentReport,
                    iouReportTransactions,
                    iouReportOwnerLogin,
                    distance: distanceAsFloat,
                    // Not required for manual distance request
                    transactionBackup: undefined,
                    policy,
                    distanceOriginalPolicy,
                    policyTagList: policyTags,
                    policyCategories,
                    currentUserAccountIDParam,
                    currentUserEmailParam,
                    isASAPSubmitBetaEnabled,
                    recentWaypoints,
                    delegateAccountID,
                    reportPolicyTags,
                    isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
                    personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                    violations: transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction?.transactionID}`],
                    getCurrencyDecimals,
                    getCurrencySymbol,
                    rules,
                    parentReportNameValuePairs,
                });
                // On a busy device the user can go back before the save runs, and going back again would close the screen they went back to
                if (!navigation.isFocused()) {
                    closeFlowOnReturn(navigation);
                    return;
                }
                Navigation.goBack(backTo);
            }, startWithLoading);
            return;
        }

        const [lastSelectedDistanceRates, quickAction, policyRecentlyUsedCurrencies, recentWaypoints, rules, introSelected, transactionDrafts, onboarding, conciergeChat] =
            await Onyx.multiGet([
                ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES,
                ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
                ONYXKEYS.RECENTLY_USED_CURRENCIES,
                ONYXKEYS.NVP_RECENT_WAYPOINTS,
                ONYXKEYS.COLLECTION.RULE,
                ONYXKEYS.NVP_INTRO_SELECTED,
                ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                ONYXKEYS.NVP_ONBOARDING,
                `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`,
            ]);
        const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);

        setMoneyRequestDistance(transactionID, distanceAsFloat, isTransactionDraft, unit);

        const optimisticTransactionID = rand64();
        const optimisticChatReportID = selfDMReport?.reportID ?? generateReportID();

        handleMoneyRequestStepDistanceNavigation({
            isVendorMatchingBetaEnabled,
            getCurrencyDecimals,
            iouType,
            action,
            report,
            isDraftChatReport: !!reportDraft,
            policy,
            transaction,
            reportID,
            transactionID,
            personalDetails,
            manualDistance: distanceAsFloat,
            currentUserLogin: currentUserEmailParam,
            currentUserAccountID: currentUserAccountIDParam,
            currentUserPersonalDetails,
            currentUserLocalCurrency: currentUserPersonalDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
            backTo,
            backToReport,
            shouldSkipConfirmation,
            defaultExpensePolicy,
            isArchivedExpenseReport: isArchived,
            isAutoReporting: !!personalPolicy?.autoReporting,
            isASAPSubmitBetaEnabled,
            transactionViolations,
            lastSelectedDistanceRates,
            translate,
            quickAction,
            policyRecentlyUsedCurrencies,
            introSelected,
            isOffline,
            selfDMReport,
            policyForMovingExpenses,
            recentWaypoints,
            unit,
            personalOutputCurrency: personalPolicy?.outputCurrency,
            isSelfTourViewed: hasSeenTourSelector(onboarding),
            amountOwed,
            userBillingGracePeriodEnds,
            ownerBillingGracePeriodEnd,
            conciergeChat,
            draftTransactionIDs: validTransactionDraftIDsSelector(transactionDrafts),
            optimisticTransactionID,
            optimisticChatReportID,
            isTrackIntentUser,
            delegateAccountID,
            policyTagList,
            formatPhoneNumber,
            getCurrencySymbol,
            participants,
            participantsPolicyTags,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            chatReportPreviewActions,
            existingTransactionDraft: transactionDrafts?.[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`],
            policyDraft: reportPolicyDraft,
            flowNavigation: shouldSkipConfirmation ? navigation.getParent() : undefined,
        });
    };

    const submitAndNavigateToNextPage = (_event?: PressEvent, startWithLoading?: StartWithLoading) => {
        if (blockDistanceRequestIfNeeded()) {
            return;
        }

        const value = numberFormRef.current?.getNumber() ?? '';

        if (!value.length || parseFloat(value) <= 0) {
            setFormError(translate('iou.error.invalidDistance'));
            return;
        }

        // Validation: Check that distance * rate doesn't exceed the backend's safe amount limit
        if (!DistanceRequestUtils.isDistanceAmountWithinLimit(parseFloat(value), rate)) {
            setFormError(translate('iou.error.distanceAmountTooLargeReduceDistance'));
            return;
        }

        suppressDiscardPrompt();
        if (!isEditing && shouldSkipConfirmation) {
            // This press creates the expense, which is slow. Otherwise Next only opens the confirmation.
            runWithLoading(() => navigateToNextPage(value), startWithLoading);
            return;
        }
        navigateToNextPage(value, startWithLoading);
    };

    return (
        <StepScreenWrapper
            headerTitle={translate('common.distance')}
            onBackButtonPress={navigateBack}
            testID="DynamicIOURequestStepDistanceManual"
            shouldShowNotFoundPage={false}
            shouldShowWrapper={!isCreatingNewRequest}
            includeSafeAreaPaddingBottom
        >
            <KeypadAmountEditor
                ref={numberFormRef}
                value={committedDistance}
                shouldUseDynamicFontSize
                onInputChange={(newDistance) => {
                    setTypedDistance(newDistance);
                    if (!formError) {
                        return;
                    }
                    setFormError('');
                }}
                decimals={CONST.DISTANCE_DECIMAL_PLACES}
                errorText={formError}
                // StepScreenWrapper already applies the bottom safe area around this editor
                addBottomSafeAreaPadding={false}
                footer={
                    <Button
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={isExtraSmallScreenHeight ? CONST.BUTTON_SIZE.MEDIUM : CONST.BUTTON_SIZE.LARGE}
                        style={styles.w100}
                        onPress={submitAndNavigateToNextPage}
                        testID="next-button"
                        sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.DISTANCE_MANUAL_NEXT_BUTTON}
                    >
                        {/* Prevent bubbling on edit amount Page to prevent double page submission when two CTA are stacked. */}
                        <Button.KeyboardShortcut allowBubble={!isEditing} />
                        <Button.Text>{buttonText}</Button.Text>
                    </Button>
                }
            >
                <KeypadAmountEditor.Input
                    ref={textInput}
                    accessibilityLabel={`${translate('common.distance')} (${translate(`common.${unit}`)})`}
                />
                <KeypadAmountEditor.Symbol textStyle={styles.textSupporting}>{unit}</KeypadAmountEditor.Symbol>
            </KeypadAmountEditor>
        </StepScreenWrapper>
    );
}

const DynamicIOURequestStepDistanceManualWithCurrentUserPersonalDetails = withCurrentUserPersonalDetails(DynamicIOURequestStepDistanceManual);

const DynamicIOURequestStepDistanceManualWithWritableReportOrNotFound = withWritableReportOrNotFound(DynamicIOURequestStepDistanceManualWithCurrentUserPersonalDetails, true);

const DynamicIOURequestStepDistanceManualWithFullTransactionOrNotFound = withFullTransactionOrNotFound(DynamicIOURequestStepDistanceManualWithWritableReportOrNotFound);

export default DynamicIOURequestStepDistanceManualWithFullTransactionOrNotFound;
