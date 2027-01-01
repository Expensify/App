import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useFilesValidation from '@hooks/useFilesValidation';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import usePermissions from '@hooks/usePermissions';
import usePersonalPolicy from '@hooks/usePersonalPolicy';

import {getFilesFromClipboardEvent} from '@libs/fileDownload/FileUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {hasOnlyPersonalPolicies as hasOnlyPersonalPoliciesUtil} from '@libs/PolicyUtils';
import {resolveTransactionThreadReport} from '@libs/ReportActionsUtils';
import {isSelfDM} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import Navigation from '@navigation/Navigation';

import {initMoneyRequest, setMoneyRequestParticipantsFromReport} from '@userActions/IOU/MoneyRequest';
import {replaceReceipt, setMoneyRequestReceipt} from '@userActions/IOU/Receipt';
import {buildOptimisticTransactionAndCreateDraft} from '@userActions/TransactionEdit';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';
import type {WebDragEvent} from '@src/types/utils/PlatformTypes';

import type {OnyxEntry} from 'react-native-onyx';

import {transactionThreadReportIDSelector} from '@selectors/ReportAction';
import {validTransactionDraftIDsSelector} from '@selectors/TransactionDraft';

type UseReceiptDropParams = {
    reportID: string;
    report: OnyxEntry<OnyxTypes.Report>;
    shouldAddOrReplaceReceipt: boolean;
    transactionID: string | undefined;
};

function useReceiptDrop({reportID, report, shouldAddOrReplaceReceipt, transactionID}: UseReceiptDropParams) {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [newParentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const [currentDate] = useOnyx(ONYXKEYS.CURRENT_DATE);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policy?.id}`);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const personalPolicy = usePersonalPolicy();
    const [hasOnlyPersonalPolicies = true] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: hasOnlyPersonalPoliciesUtil});
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [draftTransactionIDs] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, {selector: validTransactionDraftIDsSelector});
    const [policyTagList] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`);
    const [transactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${getNonEmptyStringOnyxID(transactionID)}`);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const [transactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`);
    const [transactionThreadReportID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transaction?.reportID)}`, {
        selector: transactionThreadReportIDSelector(transaction?.transactionID),
    });
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`);
    const parentReportAction = useParentReportAction(report);
    const delegateAccountID = useDelegateAccountID();

    const onFilesValidated = (files: FileObject[]) => {
        // Dropped files come from the browser, so they are always Files. Check all of them before any draft is written.
        if (files.length === 0 || !files.every((file): file is FileObject & File => file instanceof File)) {
            return;
        }

        if (shouldAddOrReplaceReceipt && transactionID) {
            const file = files.at(0);
            if (!file) {
                return;
            }
            const source = file.uri ?? URL.createObjectURL(file);
            replaceReceipt({
                isVendorMatchingBetaEnabled,
                transaction,
                file,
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
            return;
        }

        const initialTransaction = initMoneyRequest({
            reportID,
            personalPolicy,
            newIouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            report,
            parentReport: newParentReport,
            currentDate,
            hasOnlyPersonalPolicies,
            draftTransactionIDs,
        });

        for (const [index, file] of files.entries()) {
            const source = file.uri ?? URL.createObjectURL(file);
            const newTransaction =
                index === 0
                    ? initialTransaction
                    : buildOptimisticTransactionAndCreateDraft({
                          initialTransaction: initialTransaction ?? {},
                          reportID,
                      });
            const newTransactionID = newTransaction?.transactionID ?? CONST.IOU.OPTIMISTIC_TRANSACTION_ID;
            setMoneyRequestReceipt(newTransactionID, source, file.name ?? '', true, file.type);
            setMoneyRequestParticipantsFromReport(newTransactionID, report, currentUserPersonalDetails.accountID);
        }
        Navigation.navigate(
            ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(
                CONST.IOU.ACTION.CREATE,
                isSelfDM(report) ? CONST.IOU.TYPE.TRACK : CONST.IOU.TYPE.SUBMIT,
                CONST.IOU.OPTIMISTIC_TRANSACTION_ID,
                reportID,
            ),
        );
    };

    const {validateFiles, PDFValidationComponent} = useFilesValidation(onFilesValidated);

    const onReceiptDropped = (e: WebDragEvent) => {
        if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserPersonalDetails.accountID)) {
            Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
            return;
        }

        const files = getFilesFromClipboardEvent(e);
        const items = Array.from(e.dataTransfer?.items ?? []);

        if (shouldAddOrReplaceReceipt && transactionID) {
            const file = files.at(0);
            if (!file) {
                return;
            }

            validateFiles([file], items);
            return;
        }

        validateFiles(files, items, {isValidatingReceipts: true});
    };

    return {onReceiptDropped, PDFValidationComponent};
}

export default useReceiptDrop;
