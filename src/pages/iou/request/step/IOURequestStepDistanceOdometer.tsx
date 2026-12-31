import Button from '@components/Button';
import FormHelpMessage from '@components/FormHelpMessage';
import KeyboardAvoidingView from '@components/KeyboardAvoidingView';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import ReceiptImage from '@components/ReceiptImage';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import TextInput from '@components/TextInput';
import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';
import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';

import useAllTransactionViolations from '@hooks/useAllTransactionViolations';
import useBlockDistanceRequest from '@hooks/useBlockDistanceRequest';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDefaultExpensePolicy from '@hooks/useDefaultExpensePolicy';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useDistanceRateOriginalPolicy from '@hooks/useDistanceRateOriginalPolicy';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePolicy from '@hooks/usePolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useReportAttributes from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRestartOnOdometerImagesFailure from '@hooks/useRestartOnOdometerImagesFailure';
import useSelfDMReport from '@hooks/useSelfDMReport';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {setMoneyRequestDistance} from '@libs/actions/IOU/MoneyRequest';
import {setDraftSplitTransaction} from '@libs/actions/IOU/Split';
import {updateMoneyRequestDistance} from '@libs/actions/IOU/UpdateMoneyRequest';
import {clearOdometerDraft, getOdometerHasUnsavedChanges, removeMoneyRequestOdometerImage, saveOdometerDraft, setMoneyRequestOdometerReading} from '@libs/actions/OdometerTransactionUtils';
import {restoreOriginalTransactionFromBackupWithImageCleanup} from '@libs/actions/TransactionEdit';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import focusComposerWithDelay from '@libs/focusComposerWithDelay';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getPlatform from '@libs/getPlatform';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import Log from '@libs/Log';
import closeFlowOnReturn from '@libs/Navigation/helpers/closeFlowOnReturn';
import Navigation from '@libs/Navigation/Navigation';
import {roundToTwoDecimalPlaces} from '@libs/NumberUtils';
import {getOdometerImageIdentity, getOdometerTotalDistance} from '@libs/OdometerUtils';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {isPolicyExpenseChat as isPolicyExpenseChatUtils} from '@libs/ReportUtils';
import runWithLoading from '@libs/runWithLoading';
import shouldUseDefaultExpensePolicyUtil from '@libs/shouldUseDefaultExpensePolicy';
import {startSpan} from '@libs/telemetry/activeSpans';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {personalDetailsLoginSelector} from '@src/selectors/PersonalDetails';
import type Transaction from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused, useNavigation} from '@react-navigation/native';
import {getReportTransactionsFromCollections} from '@selectors/ReportTransactionsAndViolations';
import lodashIsEmpty from 'lodash/isEmpty';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import useOdometerImageHandlers from './IOURequestStepDistance/hooks/useOdometerImageHandlers';
import useOdometerKeyboardVerticalOffset from './IOURequestStepDistance/hooks/useOdometerKeyboardVerticalOffset';
import useOdometerNavigation from './IOURequestStepDistance/hooks/useOdometerNavigation';
import useOdometerReadingsState from './IOURequestStepDistance/hooks/useOdometerReadingsState';
import useOdometerTransactionBackup from './IOURequestStepDistance/hooks/useOdometerTransactionBackup';
import StepScreenWrapper from './StepScreenWrapper';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type IOURequestStepDistanceOdometerProps = WithCurrentUserPersonalDetailsProps &
    WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.STEP_DISTANCE_ODOMETER | typeof SCREENS.MONEY_REQUEST.DISTANCE_CREATE> & {
        transaction: OnyxEntry<Transaction>;
    };

/** `BaseTextInputRef` also covers masked-input refs (`HTMLFormElement`), which don't have `isFocused`. */
function isFocusableTextInputRef(ref: BaseTextInputRef): ref is AnimatedTextInputRef {
    return 'isFocused' in ref;
}

