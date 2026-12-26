import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import {useModal} from '@components/Modal/Global/ModalContext';
import PayViaABADownloadModal from '@components/PayViaABADownloadModal';
import type {SearchQueryString} from '@components/Search/types';

import deferModalPresentationAfterPopoverDismiss from '@libs/deferModalPresentationAfterPopoverDismiss';
import type HttpsError from '@libs/Errors/HttpsError';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import {getDisplayNameForParticipant} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import {payViaABA, payViaABAOnSearch} from '@userActions/IOU/PayMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import noop from 'lodash/noop';
import {useState} from 'react';

import useConfirmModal from './useConfirmModal';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import useVerifyAccountAndResume from './useVerifyAccountAndResume';

type ReportToPayViaABA = Pick<Report, 'reportID' | 'ownerAccountID'>;

type PayReportsViaABAOptions = {
    shouldReimburseHeldTransactions?: boolean;
    onPaid?: () => void;

    /** Selected reports the App skipped because nothing is owed on them, which the download modal shows with the ones the backend skipped */
    skippedBeforePaymentReportIDs?: string[];
};

/**
 * Returns functions that pay reports via ABA. One downloads the ABA file for the given reports and shows its progress in a
 * download modal, the other pays all reports matching a search and builds the file in the background.
 * Locked accounts are shown the locked account modal instead, workspaces with overdue billing go to the restricted action
 * page, and unvalidated accounts verify before paying.
 * Also returns whether a payment is still in progress, so the Pay button can show a loader, and a function that tells the
 * user why reports on different workspaces can't be paid together.
 */
function usePayViaABA() {
    const {translate, formatPhoneNumber} = useLocalize();
    const {accountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const modal = useModal();
    const {showConfirmModal} = useConfirmModal();
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [isSelfTourViewed = false] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasSeenTourSelector});
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {isUserValidated, verifyAccountAndResume} = useVerifyAccountAndResume((resume?: () => void) => resume?.());
    const [isDownloadingABAFile, setIsDownloadingABAFile] = useState(false);

    const getDownloadFailedPrompt = (reports: ReportToPayViaABA[], error?: HttpsError) => {
        if (!error?.message.includes(CONST.ERROR.MISSING_ABA_DEPOSIT_ACCOUNT)) {
            return translate('common.downloadFailedDescription');
        }

        // We can say who's missing a bank account for single reports only
        const submitterAccountID = reports.length === 1 ? reports.at(0)?.ownerAccountID : undefined;
        const name = getDisplayNameForParticipant({accountID: submitterAccountID, shouldFallbackToHidden: false, formatPhoneNumber, hiddenTranslation: translate('common.hidden')});
        return name ? translate('iou.missingABADepositAccount', {name}) : translate('iou.submittersMissingABADepositAccount');
    };

    const downloadABAFile = (reports: ReportToPayViaABA[], {shouldReimburseHeldTransactions, onPaid, skippedBeforePaymentReportIDs = []}: PayReportsViaABAOptions) => {
        setIsDownloadingABAFile(true);
        const abaFileRequest = payViaABA({
            reportIDs: reports.map((report) => report.reportID),
            shouldReimburseHeldTransactions,
            introSelected,
            isSelfTourViewed,
            currentUserAccountID: accountID,
            conciergeChat,
            delegateAccountID,
            onPaid,
        }).then((result) => {
            if (!skippedBeforePaymentReportIDs.length) {
                return result;
            }

            // Nothing is owed on the reports the App skipped either, so the download modal shows them under the same reason as the backend's
            const noAmountToPayReportIDs = [...(result.skippedReportIDs[CONST.ABA_SKIPPED_REPORT_REASON.NOTHING_TO_PAY] ?? []), ...skippedBeforePaymentReportIDs];
            return {...result, skippedReportIDs: {...result.skippedReportIDs, [CONST.ABA_SKIPPED_REPORT_REASON.NOTHING_TO_PAY]: noAmountToPayReportIDs}};
        });
        deferModalPresentationAfterPopoverDismiss(() => {
            modal.showModal({component: PayViaABADownloadModal, props: {abaFileRequest, getDownloadFailedMessage: (error) => getDownloadFailedPrompt(reports, error)}});
        });
        abaFileRequest.catch(noop).finally(() => setIsDownloadingABAFile(false));
    };

    // Pay via ABA is always picked from a menu, so anything blocking it is shown once that menu has closed
    const payIfAllowed = (policy: OnyxEntry<Policy>, pay: () => void) => {
        if (isAccountLocked) {
            deferModalPresentationAfterPopoverDismiss(showLockedAccountModal);
            return;
        }
        if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
            Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
            return;
        }
        if (!isUserValidated) {
            deferModalPresentationAfterPopoverDismiss(() => verifyAccountAndResume(pay));
            return;
        }
        pay();
    };

    const payReportsViaABA = (reports: ReportToPayViaABA[], policy: OnyxEntry<Policy>, options: PayReportsViaABAOptions = {}) => {
        payIfAllowed(policy, () => downloadABAFile(reports, options));
    };

    const payAllMatchingReportsViaABA = (jsonQuery: SearchQueryString, policy: OnyxEntry<Policy>) => {
        // The export download modal opens as soon as the payment starts, so we wait for the menu to close first
        payIfAllowed(policy, () => deferModalPresentationAfterPopoverDismiss(() => payViaABAOnSearch(jsonQuery)));
    };

    // An ABA file pays from one workspace's withdrawal account
    const showDifferentWorkspacesError = () => {
        Log.info('[BulkPay] Blocking Pay via ABA: the reports are on different workspaces');
        deferModalPresentationAfterPopoverDismiss(() => {
            showConfirmModal({
                title: translate('iou.payViaABA'),
                prompt: translate('iou.payViaABADifferentWorkspaces'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
        });
    };

    return {payReportsViaABA, payAllMatchingReportsViaABA, showDifferentWorkspacesError, isDownloadingABAFile};
}

export default usePayViaABA;
