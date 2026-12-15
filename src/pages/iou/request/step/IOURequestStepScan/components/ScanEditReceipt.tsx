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
import {resolveTransactionThreadReport} from '@libs/ReportActionsUtils';
import {cancelSpan} from '@libs/telemetry/activeSpans';

import getFileSource from '@pages/iou/request/step/IOURequestStepScan/utils/getFileSource';
import StepScreenDragAndDropWrapper from '@pages/iou/request/step/StepScreenDragAndDropWrapper';

import {replaceReceipt, setMoneyRequestReceipt} from '@userActions/IOU/Receipt';
import {setDraftReceiptCameraMode} from '@userActions/IOU/ReceiptPages';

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
import React from 'react';

import Camera from './Camera';

type ScanEditReceiptProps = {
    report: OnyxEntry<Report>;
    transactionID: string;
    backTo: Route | undefined;
    isEditing: boolean;
};

/**
 * ScanEditReceipt — replace an existing receipt and navigate back.
 * Simplest variant: no multi-scan, no participants, no confirmation page.
 */
function ScanEditReceipt({report, transactionID, backTo, isEditing}: ScanEditReceiptProps) {
    const {translate} = useLocalize();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isMultiPageReceiptsEnabled = isBetaEnabled(CONST.BETAS.MULTI_PAGE_RECEIPTS);
    const policy = usePolicy(report?.policyID);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${report?.policyID}`);
    const [policyTagList] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`);
    const [transactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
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