function IOURequestStepDistanceOdometer({
    report,
    route: {
        params: {action, iouType, reportID, transactionID, backToReport},
        name: routeName,
    },
    transaction,
    currentUserPersonalDetails,
    navigation: startPageNavigation,
}: IOURequestStepDistanceOdometerProps) {
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const {translate, fromLocaleDigit, numberFormat} = useLocalize();
    const styles = useThemeStyles();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {isExtraSmallScreenHeight} = useResponsiveLayout();
    const icons = useMemoizedLazyExpensifyIcons(['GalleryPlus']);

    const startReadingInputRef = useRef<BaseTextInputRef | null>(null);
    const endReadingInputRef = useRef<BaseTextInputRef | null>(null);
    const lastFocusedInputRef = useRef<BaseTextInputRef | null>(null);

    const [isDiscardModalVisible, setIsDiscardModalVisible] = useState(false);

    const didSaveEditingConfirmationRef = useRef(false);
    const shouldBypassDiscardConfirmationRef = useRef(false);
    const backupHandledManually = useRef(false);
    // Blob-failure recovery sets this so useOdometerTransactionBackup skips unmount restore. Separate from
    // backupHandledManually so discard-changes prompts still work after reload
    const recoveryHandledBackupRef = useRef(false);
    const userHasUnsavedTypingRef = useRef(false);

    const isArchived = useReportIsArchived(report?.reportID);
    const [personalDetails] = useAllPersonalDetails();
    const reportAttributesDerived = useReportAttributes();
    const [skipConfirmation] = useOnyx(`${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${transactionID}`);
    const [splitDraftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
    const allTransactionViolations = useAllTransactionViolations(transaction?.transactionID);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`);
    const [iouReportOwnerLogin] = useAllPersonalDetails(personalDetailsLoginSelector(parentReport?.ownerAccountID));
    const policy = usePolicy(report?.policyID);
    const distanceOriginalPolicy = useDistanceRateOriginalPolicy(transaction?.comment?.customUnit?.customUnitRateID);
    const personalPolicy = usePersonalPolicy();
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const selfDMReport = useSelfDMReport();
    const {policyForMovingExpenses} = usePolicyForMovingExpenses();
    const [selectedTab] = useOnyx(`${ONYXKEYS.COLLECTION.SELECTED_TAB}${CONST.TAB.DISTANCE_REQUEST_TYPE}`);

    // isEditing: we're changing an already existing odometer expense; isEditingConfirmation: we navigated here by pressing 'Distance' field from the confirmation step during the creation of a new odometer expense to adjust the input before submitting
    const isEditing = action === CONST.IOU.ACTION.EDIT;
    // Not the prop, which belongs to the whole start page when this is one of its tabs
    const navigation = useNavigation();
    const isEditingSplit = (iouType === CONST.IOU.TYPE.SPLIT || iouType === CONST.IOU.TYPE.SPLIT_EXPENSE) && isEditing;
    const currentTransaction = isEditingSplit && !lodashIsEmpty(splitDraftTransaction) ? splitDraftTransaction : transaction;
    const isEditingConfirmation = routeName !== SCREENS.MONEY_REQUEST.DISTANCE_CREATE && !isEditing;
    const isCreatingNewRequest = !isEditingConfirmation && !isEditing;
    const isTransactionDraft = shouldUseTransactionDraft(action, iouType);
    const currentUserAccountIDParam = currentUserPersonalDetails.accountID;
    const currentUserEmailParam = currentUserPersonalDetails.login ?? '';
    const delegateAccountID = useDelegateAccountID();
    const isFocused = useIsFocused();
    // Android can recycle this screen's native view while it's backgrounded, leaving KeyboardAvoidingView's internal
    // state pointing at a stale view. Remounting is the only way to reset it. Scoped to Android, since that's the
    // only platform where this recycling happens — iOS/web would otherwise pay for a remount they don't need.
    let keyboardAvoidingViewInstanceKey = 'static';
    if (getPlatform() === CONST.PLATFORM.ANDROID) {
        keyboardAvoidingViewInstanceKey = isFocused ? 'focused' : 'unfocused';
    }
    // The remount above also resets the ScrollView's scroll position (e.g. after returning from the camera). These refs
    // live outside the remounted subtree, so they survive it and can restore the offset once the fresh ScrollView mounts.
    const scrollOffsetRef = useRef(0);
    const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    useEffect(() => {
        if (scrollOffsetRef.current === 0) {
            return;
        }
        scrollViewRef.current?.scrollTo({y: scrollOffsetRef.current, animated: false});
    }, [keyboardAvoidingViewInstanceKey]);
    const {keyboardVerticalOffset, onLayout: measureOwnLayout} = useOdometerKeyboardVerticalOffset();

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
        isOdometerDistanceRequest: true,
        isEditingExistingDistanceRequest: isEditing,
    });

    const mileageRate = DistanceRequestUtils.getRate({
        transaction: currentTransaction,
        policy: shouldUseDefaultExpensePolicy ? defaultExpensePolicy : policy,
        personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
    });
    const unit = mileageRate.unit;
    const rate = mileageRate.rate ?? 0;

    const shouldSkipConfirmation: boolean = !skipConfirmation || !report?.reportID ? false : !(isArchived || isPolicyExpenseChatUtils(report));

    const confirmationRoute = ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(action, iouType, transactionID, reportID, backToReport);

    // Stable indirection so `useRestartOnOdometerImagesFailure` (called before the readings hook
    // returns) can call the latest reset function.
    const resetOdometerLocalStateRef = useRef<() => void>(() => {});

    const {hasVerifiedBlobs} = useRestartOnOdometerImagesFailure(transaction, reportID, iouType, backToReport, ({shouldResetLocalState}) => {
        if (shouldResetLocalState) {
            resetOdometerLocalStateRef.current();
        }
        recoveryHandledBackupRef.current = true;
    });

    const [odometerDraft] = useOnyx(ONYXKEYS.ODOMETER_DRAFT);

    const {
        startReading,
        setStartReading,
        endReading,
        setEndReading,
        formError,
        setFormError,
        inputKey,
        startReadingRef,
        endReadingRef,
        initialStartReadingRef,
        initialEndReadingRef,
        initialStartImageRef,
        initialEndImageRef,
        resetOdometerLocalState,
        readingsBaseline,
    } = useOdometerReadingsState({currentTransaction, isEditing, selectedTab, hasVerifiedBlobs, odometerDraft, userHasUnsavedTypingRef});

    useEffect(() => {
        resetOdometerLocalStateRef.current = resetOdometerLocalState;
    }, [resetOdometerLocalState]);

    // Get odometer images from transaction (only for display, not for initialization)
    const odometerStartImage = transaction?.comment?.odometerStartImage;
    const odometerEndImage = transaction?.comment?.odometerEndImage;

    useOdometerTransactionBackup({
        transaction,
        isEditingConfirmation,
        isTransactionDraft,
        transactionID,
        didSaveEditingConfirmationRef,
        backupHandledManuallyRef: backupHandledManually,
        recoveryHandledBackupRef,
    });

    const navigateToNextStep = useOdometerNavigation({
        iouType,
        action,
        report,
        policy,
        transaction,
        reportID,
        transactionID,
        reportAttributesDerived,
        personalDetails,
        currentUserLogin: currentUserEmailParam,
        currentUserAccountID: currentUserAccountIDParam,
        currentUserPersonalDetails,
        currentUserLocalCurrency: currentUserPersonalDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
        backToReport,
        shouldSkipConfirmation,
        defaultExpensePolicy,
        isArchived,
        isAutoReporting: !!personalPolicy?.autoReporting,
        translate,
        selfDMReport,
        policyForMovingExpenses,
        personalOutputCurrency: personalPolicy?.outputCurrency,
    });

    // Get image source for web (blob URL) or native (URI string)
    const getImageSource = (image: FileObject | string | {uri?: string} | undefined): string | undefined => {
        if (!image) {
            return undefined;
        }

        // Native: URI string, use directly
        if (typeof image === 'string') {
            return image;
        }
        // Web: File object, reuse existing blob URL if present
        if (image instanceof File) {
            if (typeof image.uri === 'string' && image.uri.length > 0) {
                return image.uri;
            }
            return URL.createObjectURL(image);
        }
        // Native: Object with uri property (fallback)
        return image?.uri;
    };

    const startImageSource = getImageSource(odometerStartImage);
    const endImageSource = getImageSource(odometerEndImage);

    const buttonText = (() => {
        if (shouldSkipConfirmation) {
            return translate('iou.createExpense');
        }
        const shouldShowSave = isEditing || isEditingConfirmation;
        return shouldShowSave ? translate('common.save') : translate('common.next');
    })();

    // Per-keystroke validation: enforce format constraints and cap the max value
    const isOdometerInputValid = (text: string, previousText: string): boolean => {
        if (!text) {
            return true;
        }
        const stripped = DistanceRequestUtils.normalizeOdometerText(text, fromLocaleDigit);
        const parts = stripped.split('.');
        if (parts.length > 2) {
            return false;
        }
        if (parts.length === 2 && (parts.at(1) ?? '').length > 1) {
            return false;
        }
        const value = parseFloat(stripped);

        // Allow edits that reduce the value (e.g. backspacing a legacy over-max reading),
        // but reject keystrokes that would increase beyond the max
        if (!Number.isNaN(value) && value > CONST.IOU.ODOMETER_MAX_VALUE) {
            const previousValue = parseFloat(DistanceRequestUtils.normalizeOdometerText(previousText, fromLocaleDigit));
            if (Number.isNaN(previousValue) || value >= previousValue) {
                return false;
            }
        }
        return true;
    };
    const readingsMatchBaseline = (nextStart: string, nextEnd: string) => nextStart === initialStartReadingRef.current && nextEnd === initialEndReadingRef.current;

    const handleStartReadingChange = (text: string) => {
        if (!isOdometerInputValid(text, startReading)) {
            return;
        }
        const textForDisplay = DistanceRequestUtils.prepareTextForDisplay(text);
        setStartReading(textForDisplay);
        startReadingRef.current = textForDisplay;
        userHasUnsavedTypingRef.current = !readingsMatchBaseline(textForDisplay, endReadingRef.current);
        if (formError) {
            setFormError('');
        }
    };

    const handleEndReadingChange = (text: string) => {
        if (!isOdometerInputValid(text, endReading)) {
            return;
        }
        const textForDisplay = DistanceRequestUtils.prepareTextForDisplay(text);
        setEndReading(textForDisplay);
        endReadingRef.current = textForDisplay;
        userHasUnsavedTypingRef.current = !readingsMatchBaseline(startReadingRef.current, textForDisplay);
        if (formError) {
            setFormError('');
        }
    };

    const navigateBack = () => {
        if (isEditingConfirmation) {
            Navigation.goBack(confirmationRoute);
            return;
        }
        Navigation.goBack();
    };

    const {handlePressStartImage, handlePressEndImage} = useOdometerImageHandlers({
        action,
        iouType,
        transactionID,
        reportID,
        isEditingConfirmation,
        backToReport,
        odometerStartImage,
        odometerEndImage,
    });

    // Navigate to next page following Manual tab pattern
    const navigateToNextPage = (startWithLoading?: StartWithLoading) => {
        const start = parseFloat(DistanceRequestUtils.normalizeOdometerText(startReading, fromLocaleDigit));
        const end = parseFloat(DistanceRequestUtils.normalizeOdometerText(endReading, fromLocaleDigit));
        const calculatedDistance = getOdometerTotalDistance(start, end, currentTransaction?.comment);
        const odometerUnit = currentTransaction?.comment?.odometerUnit ?? unit;

        if (!isEditing) {
            // Keep the unit the readings were first entered in, since they aren't converted when the rate's unit changes
            setMoneyRequestOdometerReading(transactionID, start, end, isTransactionDraft, odometerUnit);
            setMoneyRequestDistance(transactionID, calculatedDistance, isTransactionDraft, unit);
        }
        // Local state has just been persisted to the transaction thus the resync guard can be lowered
        userHasUnsavedTypingRef.current = false;

        if (isEditing) {
            // In the split flow, when editing we use SPLIT_TRANSACTION_DRAFT to save draft value
            if (isEditingSplit && transaction) {
                // A split keeps the readings of the whole trip while its distance is only its share of it, so readings
                // saved unchanged must not replace the split's distance with the whole trip's distance
                const hasReadingChanges = splitDraftTransaction?.comment?.odometerStart !== start || splitDraftTransaction?.comment?.odometerEnd !== end;
                if (!hasReadingChanges) {
                    Navigation.goBack();
                    return;
                }
                setDraftSplitTransaction(
                    translate,
                    transaction.transactionID,
                    currentTransaction,
                    {
                        distance: calculatedDistance,
                        odometerStart: start,
                        odometerEnd: end,
                    },
                    getCurrencyDecimals,
                    getCurrencySymbol,
                    policy,
                    personalPolicy?.outputCurrency,
                );
                Navigation.goBack();
                return;
            }

            // Update existing transaction
            const previousDistance = transaction?.comment?.customUnit?.quantity;
            const previousStart = transaction?.comment?.odometerStart;
            const previousEnd = transaction?.comment?.odometerEnd;
            const hasChanges = previousDistance !== calculatedDistance || previousStart !== start || previousEnd !== end;

            if (!hasChanges) {
                Navigation.goBack();
                return;
            }

            runWithLoading(async () => {
                const [rules, recentWaypoints, introSelected, policyTags, policyCategories, reportPolicyTags, parentReportNameValuePairs, allTransactions, allSavedTransactionViolations] =
                    // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- This RHP step never renders inside a SearchScopeProvider, so useOnyx would read the same live key; a one-shot read in the save handler is enough
                    await Onyx.multiGet([
                        ONYXKEYS.COLLECTION.RULE,
                        ONYXKEYS.NVP_RECENT_WAYPOINTS,
                        ONYXKEYS.NVP_INTRO_SELECTED,
                        `${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`,
                        `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy?.id}`,
                        `${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(parentReport?.policyID)}`,
                        `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(parentReport?.reportID)}`,
                        ONYXKEYS.COLLECTION.TRANSACTION,
                        ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
                    ]);
                // Update distance (which will also update amount and merchant)
                const iouReportTransactions = getReportTransactionsFromCollections(allTransactions, allSavedTransactionViolations, parentReport?.reportID);
                updateMoneyRequestDistance({
                    translate,
                    isVendorMatchingBetaEnabled,
                    transaction,
                    transactionThreadReport: report,
                    parentReport,
                    iouReportTransactions,
                    iouReportOwnerLogin,
                    distance: calculatedDistance,
                    odometerStart: start,
                    odometerEnd: end,
                    odometerUnit: transaction?.comment?.odometerUnit ?? undefined,
                    // Not required for odometer distance request
                    transactionBackup: undefined,
                    policy,
                    distanceOriginalPolicy,
                    policyTagList: policyTags,
                    policyCategories,
                    currentUserAccountIDParam,
                    currentUserEmailParam,
                    isASAPSubmitBetaEnabled: false,
                    recentWaypoints,
                    delegateAccountID,
                    reportPolicyTags,
                    isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
                    personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                    violations: allTransactionViolations,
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
                Navigation.goBack();
            }, startWithLoading);
            return;
        }

        if (isEditingConfirmation) {
            didSaveEditingConfirmationRef.current = true;
            // Sync the existing save-for-later draft with the just-edited values
            // Gated so we don't promote a non-save-for-later flow into one
            if (odometerDraft) {
                saveOdometerDraft({
                    startReading: Number.isNaN(start) ? undefined : start,
                    endReading: Number.isNaN(end) ? undefined : end,
                    startImage: transaction?.comment?.odometerStartImage,
                    endImage: transaction?.comment?.odometerEndImage,
                }).catch((error: unknown) => Log.warn('Failed to update odometer draft after edit-from-confirmation', {error}));
            }
            Navigation.goBack(confirmationRoute);
            return;
        }

        // Skip-confirmation submit navigates away and should never be blocked by discard modal. Next has saved the readings
        // to the draft, so going back before the next step opens doesn't have to ask either.
        shouldBypassDiscardConfirmationRef.current = true;
        runWithLoading(async () => {
            // The user can come back from the next step, and leaving this page has to ask again then
            shouldBypassDiscardConfirmationRef.current = shouldSkipConfirmation;
            // On a busy device the user can leave or switch tabs before this runs, and the next step would open over what they went to
            if (!shouldSkipConfirmation && !navigation.isFocused()) {
                return;
            }

            startSpan(CONST.TELEMETRY.SPAN_ODOMETER_TO_CONFIRMATION, {
                name: CONST.TELEMETRY.SPAN_ODOMETER_TO_CONFIRMATION,
                op: CONST.TELEMETRY.SPAN_ODOMETER_TO_CONFIRMATION,
                attributes: {
                    [CONST.TELEMETRY.ATTRIBUTE_IOU_TYPE]: iouType,
                    [CONST.TELEMETRY.ATTRIBUTE_HAS_RECEIPT]: !!(odometerStartImage ?? odometerEndImage),
                },
            });

            await navigateToNextStep({
                odometerStart: start,
                odometerEnd: end,
                odometerUnit,
                odometerDistance: calculatedDistance,
                unit,
                previousOdometerDraft: odometerDraft,
                flowNavigation: shouldSkipConfirmation ? startPageNavigation.getParent() : undefined,
            });
        }, startWithLoading);
    };

    // Handle form submission with validation
    const handleNext = (_event?: PressEvent, startWithLoading?: StartWithLoading) => {
        if (blockDistanceRequestIfNeeded()) {
            return;
        }

        // Validation: Start and end readings must not be empty
        if (!startReading || !endReading) {
            setFormError(translate('iou.error.invalidReadings'));
            return;
        }

        const start = parseFloat(DistanceRequestUtils.normalizeOdometerText(startReading, fromLocaleDigit));
        const end = parseFloat(DistanceRequestUtils.normalizeOdometerText(endReading, fromLocaleDigit));

        if (Number.isNaN(start) || Number.isNaN(end)) {
            setFormError(translate('iou.error.invalidReadings'));
            return;
        }

        if (start > CONST.IOU.ODOMETER_MAX_VALUE || end > CONST.IOU.ODOMETER_MAX_VALUE) {
            setFormError(translate('iou.error.odometerReadingTooLarge', numberFormat(CONST.IOU.ODOMETER_MAX_VALUE, {maximumFractionDigits: 1})));
            return;
        }

        const distance = end - start;
        if (distance <= 0) {
            setFormError(translate('iou.error.negativeDistanceNotAllowed'));
            return;
        }

        // Validation: Check that distance * rate doesn't exceed the backend's safe amount limit
        if (!DistanceRequestUtils.isDistanceAmountWithinLimit(getOdometerTotalDistance(start, end, currentTransaction?.comment), rate)) {
            setFormError(translate('iou.error.distanceAmountTooLargeReduceDistance'));
            return;
        }

        // When validation passes, call navigateToNextPage
        navigateToNextPage(startWithLoading);
    };

    const getHasUnsavedChanges = () =>
        getOdometerHasUnsavedChanges({
            isGuardActive:
                readingsBaseline.hasInitialized &&
                isFocused &&
                !isEditing &&
                !shouldBypassDiscardConfirmationRef.current &&
                !didSaveEditingConfirmationRef.current &&
                !backupHandledManually.current,
            isUserTyping: userHasUnsavedTypingRef.current,
            odometerDraft,
            currentComment: currentTransaction?.comment,
            transactionStartImageUri: getOdometerImageIdentity(transaction?.comment?.odometerStartImage),
            transactionEndImageUri: getOdometerImageIdentity(transaction?.comment?.odometerEndImage),
            baselineStartImageUri: getOdometerImageIdentity(initialStartImageRef.current),
            baselineEndImageUri: getOdometerImageIdentity(initialEndImageRef.current),
            hasReadingChanges: startReading !== readingsBaseline.start || endReading !== readingsBaseline.end,
        });

    const handleTabSwitchDiscard = () => {
        setMoneyRequestOdometerReading(transactionID, null, null, isTransactionDraft);
        removeMoneyRequestOdometerImage(transaction, CONST.IOU.ODOMETER_IMAGE_TYPE.START, isTransactionDraft, true);
        removeMoneyRequestOdometerImage(transaction, CONST.IOU.ODOMETER_IMAGE_TYPE.END, isTransactionDraft, true);
        // Clear typing guard so draft re-hydration can resync readings into the inputs on return.
        userHasUnsavedTypingRef.current = false;
        resetOdometerLocalState();
        setFormError('');
    };

    // The inputs are `editable={!isDiscardModalVisible}`, so a bare focus() call here would still be a no-op:
    // this fires before React commits the `isDiscardModalVisible: false` update, and on Android, before the
    // native window even regains focus. focusComposerWithDelay waits on both (see its Android-specific gates)
    // before focusing, so no extra effect/state is needed to defer past the commit.
    const restoreLastInputFocus = () => {
        const input = lastFocusedInputRef.current;
        if (input && isFocusableTextInputRef(input)) {
            focusComposerWithDelay(input)(true);
        }
    };

    useDiscardChangesConfirmation({
        shouldCloseRHPOnDiscard: action === CONST.IOU.ACTION.CREATE,
        getHasUnsavedChanges,
        onCancel: restoreLastInputFocus,
        onConfirm: isEditingConfirmation
            ? async () => {
                  await restoreOriginalTransactionFromBackupWithImageCleanup(transactionID, isTransactionDraft);
                  backupHandledManually.current = true;
              }
            : undefined,
        onTabSwitchDiscard: handleTabSwitchDiscard,
        onVisibilityChange: setIsDiscardModalVisible,
    });

    // Calculate after the hooks so React Compiler can cache the total and its displayed rounding.
    const totalDistance = (() => {
        const start = parseFloat(DistanceRequestUtils.normalizeOdometerText(startReading, fromLocaleDigit));
        const end = parseFloat(DistanceRequestUtils.normalizeOdometerText(endReading, fromLocaleDigit));
        if (Number.isNaN(start) || Number.isNaN(end) || !startReading || !endReading) {
            return null;
        }
        const distance = getOdometerTotalDistance(start, end, currentTransaction?.comment);
        // Show 0 if distance is negative
        return distance <= 0 ? 0 : distance;
    })();

    const handleSaveForLater = async () => {
        shouldBypassDiscardConfirmationRef.current = true;

        const normalizedStart = DistanceRequestUtils.normalizeOdometerText(startReading, fromLocaleDigit);
        const normalizedEnd = DistanceRequestUtils.normalizeOdometerText(endReading, fromLocaleDigit);
        const parsedStart = startReading ? parseFloat(normalizedStart) : undefined;
        const parsedEnd = endReading ? parseFloat(normalizedEnd) : undefined;
        const startReadingValue = parsedStart !== undefined && !Number.isNaN(parsedStart) ? parsedStart : undefined;
        const endReadingValue = parsedEnd !== undefined && !Number.isNaN(parsedEnd) ? parsedEnd : undefined;
        const hasAnyInput = startReadingValue !== undefined || endReadingValue !== undefined || !!odometerStartImage || !!odometerEndImage;

        if (!hasAnyInput) {
            await clearOdometerDraft();
            Navigation.closeRHPFlow();
            return;
        }

        try {
            await saveOdometerDraft({
                startReading: startReadingValue,
                endReading: endReadingValue,
                startImage: odometerStartImage,
                endImage: odometerEndImage,
            });
        } catch (error) {
            Log.warn('Failed to persist odometer draft for "Save for later"', {error});
            shouldBypassDiscardConfirmationRef.current = false;
            setFormError(translate('iou.error.failedToSaveOdometerDraft'));
            return;
        }
        Navigation.closeRHPFlow();
    };

    return (
        <StepScreenWrapper
            headerTitle={translate('common.distance')}
            onBackButtonPress={navigateBack}
            testID={IOURequestStepDistanceOdometer.displayName}
            shouldShowNotFoundPage={false}
            shouldShowWrapper={!isCreatingNewRequest}
            includeSafeAreaPaddingBottom
        >
            {/* The create flow has no ScreenWrapper of its own (`shouldShowWrapper` is false), so this is what keeps the buttons above the keyboard here. */}
            <KeyboardAvoidingView
                key={keyboardAvoidingViewInstanceKey}
                testID="odometerKeyboardAvoidingView"
                style={styles.flex1}
                behavior="padding"
                enabled={isCreatingNewRequest}
                keyboardVerticalOffset={keyboardVerticalOffset}
                shouldOffsetBottomSafeAreaPadding
                onLayout={measureOwnLayout}
            >
                <ScrollView
                    ref={scrollViewRef}
                    testID="odometerContentContainer"
                    onScroll={(e) => {
                        scrollOffsetRef.current = e.nativeEvent.contentOffset.y;
                    }}
                    scrollEventThrottle={16}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={[styles.flexGrow1, styles.justifyContentBetween, styles.ph5, styles.pt5, styles.mb5]}
                >
                    <View>
                        {/* Start Reading */}
                        <View style={[styles.mb6, styles.flexRow, !isEditing && [styles.alignItemsCenter, styles.gap3]]}>
                            <View style={[styles.flex1]}>
                                <TextInput
                                    key={`start-${inputKey}`}
                                    ref={startReadingInputRef}
                                    label={translate('distance.odometer.startReading')}
                                    accessibilityLabel={translate('distance.odometer.startReading')}
                                    value={startReading}
                                    onChangeText={handleStartReadingChange}
                                    keyboardType={CONST.KEYBOARD_TYPE.DECIMAL_PAD}
                                    inputMode={CONST.INPUT_MODE.DECIMAL}
                                    editable={!isDiscardModalVisible}
                                    onFocus={() => {
                                        lastFocusedInputRef.current = startReadingInputRef.current;
                                    }}
                                />
                            </View>
                            {!isEditing && (
                                <PressableWithFeedback
                                    accessibilityRole="button"
                                    accessibilityLabel={translate('distance.odometer.startTitle')}
                                    sentryLabel={CONST.SENTRY_LABEL.ODOMETER_EXPENSE.CAPTURE_IMAGE_START}
                                    onPress={handlePressStartImage}
                                    style={[
                                        StyleUtils.getWidthAndHeightStyle(variables.inputHeight, variables.inputHeight),
                                        StyleUtils.getBorderRadiusStyle(variables.componentBorderRadiusMedium),
                                        styles.overflowHidden,
                                        StyleUtils.getBackgroundColorStyle(theme.border),
                                    ]}
                                >
                                    <ReceiptImage
                                        source={startImageSource ?? ''}
                                        shouldUseThumbnailImage
                                        thumbnailContainerStyles={styles.bgTransparent}
                                        isAuthTokenRequired
                                        fallbackIcon={icons.GalleryPlus}
                                        fallbackIconSize={variables.iconSizeNormal}
                                        fallbackIconColor={theme.icon}
                                        iconSize="x-small"
                                        loadingIconSize="small"
                                        shouldUseInitialObjectPosition
                                    />
                                </PressableWithFeedback>
                            )}
                        </View>
                        {/* End Reading */}
                        <View style={[styles.mb6, styles.flexRow, !isEditing && [styles.alignItemsCenter, styles.gap3]]}>
                            <View style={[styles.flex1]}>
                                <TextInput
                                    key={`end-${inputKey}`}
                                    ref={endReadingInputRef}
                                    label={translate('distance.odometer.endReading')}
                                    accessibilityLabel={translate('distance.odometer.endReading')}
                                    value={endReading}
                                    onChangeText={handleEndReadingChange}
                                    keyboardType={CONST.KEYBOARD_TYPE.DECIMAL_PAD}
                                    inputMode={CONST.INPUT_MODE.DECIMAL}
                                    editable={!isDiscardModalVisible}
                                    onFocus={() => {
                                        lastFocusedInputRef.current = endReadingInputRef.current;
                                    }}
                                />
                            </View>
                            {!isEditing && (
                                <PressableWithFeedback
                                    accessibilityRole="button"
                                    accessibilityLabel={translate('distance.odometer.endTitle')}
                                    sentryLabel={CONST.SENTRY_LABEL.ODOMETER_EXPENSE.CAPTURE_IMAGE_END}
                                    onPress={handlePressEndImage}
                                    style={[
                                        StyleUtils.getWidthAndHeightStyle(variables.inputHeight, variables.inputHeight),
                                        StyleUtils.getBorderRadiusStyle(variables.componentBorderRadiusMedium),
                                        styles.overflowHidden,
                                        StyleUtils.getBackgroundColorStyle(theme.border),
                                    ]}
                                >
                                    <ReceiptImage
                                        source={endImageSource ?? ''}
                                        shouldUseThumbnailImage
                                        thumbnailContainerStyles={styles.bgTransparent}
                                        isAuthTokenRequired
                                        fallbackIcon={icons.GalleryPlus}
                                        fallbackIconSize={variables.iconSizeNormal}
                                        fallbackIconColor={theme.icon}
                                        iconSize="x-small"
                                        loadingIconSize="small"
                                        shouldUseInitialObjectPosition
                                    />
                                </PressableWithFeedback>
                            )}
                        </View>

                        {/* Total Distance Display - always shown, updated live */}
                        <View style={[styles.borderRadiusComponentNormal, {backgroundColor: theme.componentBG}]}>
                            <Text style={[styles.textSupporting]}>
                                {`${translate('distance.odometer.totalDistance')}: ${totalDistance !== null ? roundToTwoDecimalPlaces(totalDistance) : 0} ${unit}`}
                            </Text>
                        </View>
                    </View>
                    <View>
                        {/* Form Error Message */}
                        {!!formError && (
                            <FormHelpMessage
                                style={[styles.mb4]}
                                message={formError}
                            />
                        )}
                        {/* Save for later Button */}
                        {isCreatingNewRequest && (
                            <Button
                                size={isExtraSmallScreenHeight ? CONST.BUTTON_SIZE.MEDIUM : CONST.BUTTON_SIZE.LARGE}
                                style={[styles.w100, styles.mb3]}
                                onPress={handleSaveForLater}
                                testID="save-for-later-button"
                                sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.DISTANCE_ODOMETER_SAVE_FOR_LATER_BUTTON}
                            >
                                <Button.Text>{translate('distance.odometer.saveForLater')}</Button.Text>
                            </Button>
                        )}
                        {/* Next/Save Button */}
                        <Button
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            size={isExtraSmallScreenHeight ? CONST.BUTTON_SIZE.MEDIUM : CONST.BUTTON_SIZE.LARGE}
                            style={[styles.w100]}
                            onPress={handleNext}
                            testID="next-save-button"
                            sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.DISTANCE_ODOMETER_NEXT_BUTTON}
                        >
                            <Button.KeyboardShortcut allowBubble={!isEditing} />
                            <Button.Text>{buttonText}</Button.Text>
                        </Button>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </StepScreenWrapper>
    );
}

IOURequestStepDistanceOdometer.displayName = 'IOURequestStepDistanceOdometer';

const IOURequestStepDistanceOdometerWithCurrentUserPersonalDetails = withCurrentUserPersonalDetails(IOURequestStepDistanceOdometer);

const IOURequestStepDistanceOdometerWithWritableReportOrNotFound = withWritableReportOrNotFound(IOURequestStepDistanceOdometerWithCurrentUserPersonalDetails, true);

const IOURequestStepDistanceOdometerWithFullTransactionOrNotFound = withFullTransactionOrNotFound(IOURequestStepDistanceOdometerWithWritableReportOrNotFound);

export default IOURequestStepDistanceOdometerWithFullTransactionOrNotFound;
