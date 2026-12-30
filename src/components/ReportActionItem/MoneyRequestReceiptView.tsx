import AttachmentPicker from '@components/AttachmentPicker';
import Badge from '@components/Badge';
import Icon from '@components/Icon';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import PressableWithoutFocus from '@components/Pressable/PressableWithoutFocus';
import ReceiptAudit, {ReceiptAuditMessages} from '@components/ReceiptAudit';
import ReceiptEmptyState from '@components/ReceiptEmptyState';
import ReceiptHoverZoom from '@components/ReceiptHoverZoom';
import Tooltip from '@components/Tooltip';

import useAncestors from '@hooks/useAncestors';
import useCardFeedErrors from '@hooks/useCardFeedErrors';
import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useEnvironment from '@hooks/useEnvironment';
import useFilesValidation from '@hooks/useFilesValidation';
import useGetIOUReportFromReportAction from '@hooks/useGetIOUReportFromReportAction';
import useHover from '@hooks/useHover';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOriginalReportID from '@hooks/useOriginalReportID';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePrevious from '@hooks/usePrevious';
import useReceiptTranslation from '@hooks/useReceiptTranslation';
import useRelatedReportActions from '@hooks/useRelatedReportActions';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportsParentHierarchy from '@hooks/useReportsParentHierarchy';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionViolations from '@hooks/useTransactionViolations';

import {getBrokenConnectionUrlToFixPersonalCard} from '@libs/CardUtils';
import {hasHoverSupport} from '@libs/DeviceCapabilities';
import {getMicroSecondOnyxErrorObject, getMicroSecondOnyxErrorWithTranslationKey, isReceiptError} from '@libs/ErrorUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Log from '@libs/Log';
import {isTransactionShowingScanErrorOnly} from '@libs/MoneyRequestReportUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {isGroupPolicyByType} from '@libs/PolicyUtils';
import ReceiptStorage from '@libs/ReceiptStorage';
import retryReceiptUpload, {canRetryReceiptUpload} from '@libs/ReceiptUploadRetryHandler';
import type {ReceiptRetryContext} from '@libs/ReceiptUploadRetryHandler/types';
import {getThumbnailAndImageURIs} from '@libs/ReceiptUtils';
import {getOriginalMessage, resolveTransactionThreadReport, isMoneyRequestAction, wasActionTakenByCurrentUser} from '@libs/ReportActionsUtils';
import {isMarkAsCashActionForTransaction} from '@libs/ReportPrimaryActionUtils';
import {
    canCurrentUserEditExpense,
    canEditFieldOfMoneyRequest,
    canUserInteractWithReport,
    canUserPerformWriteAction as canUserPerformWriteActionReportUtils,
    getCreationReportErrors,
    isInvoiceReport,
    isTrackExpenseReportNew,
} from '@libs/ReportUtils';
import shouldApplyPendingOpacity from '@libs/shouldApplyPendingOpacity';
import trackExpenseCreationError from '@libs/telemetry/trackExpenseCreationError';
import {
    canOverlayReceiptPDF,
    didReceiptScanSucceed as didReceiptScanSucceedTransactionUtils,
    hasEReceipt,
    hasPendingDistanceReceiptRegeneration,
    hasReceiptSource,
    hasReceipt as hasReceiptTransactionUtils,
    isDistanceRequest as isDistanceRequestTransactionUtils,
    isMapBasedDistanceRequest,
    isScanning,
} from '@libs/TransactionUtils';
import ViolationsUtils, {filterReceiptViolations} from '@libs/Violations/ViolationsUtils';

import Navigation from '@navigation/Navigation';

import variables from '@styles/variables';

