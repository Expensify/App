import {useFullScreenLoaderActions} from '@components/FullScreenLoaderContext';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';
import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useFilesValidation from '@hooks/useFilesValidation';
import useLocalize from '@hooks/useLocalize';
import useMoneyRequestPolicyTagsForReport from '@hooks/useMoneyRequestPolicyTagsForReport';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOptimisticDraftTransactions from '@hooks/useOptimisticDraftTransactions';
import useParticipantsPolicyTags from '@hooks/useParticipantsPolicyTags';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import usePreMountDestination from '@hooks/usePreMountDestination';
import useReportAttributes from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useSelfDMReport from '@hooks/useSelfDMReport';

import {createTransaction, getMoneyRequestParticipantOptions} from '@libs/actions/IOU/MoneyRequest';
import {getExistingSplitChatReportID, resolveOptimisticSplitChatReportID, startSplitBill} from '@libs/actions/IOU/Split';
import getCurrentPositionWithinCap from '@libs/getCurrentPosition/getCurrentPositionWithinCap';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {calculateDefaultReimbursable, getExistingTransactionID, isLookingAroundSearchRoutingActive, isSelfDMSoleDestination} from '@libs/IOUUtils';
import cleanupAfterSkipConfirmSubmit from '@libs/Navigation/helpers/cleanupAfterSkipConfirmSubmit';
import {submitWithDismissFirst} from '@libs/Navigation/helpers/submitWithDismissFirst';
import {rand64} from '@libs/NumberUtils';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {resolveCurrentTaxCode} from '@libs/PolicyUtils';
import {isMoneyRequestReport as isMoneyRequestReportReportUtils} from '@libs/ReportUtils';
import {cancelSpan} from '@libs/telemetry/activeSpans';
import type {ReceiptCaptureSource} from '@libs/telemetry/ReceiptObservability';
import {getPickerCaptureSource} from '@libs/telemetry/ReceiptObservability';
import {getDefaultTaxCode, getIsFromGlobalCreate, getTaxValue} from '@libs/TransactionUtils';

import getSkipConfirmationPreMountDestinationRoute from '@pages/iou/request/step/confirmation/getSkipConfirmationPreMountDestinationRoute';
import hasLocationPermission from '@pages/iou/request/step/IOURequestStepScan/LocationPermission/hasLocationPermission';
import type {ReceiptFile} from '@pages/iou/request/step/IOURequestStepScan/types';
import buildReceiptFiles from '@pages/iou/request/step/IOURequestStepScan/utils/buildReceiptFiles';
import getFileSource from '@pages/iou/request/step/IOURequestStepScan/utils/getFileSource';
import type {ScanTransactionKey} from '@pages/iou/request/step/IOURequestStepScan/utils/getScanStepTransactionKey';
import useScanFileReadabilityCheck from '@pages/iou/request/step/IOURequestStepScan/utils/useScanFileReadabilityCheck';
import {resolveChatTargetForScan} from '@pages/iou/request/step/resolveChatTarget';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {validTransactionDraftIDsSelector, validTransactionDraftsSelector} from '@src/selectors/TransactionDraft';
import type {Report} from '@src/types/onyx';
import type {Receipt} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';

