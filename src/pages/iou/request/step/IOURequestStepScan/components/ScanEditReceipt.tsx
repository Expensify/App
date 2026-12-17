import {useFullScreenLoaderActions} from '@components/FullScreenLoaderContext';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useFilesValidation from '@hooks/useFilesValidation';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import usePermissions from '@hooks/usePermissions';
import usePolicy from '@hooks/usePolicy';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import {getReceiptPages} from '@libs/ReceiptUtils';
import {resolveTransactionThreadReport} from '@libs/ReportActionsUtils';
import {cancelSpan} from '@libs/telemetry/activeSpans';

import getFileSource from '@pages/iou/request/step/IOURequestStepScan/utils/getFileSource';
import StepScreenDragAndDropWrapper from '@pages/iou/request/step/StepScreenDragAndDropWrapper';

import {replaceReceipt, setMoneyRequestReceipt} from '@userActions/IOU/Receipt';
import {replaceDraftReceiptPage, setDraftReceiptCameraMode} from '@userActions/IOU/ReceiptPages';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import type {Report} from '@src/types/onyx';
import type {ReceiptCameraMode} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';

import type {OnyxEntry} from 'react-native-onyx';

import {transactionThreadReportIDSelector} from '@selectors/ReportAction';
import {transactionDraftReceiptSelector} from '@selectors/TransactionDraft';
import {Str} from 'expensify-common';
import React from 'react';

import Camera from './Camera';

type ScanEditReceiptProps = {
    report: OnyxEntry<Report>;
    transactionID: string;
    backTo: Route | undefined;
    isEditing: boolean;

    /** Page of a draft receipt taken over several photos that the new photo replaces, counted from 1 */
    receiptPage?: string;
};

/**
 * ScanEditReceipt — replace an existing receipt and navigate back.
 * Simplest variant: no multi-scan, no participants, no confirmation page.
 */
function ScanEditReceipt({report, transactionID, backTo, isEditing, receiptPage}: ScanEditReceiptProps) {
    const {translate} = useLocalize();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isMultiPageReceiptsEnabled = isBetaEnabled(CONST.BETAS.MULTI_PAGE_RECEIPTS);
    const policy = usePolicy(report?.policyID);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${report?.policyID}`);
    const [policyTagList] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`);
    const [transactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const [draftReceipt] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${getNonEmptyStringOnyxID(transactionID)}`, {selector: transactionDraftReceiptSelector});
    const [transactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`);
    const [transactionThreadReportID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transaction?.reportID)}`, {
        selector: transactionThreadReportIDSelector(transaction?.transactionID),
    });
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`);
    const parentReportAction = useParentReportAction(report);
    const delegateAccountID = useDelegateAccountID();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();

    const {setIsLoaderVisible} = useFullScreenLoaderActions();

    const navigateBack = () => {
        // Fix for issue where navigation state is lost after returning from device settings
        // https://github.com/Expensify/App/issues/65992
        const navigationState = navigationRef.current?.getState();
        const reportsSplitNavigator = navigationState?.routes?.findLast((route) => route.name === NAVIGATORS.REPORTS_SPLIT_NAVIGATOR);
        const hasLostNavigationState = reportsSplitNavigator && !reportsSplitNavigator.state;

        if (hasLostNavigationState) {
            Navigation.navigate(backTo ?? ROUTES.INBOX);
        } else {
            Navigation.goBack(backTo);
        }
    };

    const receiptPages = getReceiptPages(draftReceipt);
    const pageIndex = Number(receiptPage) - 1;
    // Only a receipt with several pages swaps one page; a missing or out-of-range page replaces the whole receipt
    const replacedPageIndex = receiptPages.length > 1 && Number.isInteger(pageIndex) && pageIndex >= 0 && pageIndex < receiptPages.length ? pageIndex : undefined;

    const handleCapture = (file: FileObject, source: string, cameraMode?: ReceiptCameraMode) => {
        cancelSpan(CONST.TELEMETRY.SPAN_RECEIPT_PREPARE);
        if (isEditing) {
            setMoneyRequestReceipt(transactionID, source, file.name ?? '', false, file.type);
            replaceReceipt({
                isVendorMatchingBetaEnabled,
                transaction,
                file: file as File,
                source,
                transactionPolicy: policy,
                transactionPolicyCategories: policyCategories,
                transactionPolicyTagList: policyTagList,
                transactionViolations,
                transactionReport,
                delegateAccountID,
                currentUserPersonalDetails,
                transactionThreadReport: resolveTransactionThreadReport(transaction, transactionThreadReport, report, parentReportAction),
            });
        } else if (replacedPageIndex !== undefined && Str.isImage(file.name ?? '')) {
            // Replace in the receipt view retakes only the page on screen and keeps the others.
            // A PDF can't be a page, so it replaces the whole receipt below.
            replaceDraftReceiptPage(transactionID, receiptPages, replacedPageIndex, {source, filename: file.name ?? '', type: file.type ?? ''});
        } else {
            setMoneyRequestReceipt(transactionID, source, file.name ?? '', true, file.type);
            // Only receipts that can take more pages keep the camera mode, so without the beta they edit as plain receipts
            if (cameraMode && isMultiPageReceiptsEnabled) {
                setDraftReceiptCameraMode(transactionID, cameraMode);
            }
        }
        navigateBack();
    };

    const {validateFiles, PDFValidationComponent} = useFilesValidation((files: FileObject[]) => {
        const file = files.at(0);
        if (!file) {
            return;
        }
        const source = getFileSource(file);
        handleCapture(file, source);
    });

    return (
        <StepScreenDragAndDropWrapper
            headerTitle={translate('common.receipt')}
            onBackButtonPress={navigateBack}
            shouldShowWrapper
            testID="ScanEditReceipt"
        >
            {PDFValidationComponent}
            <Camera
                onCapture={handleCapture}
                onPicked={validateFiles}
                onAttachmentPickerStatusChange={setIsLoaderVisible}
                isReplacingReceipt
                canUpgradeReceiptQuality={false}
            />
        </StepScreenDragAndDropWrapper>
    );
}

ScanEditReceipt.displayName = 'ScanEditReceipt';

export default ScanEditReceipt;