import {clearAllRelatedReportActionErrors} from '@userActions/ClearReportActionErrors';
import {cleanUpMoneyRequest} from '@userActions/IOU/DeleteMoneyRequest';
import {clearReceiptUploadError, replaceReceipt} from '@userActions/IOU/Receipt';
import {addAttachmentWithComment, navigateToConciergeChatAndDeleteReport, setDeleteTransactionNavigateBackUrl} from '@userActions/Report';
import {clearError, getLastFailedModifiedExpense, revert} from '@userActions/Transaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type {ReceiptError, ReceiptSource, TransactionPendingFieldsKey} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';
import {isEmptyObject, isEmptyValueObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {useRoute} from '@react-navigation/native';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {transactionThreadReportIDSelector} from '@selectors/ReportAction';
import {Str} from 'expensify-common';
import mapValues from 'lodash/mapValues';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import HoveredDistanceEReceipt from './HoveredDistanceEReceipt';
import {isElementHovered, resetButtonHoverState} from './receiptHoverUtils';
import ReceiptPageNavigator from './ReceiptPageNavigator';
import ReportActionItemImage from './ReportActionItemImage';

type MoneyRequestReceiptViewProps = {
    report: OnyxEntry<OnyxTypes.Report>;

    /** Whether we should show Money Request with disabled all fields */
    readonly?: boolean;

    /** Updated transaction to show in duplicate & merge transaction flow  */
    updatedTransaction?: OnyxEntry<OnyxTypes.Transaction>;

    /** Merge transaction ID to show in merge transaction flow */
    mergeTransactionID?: string;

    fillSpace?: boolean;
    isDisplayedInWideRHP?: boolean;
    hasParentPendingAction?: boolean;
};

const receiptImageViolationNames = new Set<OnyxTypes.ViolationName>([
    CONST.VIOLATIONS.RECEIPT_REQUIRED,
    CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED,
    CONST.VIOLATIONS.RECEIPT_NOT_SMART_SCANNED,
    CONST.VIOLATIONS.CASH_EXPENSE_WITH_NO_RECEIPT,
    CONST.VIOLATIONS.SMARTSCAN_FAILED,
    CONST.VIOLATIONS.PROHIBITED_EXPENSE,
    CONST.VIOLATIONS.RECEIPT_GENERATED_WITH_AI,
]);

const receiptFieldViolationNames = new Set<OnyxTypes.ViolationName>([CONST.VIOLATIONS.MODIFIED_AMOUNT, CONST.VIOLATIONS.MODIFIED_DATE]);

function MoneyRequestReceiptView({
    report,
    readonly = false,
    updatedTransaction,
    fillSpace = false,
    mergeTransactionID,
    isDisplayedInWideRHP = false,
    hasParentPendingAction = false,
}: MoneyRequestReceiptViewProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale, formatPhoneNumber} = useLocalize();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const {convertToDisplayString, getCurrencyDecimals} = useCurrencyListActions();
    const {environmentURL} = useEnvironment();
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const {shouldUseNarrowLayout, isInNarrowPaneModal} = useResponsiveLayout();
    const route = useRoute();
    const routeBackTo = (route.params as {backTo?: string} | undefined)?.backTo;
    const parentReportID = report?.parentReportID;
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(parentReportID)}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(parentReport?.parentReportID)}`);
    const [parentReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const isSelfTourViewed = guidedSetupAndTourStatus?.isSelfTourViewed;
    const hasCompletedGuidedSetupFlow = guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow;
    const [conciergePersonalDetail] = usePersonalDetail(CONST.ACCOUNT_ID.CONCIERGE);
    const [reportOwnerPersonalDetail] = usePersonalDetail(report?.ownerAccountID);
    const [chatReportOwnerPersonalDetail] = usePersonalDetail(chatReport?.ownerAccountID);
    const delegateAccountID = useDelegateAccountID();

    const [isLoading, setIsLoading] = useState(true);
    const parentReportAction = report?.parentReportActionID ? parentReportActions?.[report.parentReportActionID] : undefined;
    const [parentReportActionChildReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(parentReportAction?.childReportID)}`);

    const originalReportID = useOriginalReportID(report?.reportID, parentReportAction);
    const reportsParentHierarchy = useReportsParentHierarchy(report?.reportID);
    const relatedReportActions = useRelatedReportActions(reportsParentHierarchy, originalReportID, parentReportAction?.childReportID);
    const {iouReport, chatReport: chatIOUReport, isChatIOUReportArchived} = useGetIOUReportFromReportAction(parentReportAction);
    const [chatIOUReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(iouReport?.chatReportID)}`);
    const iouReportTransactionsCollection = useReportTransactionsCollection(iouReport?.reportID);
    const moneyRequestReport = parentReport;
    let linkedTransactionID;
    if (!parentReportAction) {
        linkedTransactionID = undefined;
    } else {
        const originalMessage = parentReportAction && isMoneyRequestAction(parentReportAction) ? getOriginalMessage(parentReportAction) : undefined;
        linkedTransactionID = originalMessage?.IOUTransactionID;
    }

    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(linkedTransactionID)}`);
    const [transactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`);
    const [transactionThreadReportID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transaction?.reportID)}`, {
        selector: transactionThreadReportIDSelector(transaction?.transactionID),
    });
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${moneyRequestReport?.policyID}`);
    const [policyVendors] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${moneyRequestReport?.policyID}`);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const transactionViolations = useTransactionViolations(transaction?.transactionID, false);
    const [rawTransactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${getNonEmptyStringOnyxID(transaction?.transactionID)}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${moneyRequestReport?.policyID}`);
    const isChatReportArchived = useReportIsArchived(moneyRequestReport?.chatReportID);
    const currentUserPersonalDetail = useCurrentUserPersonalDetails();
    const {login: currentUserLogin, accountID: currentUserAccountID, timezone: currentUserTimezone} = currentUserPersonalDetail;
    const theme = useTheme();
    const ancestors = useAncestors(report);
    const {hovered, bind: hoverBind} = useHover();
    const {isOffline} = useNetwork();
    const receiptContainerRef = useRef<ComponentRef<typeof View> | null>(null);
    const addButtonRef = useRef<ComponentRef<typeof View> | null>(null);
    const [isPickerOpen, setIsPickerOpen] = useState(false);
    const lazyIcons = useMemoizedLazyExpensifyIcons(['Expand', 'ReceiptPlus', 'Translate']);

    const [policyTagList] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`);
    // Browsers don't fire mouseenter when an element mounts under the cursor
    useEffect(() => {
        if (isLoading) {
            return;
        }
        if (isElementHovered(receiptContainerRef)) {
            hoverBind.onMouseEnter();
        }
    }, [isLoading, hoverBind]);

    const displayedReceiptSource = ReceiptStorage.resolve(transaction?.receipt?.localSource) ?? transaction?.receipt?.source;
    const prevDisplayedReceiptSource = usePrevious(displayedReceiptSource);

    // The PDF page layer the pill controls, keyed to the receipt source it belongs to. displayedReceiptSource changes
    // the instant the receipt's underlying file changes (a scan finishing, or the receipt being replaced), so
    // comparing it against `source` resets stale page/status state in the same render, before anything re-fetches.
    const [receiptPDFPagesState, setReceiptPDFPagesState] = useState<{source?: ReceiptSource; page: number; status: 'loading' | 'loaded' | 'failed'}>({
        page: CONST.RECEIPT.FIRST_PDF_PAGE,
        status: 'loading',
    });

    useEffect(() => {
        if (!displayedReceiptSource || prevDisplayedReceiptSource === displayedReceiptSource) {
            return;
        }
        setIsLoading(true);
    }, [displayedReceiptSource, prevDisplayedReceiptSource]);

    const isReportArchived = useReportIsArchived(report?.reportID);
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {personalCardsWithBrokenConnection} = useCardFeedErrors();
    const {showConfirmModal} = useConfirmModal();

    const onAttachmentFilesValidated = (files: FileObject[]) => {
        if (!report?.reportID) {
            return;
        }
        const notifyReportID = moneyRequestReport?.reportID ? [report.reportID, moneyRequestReport.reportID] : report.reportID;
        addAttachmentWithComment({
            report,
            notifyReportID,
            ancestors,
            attachments: files,
            currentUserAccountID,
            timezone: currentUserTimezone,
            delegateAccountID,
            conciergeReportID,
        });
    };

    const {validateFiles, PDFValidationComponent} = useFilesValidation(onAttachmentFilesValidated);

    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const iouReportTransactions = Object.values(iouReportTransactionsCollection);
    const isTrackExpense = !mergeTransactionID && isTrackExpenseReportNew(report, parentReport, parentReportAction);
    const resolvedTransactionThreadReport = resolveTransactionThreadReport(transaction, transactionThreadReport, report, parentReportAction);

    const displayedTransaction = updatedTransaction ?? transaction;
    const {canTranslate, isTranslateDisabled, startTranslation} = useReceiptTranslation(displayedTransaction);
    const isDistanceRequest = isDistanceRequestTransactionUtils(displayedTransaction);

    // The hover overlay shows the full distance e-receipt (map + amount + waypoints), so only surface it for
    // map/route-based distance expenses. Odometer and pure-manual distance expenses have no map and must be excluded.
    const isMapDistanceRequest = isMapBasedDistanceRequest(displayedTransaction);
    const isPendingReceiptRegeneration = hasPendingDistanceReceiptRegeneration(displayedTransaction);
    // While the receipt is regenerating (e.g. after an offline waypoint edit) the stored map is stale and can't be
    // redrawn locally, so don't surface the e-receipt overlay, since the receipt box already shows the pending map.
    const canShowDistanceEReceipt = isMapDistanceRequest && !isPendingReceiptRegeneration;
    // The Expand button opens the full-screen receipt on the stored map. While regeneration is pending that map is
    // stale and can't be redrawn locally, so disable Expand for map distance requests until the refreshed receipt arrives.
    const shouldDisableExpandReceipt = isMapDistanceRequest && isPendingReceiptRegeneration;
    const hasReceipt = hasReceiptTransactionUtils(displayedTransaction);
    // Multi-page PDFs need a page count badge.
    const receiptPageCount = displayedTransaction?.receipt?.pageCount ?? 0;
    const isTransactionScanning = isScanning(displayedTransaction);
    const didReceiptScanSucceed = hasReceipt && didReceiptScanSucceedTransactionUtils(transaction);
    const isInvoice = isInvoiceReport(moneyRequestReport);
    const deviceHasHoverSupport = hasHoverSupport();

    // Flags for allowing or disallowing editing an expense
    // Used for non-restricted fields such as: description, category, tag, billable, etc...
    const isEditable = !!canUserPerformWriteActionReportUtils(report, isReportArchived) && !readonly;
    const canInteractWithReport = !!canUserInteractWithReport(report, isReportArchived);
    const isActionTakenByCurrentUser = isMoneyRequestAction(parentReportAction) && wasActionTakenByCurrentUser(parentReportAction, currentUserAccountID);
    const companyCardPageURL = `${environmentURL}/${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(report?.policyID)}`;
    const connectionLink = getBrokenConnectionUrlToFixPersonalCard(personalCardsWithBrokenConnection, environmentURL, buildDynamicRoute);

    const canEditReceipt =
        isEditable &&
        canEditFieldOfMoneyRequest({
            reportAction: parentReportAction,
            reportActions: parentReportActions,
            fieldToEdit: CONST.EDIT_REQUEST_FIELD.RECEIPT,
            isChatReportArchived,
            reportNameValuePairs,
            transaction,
            report: moneyRequestReport,
            policy,
            rules,
        });

    let iouType;
    if (isTrackExpense) {
        iouType = CONST.IOU.TYPE.TRACK;
    } else {
        iouType = isInvoice ? CONST.IOU.TYPE.INVOICE : CONST.IOU.TYPE.SUBMIT;
    }

    const receiptURIs = hasReceipt ? getThumbnailAndImageURIs(displayedTransaction) : undefined;
    const isReceiptPDF = Str.isPDF(receiptURIs?.filename ?? '');
    const isEReceiptTransaction = !!displayedTransaction && !hasReceiptSource(displayedTransaction) && hasEReceipt(displayedTransaction);
    const canZoomReceipt = hasReceipt && !isLoading && !isEReceiptTransaction && !!receiptURIs?.image;
    // Disable the hover-zoom wrapper while the distance map is regenerating. This also resets the shared hover state,
    // so the e-receipt overlay waits for a fresh pointer move instead of flashing during the regeneration → new-source gap.
    const canHoverZoomReceipt = canZoomReceipt && !isPendingReceiptRegeneration;
    const pendingAction = transaction?.pendingAction;
    // Need to return undefined when we have pendingAction to avoid the duplicate pending action
    const getPendingFieldAction = (fieldPath: TransactionPendingFieldsKey) => {
        if (hasParentPendingAction) {
            return undefined;
        }
        if (isDisplayedInWideRHP) {
            return transaction?.pendingFields?.[fieldPath] ?? pendingAction;
        }

        return pendingAction ? undefined : transaction?.pendingFields?.[fieldPath];
    };

    const transactionToCheck = updatedTransaction ?? transaction;
    const doesTransactionHaveReceipt = !!transactionToCheck?.receipt && !isEmptyObject(transactionToCheck?.receipt);
    // Empty state for invoices should be displayed only in WideRHP
    const shouldShowReceiptEmptyState = (isDisplayedInWideRHP || !isInvoice) && !hasReceipt && !!transactionToCheck && !doesTransactionHaveReceipt;
    const isMarkAsCash = parentReport && currentUserLogin ? isMarkAsCashActionForTransaction(currentUserLogin, currentUserAccountID, parentReport, transactionViolations, policy) : false;

    const routeDistanceMeters = transaction?.comment?.customUnit?.routeDistanceMeters;
    const distanceUnit = transaction?.comment?.customUnit?.distanceUnit;

    const imageViolations = [];
    const allViolations = [];
    const filteredViolations = filterReceiptViolations(transactionViolations ?? []);
    for (const violation of filteredViolations) {
        const isReceiptFieldViolation = receiptFieldViolationNames.has(violation.name);
        const isReceiptImageViolation = receiptImageViolationNames.has(violation.name);
        const isRTERViolation = violation.name === CONST.VIOLATIONS.RTER;
        if (isReceiptFieldViolation || isReceiptImageViolation || isRTERViolation) {
            const cardID = violation.data?.cardID;
            const card = cardID ? cardList?.[cardID] : undefined;
            const violationMessage = ViolationsUtils.getViolationTranslation({
                dateFnsLocale,
                violation,
                translate,
                convertToDisplayString,
                canEdit: isActionTakenByCurrentUser && isEditable,
                companyCardPageURL,
                connectionLink,
                card,
                isMarkAsCash,
                routeDistanceMeters,
                distanceUnit,
                policyVendors,
                transactionCurrency: transaction?.currency,
            });
            allViolations.push(violationMessage);
            if (isReceiptImageViolation || isRTERViolation) {
                imageViolations.push(violationMessage);
            }
        }
    }
    const [receiptImageViolations, receiptViolations] = [imageViolations, allViolations];

    const receiptRequiredViolation = transactionViolations?.some((violation) => violation.name === CONST.VIOLATIONS.RECEIPT_REQUIRED);
    const itemizedReceiptRequiredViolation = transactionViolations?.some((violation) => violation.name === CONST.VIOLATIONS.ITEMIZED_RECEIPT_REQUIRED);
    const customRulesViolation = transactionViolations?.some((violation) => violation.name === CONST.VIOLATIONS.CUSTOM_RULES);

    const errorsWithoutReportCreation = {
        ...transaction?.errorFields?.scan,
        ...(transaction?.errorFields?.route ?? transaction?.errorFields?.waypoints ?? transaction?.errors),
        ...parentReportAction?.errors,
    };
    const reportCreationError = getCreationReportErrors(report) ? getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage') : {};
    const hasReceiptUploadError = Object.values(errorsWithoutReportCreation).some((error) => isReceiptError(error));

    // Whether to show receipt audit result (e.g.`Verified`, `Issue Found`) and messages (e.g. `Receipt not verified. Please confirm accuracy.`)
    // `!!(receiptViolations.length || didReceiptScanSucceed)` is for not showing `Verified` when `receiptViolations` is empty and `didReceiptScanSucceed` is false.
    const shouldShowAuditMessage =
        !isTransactionScanning &&
        (hasReceipt || !!receiptRequiredViolation || !!itemizedReceiptRequiredViolation || !!customRulesViolation) &&
        !!(receiptViolations.length || didReceiptScanSucceed) &&
        isGroupPolicyByType(policy?.type);
    const shouldShowReceiptAudit = !isInvoice && (shouldShowReceiptEmptyState || hasReceipt || hasReceiptUploadError);

    // Map/route distance expenses carry a generated map e-receipt (no real uploaded file), so they should not
    // surface a receipt-upload error on a create/report failure - the transaction's own generic error should be
    // shown instead. Odometer / pure-manual distance flows can have a real uploaded file, so the fallback is kept
    // for them (isMapBasedDistanceRequest is false for those).
    const fallbackReceiptError =
        hasReceiptUploadError || isEmptyObject(reportCreationError) || !hasReceipt || !transaction?.receipt || isMapDistanceRequest
            ? {}
            : getMicroSecondOnyxErrorObject({
                  error: CONST.IOU.RECEIPT_ERROR,
                  source: transaction.receipt.source?.toString() ?? '',
                  filename: transaction.receipt.filename ?? '',
              });

    let errors;
    if (hasReceiptUploadError) {
        errors = errorsWithoutReportCreation;
    } else if (!isEmptyObject(fallbackReceiptError)) {
        errors = {...errorsWithoutReportCreation, ...fallbackReceiptError};
    } else {
        errors = isEmptyObject(errorsWithoutReportCreation) ? reportCreationError : errorsWithoutReportCreation;
    }
    const hasErrors = !isEmptyObject(errors);
    // Read error values before callbacks capture them so the compiler can keep their scopes memoized.
    const hasReceiptFeedbackErrors = !isEmptyValueObject(errors ?? {});
    const showReceiptErrorWithEmptyState = shouldShowReceiptEmptyState && !hasReceipt && hasErrors;

    // The moved expense's receipt scan message is informational: the expense moved fine, only its scan did not start.
    // Dismissing it clears the scan field like a plain error, so it must not report a creation-failure telemetry event.
    const isShowingScanErrorOnly = isTransactionShowingScanErrorOnly(transaction) && isEmptyObject(parentReportAction?.errors) && isEmptyObject(reportCreationError);

    const retryableReceiptError = Object.values(errors ?? {}).find((error): error is ReceiptError => isReceiptError(error));
    const receiptRetryContext: ReceiptRetryContext | undefined = retryableReceiptError
        ? {
              receiptError: retryableReceiptError,
              transaction,
              iouReport: moneyRequestReport,
              iouActionID: parentReportAction?.reportActionID,
              transactionThreadReportID: report?.reportID,
              policyParams: {policy, policyCategories, policyTagList},
              isVendorMatchingBetaEnabled,
              rules,
              isSelfTourViewed: !!isSelfTourViewed,
              isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
              isTrackIntentUser: isTrackOnboardingChoice(introSelected?.choice),
              delegateAccountID,
              formatPhoneNumber,
              getCurrencyDecimals,
              transactionReport,
              transactionThreadReport: resolvedTransactionThreadReport,
              transactionViolations: rawTransactionViolations,
              currentUserPersonalDetails: currentUserPersonalDetail,
              introSelected,
          }
        : undefined;

    const canRetryUpload = !!receiptRetryContext && canRetryReceiptUpload(receiptRetryContext);

    const retryReceiptUploadAndClearError = async () => {
        if (!receiptRetryContext) {
            return;
        }

        const personalDetailsByLogins = getPersonalDetailsByLogin();
        try {
            const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
            await retryReceiptUpload({...receiptRetryContext, personalDetailsByLogins, conciergeChat}, () =>
                clearReceiptUploadError({
                    transactionID: transaction?.transactionID,
                    reportID: parentReportAction?.reportID ?? report?.reportID,
                    reportActionID: parentReportAction?.reportActionID,
                    reportIDWithCreationError: report?.reportID,
                }),
            );
        } catch (error: unknown) {
            Log.alert('[ReceiptRetry] Retry failed unexpectedly', {error});
        }
    };

    const transactionAndReportActionErrors = {
        ...transaction?.errors,
        ...parentReportAction?.errors,
    };

    const dismissReceiptError = () => {
        if (!report?.reportID) {
            return;
        }

        // A skipped scan is not a creation failure, so clear it directly and skip the creation-error tracking below.
        if (isShowingScanErrorOnly) {
            if (transaction?.transactionID) {
                clearError(transaction.transactionID);
            }
            return;
        }

        // Track expense creation errors to Sentry when the user dismisses them
        if (!isEmptyObject(errors)) {
            let errorType: ValueOf<typeof CONST.TELEMETRY.EXPENSE_ERROR_TYPE>;
            let errorSource: ValueOf<typeof CONST.TELEMETRY.EXPENSE_ERROR_SOURCE>;

            if (!isEmptyObject(reportCreationError)) {
                errorType = CONST.TELEMETRY.EXPENSE_ERROR_TYPE.REPORT_CREATION_FAILED;
                errorSource = CONST.TELEMETRY.EXPENSE_ERROR_SOURCE.REPORT_CREATION;
            } else if (parentReportAction?.errors && !isEmptyObject(parentReportAction.errors)) {
                errorType = CONST.TELEMETRY.EXPENSE_ERROR_TYPE.TRANSACTION_MISSING;
                errorSource = CONST.TELEMETRY.EXPENSE_ERROR_SOURCE.REPORT_ACTION;
            } else {
                errorType = CONST.TELEMETRY.EXPENSE_ERROR_TYPE.TRANSACTION_MISSING;
                errorSource = CONST.TELEMETRY.EXPENSE_ERROR_SOURCE.TRANSACTION;
            }

            const errorValue = Object.values(errors).at(0);
            const errorMessage = typeof errorValue === 'string' ? errorValue : JSON.stringify(errorValue);
            const isRequestPending = transaction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
            const isTransactionMissing = !transaction?.transactionID && !!linkedTransactionID;

            trackExpenseCreationError(null, {
                errorType,
                errorSource,
                reportID: report.reportID,
                transactionID: linkedTransactionID,
                hasReceipt,
                pendingAction: transaction?.pendingAction,
                iouType,
                errorMessage,
                isRequestPending,
                isTransactionMissing,
            });
        }
        if (transaction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
            if (chatReport?.reportID && getCreationReportErrors(chatReport)) {
                navigateToConciergeChatAndDeleteReport(
                    chatReport.reportID,
                    conciergeReportID,
                    currentUserAccountID,
                    introSelected,
                    isSelfTourViewed,
                    hasCompletedGuidedSetupFlow,
                    chatReportOwnerPersonalDetail,
                    currentUserPersonalDetail,
                    conciergePersonalDetail,
                    true,
                    true,
                );
                return;
            }
            if (parentReportAction) {
                const backToRoute = routeBackTo ?? Navigation.getActiveRoute();
                setDeleteTransactionNavigateBackUrl(backToRoute);
                cleanUpMoneyRequest({
                    transactionID: transaction?.transactionID ?? linkedTransactionID,
                    currentUserAccountID,
                    reportAction: parentReportAction,
                    reportID: report.reportID,
                    transactionThreadReport: parentReportActionChildReport,
                    iouReport,
                    iouReportTransactions,
                    chatReport: chatIOUReport,
                    isChatIOUReportArchived,
                    originalReportID,
                    getCurrencyDecimals,
                    isOffline,
                    isSingleTransactionView: true,
                    policy,
                    parentHierarchicalReports: reportsParentHierarchy,
                    relatedReportActions,
                    chatReportActions: chatIOUReportActions,
                });
                return;
            }
        }

        if (!transaction?.transactionID) {
            if (!linkedTransactionID) {
                return;
            }
            clearError(linkedTransactionID);
            clearAllRelatedReportActionErrors({
                reportID: report.reportID,
                reportAction: parentReportAction,
                originalReportID,
                isOffline,
                reports: reportsParentHierarchy,
                reportActions: relatedReportActions,
            });
            return;
        }
        if (!isEmptyObject(transactionAndReportActionErrors)) {
            revert(transaction, getLastFailedModifiedExpense(report?.reportID));
        }
        if (!isEmptyObject(errorsWithoutReportCreation)) {
            clearError(transaction.transactionID);
            clearAllRelatedReportActionErrors({
                reportID: report.reportID,
                reportAction: parentReportAction,
                originalReportID,
                isOffline,
                reports: reportsParentHierarchy,
                reportActions: relatedReportActions,
            });
        }
        if (!isEmptyObject(reportCreationError)) {
            if (isInNarrowPaneModal) {
                Navigation.goBack();
            }
            navigateToConciergeChatAndDeleteReport(
                report.reportID,
                conciergeReportID,
                currentUserAccountID,
                introSelected,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                reportOwnerPersonalDetail,
                currentUserPersonalDetail,
                conciergePersonalDetail,
                true,
                true,
            );
        }
    };

    let receiptStyle: StyleProp<ViewStyle>;
    if (fillSpace && shouldShowReceiptEmptyState) {
        receiptStyle = styles.h100;
    } else if (fillSpace) {
        receiptStyle = styles.flexibleHeight;
    } else {
        receiptStyle = shouldUseNarrowLayout ? styles.expenseViewImageSmall : styles.expenseViewImage;
    }

    const showBorderlessLoading = isLoading && fillSpace;

    // Map distance receipts show both hover actions just like regular receipts, so we don't exclude isMapDistanceRequest here.
    // Adding a receipt changes the expense, so it takes the same expense-level permission the rest of the edit flow uses.
    const canShowReceiptActions = hasReceipt && !isLoading && isEditable && canCurrentUserEditExpense(parentReportAction, moneyRequestReport, policy, rules) && !mergeTransactionID;

    // Expanding only opens the receipt to look at, so it asks for none of the permission above
    const canExpandReceipt = hasReceipt && !isLoading && !mergeTransactionID && !readonly && canInteractWithReport;

    // Show the count badge only after a multi-page PDF receipt loads. Map distance receipts render as an e-receipt card, so their stored PDF page count is never shown.
    const shouldShowReceiptPageCount = receiptPageCount > 1 && isReceiptPDF && !isLoading && !isMapDistanceRequest;

    // Pages can only be flipped where ReportActionItemImage renders the real PDF over the thumbnail (hover-capable
    // devices, using the same eligibility check ReportActionItemImage applies to its own overlay). Elsewhere only a
    // page 1 thumbnail exists, so the static count badge stays.
    const canFlipReceiptPages = shouldShowReceiptPageCount && canZoomReceipt && deviceHasHoverSupport && canOverlayReceiptPDF(displayedTransaction);

    const isCurrentReceiptPDFPagesState = receiptPDFPagesState.source === displayedReceiptSource;
    const receiptPage = isCurrentReceiptPDFPagesState ? Math.min(receiptPDFPagesState.page, receiptPageCount || CONST.RECEIPT.FIRST_PDF_PAGE) : CONST.RECEIPT.FIRST_PDF_PAGE;

    // Shown before the PDF loads, with its buttons disabled, so the badge doesn't change size once it can flip.
    // A PDF that fails to load leaves only the page 1 thumbnail, so the static badge comes back.
    const hasReceiptPDFFailed = isCurrentReceiptPDFPagesState && receiptPDFPagesState.status === 'failed';
    const shouldShowReceiptPageNavigator = canFlipReceiptPages && !hasReceiptPDFFailed;
    const isReceiptPDFLoading = !isCurrentReceiptPDFPagesState || receiptPDFPagesState.status !== 'loaded';

    const receiptPendingAction = isDistanceRequest ? getPendingFieldAction('waypoints') : getPendingFieldAction('receipt');
    const isReceiptOfflinePending = isOffline && !!receiptPendingAction;
    const doesReceiptFeedbackApplyOpacity = !canExpandReceipt && shouldApplyPendingOpacity(isOffline, receiptPendingAction, hasReceiptFeedbackErrors);
    const shouldApplyReceiptOpacity = isReceiptOfflinePending && !doesReceiptFeedbackApplyOpacity;
    const receiptAuditMessagesRow = (
        <View style={[styles.mt3, !hasErrors && isDisplayedInWideRHP && styles.mb3]}>
            <ReceiptAuditMessages notes={receiptImageViolations} />
        </View>
    );

    const setReceiptFile = (files: FileObject[]) => {
        if (files.length === 0) {
            return;
        }

        const file = files.at(0);

        // The wide RHP picker only runs on web, where picked files are always Files.
        if (!(file instanceof File) || !linkedTransactionID) {
            return;
        }
        const source = URL.createObjectURL(file);
        replaceReceipt({
            isVendorMatchingBetaEnabled,
            transaction,
            file,
            source,
            transactionPolicy: policy,
            transactionPolicyCategories: policyCategories,
            transactionPolicyTagList: policyTagList,
            transactionViolations: rawTransactionViolations,
            transactionReport,
            delegateAccountID,
            currentUserPersonalDetails: currentUserPersonalDetail,
            transactionThreadReport: resolvedTransactionThreadReport,
        });
    };

    // For empty receipt should be fullHeight
    // For the rest, expand to match the content
    return (
        <View style={fillSpace ? styles.flex1 : styles.pRelative}>
            {shouldShowReceiptAudit && (
                <OfflineWithFeedback pendingAction={getPendingFieldAction('receipt')}>
                    <ReceiptAudit
                        notes={receiptViolations}
                        shouldShowAuditResult={!!shouldShowAuditMessage}
                        hasReceiptUploadError={hasReceiptUploadError}
                    />
                </OfflineWithFeedback>
            )}
            {shouldShowReceiptEmptyState && (
                <OfflineWithFeedback
                    pendingAction={getPendingFieldAction('receipt')}
                    style={[styles.mt3, !hasErrors && styles.mb3, styles.flex1]}
                    contentContainerStyle={styles.flex1}
                >
                    <ReceiptEmptyState
                        disabled={!canEditReceipt}
                        sentryLabel={CONST.SENTRY_LABEL.MONEY_REQUEST_VIEW.RECEIPT_EMPTY_STATE}
                        onPress={() => {
                            if (!transaction?.transactionID || !report?.reportID) {
                                return;
                            }
                            Navigation.navigate(
                                createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_SCAN.getRoute(CONST.IOU.ACTION.EDIT, iouType, transaction.transactionID, report.reportID)),
                            );
                        }}
                        isThumbnail={!canEditReceipt}
                        isInMoneyRequestView
                        style={receiptStyle}
                        isDisplayedInWideRHP={isDisplayedInWideRHP}
                        setReceiptFile={setReceiptFile}
                    />
                </OfflineWithFeedback>
            )}
            {(hasReceipt || hasErrors) && (
                <OfflineWithFeedback
                    shouldDisableOpacity={canExpandReceipt}
                    pendingAction={receiptPendingAction}
                    errors={errors}
                    errorRowStyles={[styles.mh4, !shouldShowReceiptEmptyState && styles.mt3]}
                    onClose={() => {
                        if (!transaction?.transactionID && !linkedTransactionID) {
                            return;
                        }

                        const errorEntries = Object.entries(errors ?? {});
                        const errorMessages = mapValues(Object.fromEntries(errorEntries), (error) => error);
                        const hasReceiptError = Object.values(errorMessages).some((error) => isReceiptError(error));

                        if (!hasReceiptError) {
                            dismissReceiptError();
                            return;
                        }

                        showConfirmModal({
                            title: translate('iou.dismissReceiptError'),
                            prompt: translate('iou.dismissReceiptErrorConfirmation'),
                            confirmText: translate('common.dismiss'),
                            cancelText: translate('common.cancel'),
                            shouldShowCancelButton: true,
                            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                        }).then((result) => {
                            if (result.action !== ModalActions.CONFIRM) {
                                return;
                            }
                            dismissReceiptError();
                        });
                    }}
                    dismissError={dismissReceiptError}
                    onRetryReceiptUpload={canRetryUpload ? retryReceiptUploadAndClearError : undefined}
                    style={[shouldShowAuditMessage ? styles.mt3 : styles.mv3, !showReceiptErrorWithEmptyState && styles.flex1]}
                    contentContainerStyle={styles.flex1}
                >
                    {hasReceipt && (
                        <View
                            ref={receiptContainerRef}
                            style={[styles.getMoneyRequestViewImage(showBorderlessLoading), receiptStyle, showBorderlessLoading && styles.flex1]}
                            onMouseEnter={() => {
                                if (isLoading) {
                                    return;
                                }
                                hoverBind.onMouseEnter();
                            }}
                            // `onMouseEnter` alone isn't enough to keep `hovered` in sync: when `hovered` resets while
                            // the cursor is already over the receipt (e.g. after closing the RHP) or `onMouseEnter` fires
                            // while the receipt is still loading, no new `mouseenter` event occurs, so we re-sync on mouse move.
                            onMouseMove={() => {
                                if (isLoading || hovered) {
                                    return;
                                }
                                hoverBind.onMouseEnter();
                            }}
                            onMouseLeave={hoverBind.onMouseLeave}
                        >
                            {/* Defer to outer feedback only when its pending action and errors actually produce opacity. */}
                            <View style={[styles.flex1, shouldApplyReceiptOpacity && styles.offlineFeedbackPending]}>
                                <ReceiptHoverZoom
                                    isEnabled={canHoverZoomReceipt}
                                    hoverContainerRef={receiptContainerRef}
                                >
                                    {({isHovering}) => (
                                        <>
                                            <ReportActionItemImage
                                                shouldUseThumbnailImage={!fillSpace}
                                                shouldUseFullHeight={fillSpace}
                                                canZoomReceipt={canZoomReceipt}
                                                pdfPage={canFlipReceiptPages ? receiptPage : undefined}
                                                onPDFLoadSuccess={() =>
                                                    setReceiptPDFPagesState((prev) => ({
                                                        source: displayedReceiptSource,
                                                        page: prev.source === displayedReceiptSource ? prev.page : CONST.RECEIPT.FIRST_PDF_PAGE,
                                                        status: 'loaded',
                                                    }))
                                                }
                                                onPDFLoadFailure={() => setReceiptPDFPagesState({source: displayedReceiptSource, page: CONST.RECEIPT.FIRST_PDF_PAGE, status: 'failed'})}
                                                thumbnail={receiptURIs?.thumbnail}
                                                fileExtension={receiptURIs?.fileExtension}
                                                isThumbnail={receiptURIs?.isThumbnail}
                                                image={receiptURIs?.image}
                                                isLocalFile={receiptURIs?.isLocalFile}
                                                filename={receiptURIs?.filename}
                                                transaction={updatedTransaction ?? transaction}
                                                enablePreviewModal
                                                shouldUseCachedMapWhenOffline
                                                readonly={readonly || !canEditReceipt}
                                                mergeTransactionID={mergeTransactionID}
                                                report={report}
                                                onLoad={() => setIsLoading(false)}
                                                onLoadFailure={() => setIsLoading(false)}
                                            />
                                            {canShowDistanceEReceipt && isHovering && !!displayedTransaction && <HoveredDistanceEReceipt transaction={displayedTransaction} />}
                                        </>
                                    )}
                                </ReceiptHoverZoom>
                            </View>
                            {shouldShowReceiptPageNavigator && (
                                <ReceiptPageNavigator
                                    page={receiptPage}
                                    pageCount={receiptPageCount}
                                    isLoading={isReceiptPDFLoading}
                                    onChangePage={(page) => setReceiptPDFPagesState({source: displayedReceiptSource, page, status: 'loaded'})}
                                    getLabel={(page) => translate('receipt.pageCount', {page, pageCount: receiptPageCount})}
                                />
                            )}
                            {shouldShowReceiptPageCount && !shouldShowReceiptPageNavigator && (
                                <Badge
                                    text={translate('receipt.pageCount', {page: CONST.RECEIPT.FIRST_PDF_PAGE, pageCount: receiptPageCount})}
                                    badgeStyles={[styles.receiptPageCountBadge, styles.pointerEventsNone]}
                                />
                            )}
                            {canExpandReceipt && (
                                <View
                                    style={[styles.receiptActionButtonsContainer, styles.pointerEventsBoxNone, !hovered && !isPickerOpen && deviceHasHoverSupport && styles.opacity0]}
                                    dataSet={{[CONST.RECEIPT.HOVER_ZOOM_EXCLUDED_ELEMENT]: true}}
                                >
                                    {canShowReceiptActions && (
                                        <AttachmentPicker acceptedFileTypes={[...CONST.API_ATTACHMENT_VALIDATIONS.ALLOWED_RECEIPT_EXTENSIONS]}>
                                            {({openPicker}) => (
                                                <Tooltip text={translate('receipt.addAdditionalReceipt')}>
                                                    <PressableWithoutFeedback
                                                        ref={addButtonRef}
                                                        onPress={() => {
                                                            setIsPickerOpen(true);
                                                            resetButtonHoverState(addButtonRef);
                                                            const onPickerClosed = () => {
                                                                setIsPickerOpen(false);
                                                                if (isElementHovered(receiptContainerRef)) {
                                                                    hoverBind.onMouseEnter();
                                                                }
                                                            };
                                                            openPicker({
                                                                onPicked: (files) => {
                                                                    onPickerClosed();
                                                                    validateFiles(files, undefined, {isValidatingReceipts: false});
                                                                },
                                                                onCanceled: onPickerClosed,
                                                            });
                                                        }}
                                                        style={styles.receiptActionButton}
                                                        hoverStyle={styles.buttonDefaultHovered}
                                                        accessibilityLabel={translate('receipt.addAdditionalReceipt')}
                                                        role={CONST.ROLE.BUTTON}
                                                        sentryLabel={CONST.SENTRY_LABEL.RECEIPT.ADD_ATTACHMENT_BUTTON}
                                                    >
                                                        <Icon
                                                            src={lazyIcons.ReceiptPlus}
                                                            height={variables.iconSizeSmall}
                                                            width={variables.iconSizeSmall}
                                                            fill={theme.icon}
                                                        />
                                                    </PressableWithoutFeedback>
                                                </Tooltip>
                                            )}
                                        </AttachmentPicker>
                                    )}
                                    {canTranslate && deviceHasHoverSupport && (
                                        // TODO: The spec switches this tooltip to `View original` once translated. Add it when design confirms what the thumbnail shows then.
                                        <Tooltip text={translate('receipt.translate')}>
                                            <PressableWithoutFocus
                                                onPress={() => {
                                                    startTranslation();
                                                    Navigation.navigate(
                                                        ROUTES.TRANSACTION_RECEIPT.getRoute(report?.reportID, displayedTransaction?.transactionID, readonly || !canEditReceipt),
                                                    );
                                                }}
                                                disabled={isTranslateDisabled}
                                                style={styles.receiptActionButton}
                                                disabledStyle={styles.buttonOpacityDisabled}
                                                hoverStyle={styles.buttonDefaultHovered}
                                                accessibilityLabel={translate('receipt.translate')}
                                                role={CONST.ROLE.BUTTON}
                                                sentryLabel={CONST.SENTRY_LABEL.RECEIPT.TRANSLATE_BUTTON}
                                            >
                                                <Icon
                                                    src={lazyIcons.Translate}
                                                    height={variables.iconSizeSmall}
                                                    width={variables.iconSizeSmall}
                                                    fill={theme.icon}
                                                />
                                            </PressableWithoutFocus>
                                        </Tooltip>
                                    )}
                                    <Tooltip text={translate('reportActionCompose.expand')}>
                                        <PressableWithoutFocus
                                            onPress={() =>
                                                Navigation.navigate(
                                                    ROUTES.TRANSACTION_RECEIPT.getRoute(report?.reportID, (updatedTransaction ?? transaction)?.transactionID, readonly || !canEditReceipt),
                                                )
                                            }
                                            disabled={shouldDisableExpandReceipt}
                                            style={styles.receiptActionButton}
                                            disabledStyle={styles.buttonOpacityDisabled}
                                            hoverStyle={styles.buttonDefaultHovered}
                                            accessibilityLabel={translate('accessibilityHints.viewAttachment')}
                                            role={CONST.ROLE.BUTTON}
                                            sentryLabel={CONST.SENTRY_LABEL.RECEIPT.ENLARGE_BUTTON}
                                        >
                                            <Icon
                                                src={lazyIcons.Expand}
                                                height={variables.iconSizeSmall}
                                                width={variables.iconSizeSmall}
                                                fill={theme.icon}
                                            />
                                        </PressableWithoutFocus>
                                    </Tooltip>
                                </View>
                            )}
                        </View>
                    )}
                    {/* For WideRHP (fillSpace is true), we need to wait for the image to load to get the correct size, then display the violation message to avoid the jumping issue.
                        Otherwise (when fillSpace is false), we use a fixed size, so there's no need to wait for the image to load. */}
                    {!hasReceiptUploadError && !!shouldShowAuditMessage && hasReceipt && (!isLoading || !fillSpace) && receiptAuditMessagesRow}
                </OfflineWithFeedback>
            )}
            {!shouldShowReceiptEmptyState && !hasReceipt && <View style={{marginVertical: 6}} />}
            {!hasReceiptUploadError && !!shouldShowAuditMessage && !hasReceipt && receiptAuditMessagesRow}
            {PDFValidationComponent}
        </View>
    );
}

export default MoneyRequestReceiptView;