import type {OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import React, {useState} from 'react';
import Onyx from 'react-native-onyx';

import Camera from './Camera';
import {useMultiScanActions, useMultiScanState} from './MultiScanContext';

type ScanSkipConfirmationProps = WithCurrentUserPersonalDetailsProps & {
    report: OnyxEntry<Report>;
    action: IOUAction;
    iouType: IOUType;
    reportID: string;
    transactionID: string;
    /** Onyx key of the expense. This variant subscribes to all of it, since it never opens the confirmation page */
    transactionKey: ScanTransactionKey;
    backToReport: string | undefined;
};

/**
 * ScanSkipConfirmation — directly creates the transaction without showing the confirmation page.
 * Handles GPS permission flow, split bills, and direct submission.
 * Most complex variant with the most Onyx subscriptions.
 */
function ScanSkipConfirmation({report, action, iouType, reportID, transactionID, transactionKey, backToReport, currentUserPersonalDetails}: ScanSkipConfirmationProps) {
    // This variant creates the expense without opening the confirmation page, so nothing mounts on top of it when a receipt is written
    const [transaction] = useOnyx(transactionKey);
    const policy = usePolicy(report?.policyID);
    const {policyForMovingExpenses} = usePolicyForMovingExpenses();
    const isArchived = useReportIsArchived(report?.reportID);
    const selfDMReport = useSelfDMReport();
    const reportAttributesDerived = useReportAttributes();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const delegateAccountID = useDelegateAccountID();
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);

    const [personalDetails] = useAllPersonalDetails();
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const reportIDToCheck = isMoneyRequestReportReportUtils(report) ? report?.chatReportID : report?.reportID;
    const [reportDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportIDToCheck}`);
    const [draftTransactionIDs] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, {
        selector: validTransactionDraftIDsSelector,
    });
    const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);
    const {isOffline} = useNetwork();
    const isLookingAroundUser = isLookingAroundSearchRoutingActive(introSelected?.choice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND, isOffline);

    const [transactions] = useOptimisticDraftTransactions(transaction);
    const {isMultiScanEnabled} = useMultiScanState();
    const {translate, formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {convertToDisplayString, getCurrencyDecimals} = useCurrencyListActions();
    const {disableMultiScan} = useMultiScanActions();
    const {setIsLoaderVisible} = useFullScreenLoaderActions();
    const [receiptFiles, setReceiptFiles] = useState<ReceiptFile[]>([]);
    const [prevIOURequestType, setPrevIOURequestType] = useState(transaction?.iouRequestType);
    if (transaction?.iouRequestType !== prevIOURequestType) {
        setPrevIOURequestType(transaction?.iouRequestType);
        setReceiptFiles([]);
    }

    const participants = getMoneyRequestParticipantOptions({
        currentUserAccountID: currentUserPersonalDetails.accountID,
        report,
        policy,
        personalDetails,
        conciergeReportID,
        privateIsArchived: isArchived,
        rules,
        reportAttributesDerived,
        reportDraft,
        translate,
        convertToDisplayString,
        dateFnsLocale,
        formatPhoneNumber,
    });
    const participantsPolicyTags = useParticipantsPolicyTags(participants);
    // Subscribed to the report collection itself, not drafts, because a split only reuses a chat that already exists
    const [existingSplitChatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(getExistingSplitChatReportID(reportID, participants))}`);

    // Whether this expense's sole destination is the current user's self-DM. Forwarded to the cleanup helpers so the
    // LOOKING_AROUND "route to Spend > Expenses" behaviour is scoped to the self-DM case (matches the confirmation step).
    // Unlike the quick-action amount/distance paths (which OR in isSelfDM(report) as a fallback), participants are already
    // populated at component level here via getMoneyRequestParticipantOptions, so isSelfDMSoleDestination alone is sufficient.
    const isSelfDMDestination = isSelfDMSoleDestination(participants, iouType, currentUserPersonalDetails.accountID);

    const defaultTaxCode = getDefaultTaxCode(policy, transaction);
    const transactionTaxCode = resolveCurrentTaxCode(policy, (transaction?.taxCode ? transaction.taxCode : defaultTaxCode) ?? '');
    const transactionTaxAmount = transaction?.taxAmount ?? 0;
    const transactionTaxValue = transaction?.taxValue ?? getTaxValue(policy, transaction, transactionTaxCode) ?? '';

    useScanFileReadabilityCheck(transactions, draftTransactionIDs ?? [], disableMultiScan);

    const preInsertReportID = iouType === CONST.IOU.TYPE.TRACK ? (report?.reportID ?? selfDMReport?.reportID) : report?.reportID;
    const skipConfirmationPreMountRoute = getSkipConfirmationPreMountDestinationRoute(true, preInsertReportID, isLookingAroundUser, isSelfDMDestination);
    usePreMountDestination(skipConfirmationPreMountRoute);

    const cancelShutterSpans = () => {
        cancelSpan(CONST.TELEMETRY.SPAN_RECEIPT_PREPARE);
        cancelSpan(CONST.TELEMETRY.SPAN_SCAN_PROCESS_AND_NAVIGATE);
        cancelSpan(CONST.TELEMETRY.SPAN_CONFIRMATION_MOUNT);
        cancelSpan(CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION);
        cancelSpan(CONST.TELEMETRY.SPAN_ODOMETER_TO_CONFIRMATION);
        cancelSpan(CONST.TELEMETRY.SPAN_CONFIRMATION_LIST_READY);
        cancelSpan(CONST.TELEMETRY.SPAN_CONFIRMATION_RECEIPT_LOAD);
    };

    const participant = participants.at(0);
    // Resolve tags reactively from the report (money-request report vs its chat/chat-draft, plus participant); the chat report may load after first render.
    const policyTagList = useMoneyRequestPolicyTagsForReport({
        report,
        currentUserAccountID: currentUserPersonalDetails.accountID,
    });

    const submitDirectly = async (files: ReceiptFile[], locationPermissionGranted: boolean) => {
        cancelShutterSpans();

        const {chatReportID, optimisticChatReportID} = resolveChatTargetForScan({
            iouType,
            participant,
            report,
            currentUserAccountID: currentUserPersonalDetails.accountID,
        });
        const optimisticTransactionIDs = files.map(() => rand64());
        const lastOptimisticTransactionID = optimisticTransactionIDs.at(-1) ?? transactionID;
        const linkedTrackedExpenseReportAction = transaction?.linkedTrackedExpenseReportAction;
        const isFromGlobalCreate = getIsFromGlobalCreate(transaction);

        const firstReceiptFile = files.at(0);
        const [quickAction, policyRecentlyUsedCurrencies, activePolicyID, recentWaypoints, userLocation, onboarding, transactionDrafts, conciergeChat] = await Onyx.multiGet([
            ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            ONYXKEYS.RECENTLY_USED_CURRENCIES,
            ONYXKEYS.NVP_ACTIVE_POLICY_ID,
            ONYXKEYS.NVP_RECENT_WAYPOINTS,
            ONYXKEYS.USER_LOCATION,
            ONYXKEYS.NVP_ONBOARDING,
            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
            `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`,
        ]);

        // Split bill flow
        if (iouType === CONST.IOU.TYPE.SPLIT && firstReceiptFile) {
            const splitReceipt: Receipt = firstReceiptFile.file ?? {};
            splitReceipt.source = firstReceiptFile.source;
            splitReceipt.state = CONST.IOU.RECEIPT_STATE.SCAN_READY;

            const {optimisticSplitChatReportID, chatReportID: splitChatReportID} = resolveOptimisticSplitChatReportID(
                existingSplitChatReport,
                participants,
                currentUserPersonalDetails.accountID,
            );
            const splitBaseParams = {
                participants,
                currentUserLogin: currentUserPersonalDetails.login ?? '',
                currentUserAccountID: currentUserPersonalDetails.accountID,
                comment: '',
                receipt: splitReceipt,
                existingSplitChatReportID: reportID,
                existingSplitChatOnyxData: existingSplitChatReport,
                billable: false,
                category: '',
                tag: '',
                currency: transaction?.currency ?? CONST.CURRENCY.USD,
                taxCode: transactionTaxCode,
                taxAmount: transactionTaxAmount,
                taxValue: transactionTaxValue,
                quickAction,
                policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
                policyRecentlyUsedTags: undefined,
                participantsPolicyTags,
                delegateAccountID,
                formatPhoneNumber,
            };

            submitWithDismissFirst({
                executeWrite: (overrides) => {
                    startSplitBill({
                        getCurrencyDecimals,
                        ...splitBaseParams,
                        optimisticSplitChatReportID,
                        isFirstSplitInBatch: true,
                    });
                    cleanupAfterSkipConfirmSubmit(overrides.shouldHandleNavigation, {
                        report,
                        action,
                        draftTransactionIDs,
                        transactionID: getExistingTransactionID(linkedTrackedExpenseReportAction) ?? lastOptimisticTransactionID,
                        isFromGlobalCreate,
                        backToReport,
                        optimisticChatReportID: splitChatReportID,
                        linkedTrackedExpenseReportAction,
                        isLookingAroundUser,
                        isSelfDMDestination,
                    });
                },
                destinationReportID: reportID,
                telemetryContext: {
                    scenario: CONST.TELEMETRY.SUBMIT_EXPENSE_SCENARIO.SPLIT_RECEIPT,
                    iouType: CONST.IOU.TYPE.SPLIT,
                    requestType: CONST.IOU.REQUEST_TYPE.SCAN,
                    isFromGlobalCreate: !report?.reportID,
                    hasReceipt: true,
                },
            });
            return;
        }

        // Single expense flow
        if (!participant) {
            return;
        }

        const defaultReimbursable = calculateDefaultReimbursable({
            iouType,
            policy,
            policyForMovingExpenses,
            participant,
            transactionReportID: transaction?.reportID,
        });

        const baseParams = {
            isVendorMatchingBetaEnabled,
            getCurrencyDecimals,
            transactions,
            iouType,
            report,
            currentUserAccountID: currentUserPersonalDetails.accountID,
            currentUserEmail: currentUserPersonalDetails.login,
            currentUserPersonalDetails,
            backToReport,
            shouldGenerateTransactionThreadReport: false,
            isASAPSubmitBetaEnabled,
            transactionViolations,
            quickAction,
            policyRecentlyUsedCurrencies,
            introSelected,
            activePolicyID,
            files,
            participant,
            policyParams: {policy, policyTagList},
            billable: false,
            reimbursable: defaultReimbursable,
            isSelfTourViewed: hasSeenTourSelector(onboarding),
            allTransactionDrafts: validTransactionDraftsSelector(transactionDrafts),
            personalDetails,
            recentWaypoints,
            optimisticTransactionIDs,
            optimisticChatReportID,
            currentUserLocalCurrency: currentUserPersonalDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
            isDraftChatReport: !!reportDraft,
            isTrackIntentUser,
            delegateAccountID,
            conciergeChat,
            formatPhoneNumber,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
        };

        const scanDestinationReportID = iouType === CONST.IOU.TYPE.TRACK ? (report?.reportID ?? selfDMReport?.reportID) : report?.reportID;
        submitWithDismissFirst({
            isFromGlobalCreate,
            isLookingAroundUser,
            isSelfDMDestination,
            executeWrite: (overrides) => {
                // Cleanup runs after each write (not once up front) so a stalled GPS lookup can't clear the draft before the expense exists.
                const runCleanup = () =>
                    cleanupAfterSkipConfirmSubmit(overrides.shouldHandleNavigation, {
                        report,
                        action,
                        draftTransactionIDs,
                        transactionID: lastOptimisticTransactionID,
                        isFromGlobalCreate,
                        backToReport,
                        optimisticChatReportID: chatReportID,
                        linkedTrackedExpenseReportAction,
                        isLookingAroundUser,
                        isSelfDMDestination,
                    });

                if (locationPermissionGranted) {
                    if (userLocation) {
                        createTransaction({
                            ...baseParams,
                            gpsPoint: {
                                lat: userLocation.latitude,
                                long: userLocation.longitude,
                            },
                        });
                        runCleanup();
                        return;
                    }

                    getCurrentPositionWithinCap((gpsCoords) => {
                        createTransaction(gpsCoords ? {...baseParams, gpsPoint: gpsCoords} : baseParams);
                        runCleanup();
                    });
                    return;
                }
                createTransaction(baseParams);
                runCleanup();
            },
            destinationReportID: scanDestinationReportID,
            telemetryContext: {
                scenario: iouType === CONST.IOU.TYPE.TRACK ? CONST.TELEMETRY.SUBMIT_EXPENSE_SCENARIO.TRACK_EXPENSE : CONST.TELEMETRY.SUBMIT_EXPENSE_SCENARIO.REQUEST_MONEY_SCAN,
                iouType,
                requestType: CONST.IOU.REQUEST_TYPE.SCAN,
                isFromGlobalCreate: !report?.reportID,
                hasReceipt: true,
            },
        });
    };

    const submitWithGpsCheck = (files: ReceiptFile[]) => {
        const gpsRequired = transaction?.amount === 0 && iouType !== CONST.IOU.TYPE.SPLIT;
        if (!gpsRequired) {
            submitDirectly(files, false);
            return;
        }
        hasLocationPermission().then((isGranted) => submitDirectly(files, isGranted));
    };

    const processReceipts = (files: FileObject[], captureSource: ReceiptCaptureSource) => {
        const newReceiptFiles = buildReceiptFiles({
            files,
            getFileSource,
            initialTransaction: transaction,
            initialTransactionID: transactionID,
            reportID,
            shouldAcceptMultipleFiles: true,
            isMultiScanEnabled,
            transactions,
            captureSource,
        });

        if (newReceiptFiles.length === 0) {
            return;
        }

        setReceiptFiles((prev) => (isMultiScanEnabled ? [...prev, ...newReceiptFiles] : newReceiptFiles));

        if (isMultiScanEnabled) {
            return;
        }

        submitWithGpsCheck(newReceiptFiles);
    };

    const submitMultiScan = () => {
        const draftIDs = new Set(transactions.map((t) => t.transactionID).filter((id): id is string => !!id));
        const validReceiptFiles = receiptFiles.filter((rf) => draftIDs.has(rf.transactionID));
        if (validReceiptFiles.length === 0) {
            return;
        }
        submitWithGpsCheck(validReceiptFiles);
    };

    const {validateFiles, PDFValidationComponent} = useFilesValidation((files: FileObject[]) => {
        processReceipts(files, getPickerCaptureSource());
    });

    return (
        <>
            {PDFValidationComponent}
            <Camera
                onCapture={(file) => {
                    processReceipts([file], 'camera');
                }}
                onPicked={validateFiles}
                onAttachmentPickerStatusChange={setIsLoaderVisible}
                onMultiScanSubmit={submitMultiScan}
                shouldAcceptMultipleFiles
                canUpgradeReceiptQuality={false}
            />
        </>
    );
}

ScanSkipConfirmation.displayName = 'ScanSkipConfirmation';

export default withCurrentUserPersonalDetails(ScanSkipConfirmation);
