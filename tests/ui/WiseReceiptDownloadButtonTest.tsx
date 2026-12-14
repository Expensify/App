import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import WiseReceiptDownloadButton from '@components/WisePaymentSummary/components/WiseReceiptDownloadButton';

import useNetwork from '@hooks/useNetwork';

import fileDownload from '@libs/fileDownload';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/fileDownload', () => jest.fn(() => Promise.resolve()));
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
const mockShowOfflineModal = jest.fn();
const mockShowDownloadErrorModal = jest.fn();
jest.mock('@hooks/useAlertModals', () => jest.fn(() => ({showOfflineModal: mockShowOfflineModal, showDownloadErrorModal: mockShowDownloadErrorModal})));

const REPORT_ID = '1';
const POLICY_ID = 'ABC123';
const MOVED_TO_POLICY_ID = 'DEF456';
const EMPLOYEE_ACCOUNT_ID = 1;
const PAYER_ACCOUNT_ID = 2;
const APPROVER_ACCOUNT_ID = 3;

type RenderOptions = {
    isWiseReceiptAvailable?: boolean;
    currentUserAccountID?: number;
    policyRole?: Policy['role'];

    /** Null for a payment made before the backend recorded the workspace that paid */
    paymentPolicyID?: string | null;

    /** The workspace the report is in now, which the viewer has policyRole on */
    reportPolicyID?: string;
};

function buildPayAction(isWiseReceiptAvailable: boolean, paymentPolicyID: string | undefined): ReportAction {
    return createMock<ReportAction>({
        reportActionID: '10',
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        created: '2026-11-05 10:00:00.000',
        actorAccountID: PAYER_ACCOUNT_ID,
        message: {
            type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
            paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            fee: 129,
            rate: 0.7743,
            debitedAmount: 13044,
            creditedAmount: 10000,
            currency: CONST.CURRENCY.USD,
            creditedCurrency: CONST.CURRENCY.GBP,
            isWiseReceiptAvailable,
            paymentPolicyID,
        },
    });
}

async function renderButton({
    isWiseReceiptAvailable = true,
    currentUserAccountID = EMPLOYEE_ACCOUNT_ID,
    policyRole = CONST.POLICY.ROLE.USER,
    paymentPolicyID = POLICY_ID,
    reportPolicyID = POLICY_ID,
}: RenderOptions = {}) {
    const payAction = buildPayAction(isWiseReceiptAvailable, paymentPolicyID ?? undefined);
    await Onyx.set(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, createMock<Report>({reportID: REPORT_ID, policyID: reportPolicyID, ownerAccountID: EMPLOYEE_ACCOUNT_ID}));
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${reportPolicyID}`, createMock<Policy>({id: reportPolicyID, role: policyRole}));
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[payAction.reportActionID]: payAction});
    render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <WiseReceiptDownloadButton reportID={REPORT_ID} />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('WiseReceiptDownloadButton', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        jest.mocked(useNetwork).mockReturnValue({isOffline: false});
        await Onyx.clear();
    });

    it('stays hidden until Wise provides the receipt', async () => {
        // Given a Wise payment whose transfer has not left Wise yet, so Wise has no receipt for it
        // When the employee opens the payment details
        await renderButton({isWiseReceiptAvailable: false});

        // Then there is nothing to download, so the payment details show no download button
        expect(screen.queryByText('Download receipt')).toBeNull();
    });

    it('downloads the receipt PDF the server responds with once Wise provides it', async () => {
        // Given a Wise payment whose transfer has left Wise, so the backend flagged its receipt as available
        await renderButton();

        // When the employee taps Download receipt
        fireEvent.press(screen.getByText('Download receipt'));
        await waitForBatchedUpdatesWithAct();

        // Then the receipt of this report is posted for, and the PDF in the response is saved, since the server keeps no copy to link to
        expect(fileDownload).toHaveBeenCalledWith(
            expect.anything(),
            expect.stringContaining('GetWiseTransferReceipt'),
            `Wise_Receipt_${REPORT_ID}.pdf`,
            '',
            false,
            expect.any(FormData),
            CONST.NETWORK.METHOD.POST,
            expect.any(Function),
        );
        const [, , , , , formData] = jest.mocked(fileDownload).mock.calls.at(0) ?? [];
        expect(formData?.get('reportID')).toBe(REPORT_ID);
    });

    it('shows an error when the server has no receipt to download', async () => {
        // Given a receipt flagged as available, but the server responds with an error because Wise has no receipt for the transfer
        jest.mocked(fileDownload).mockImplementationOnce((translate, url, fileName, successMessage, shouldOpenExternalLink, formData, requestType, onDownloadFailed) => {
            onDownloadFailed?.();
            return Promise.resolve();
        });
        await renderButton();

        // When the employee taps Download receipt
        fireEvent.press(screen.getByText('Download receipt'));
        await waitForBatchedUpdatesWithAct();

        // Then the employee is told the download failed through the decision modal, which unlike Alert.alert also shows on web, instead of the web download opening the command URL in a new tab
        expect(mockShowDownloadErrorModal).toHaveBeenCalled();
    });

    it('shows the offline modal instead of downloading while offline, because the server has to fetch the receipt from Wise', async () => {
        // Given an available receipt while the device is offline
        jest.mocked(useNetwork).mockReturnValue({isOffline: true});
        await renderButton();

        // When the employee taps Download receipt
        fireEvent.press(screen.getByText('Download receipt'));
        await waitForBatchedUpdatesWithAct();

        // Then the employee is told they are offline and no download starts, since it could not reach the server
        expect(mockShowOfflineModal).toHaveBeenCalled();
        expect(fileDownload).not.toHaveBeenCalled();
    });

    it('hides from an approver who is not an admin, because the receipt shows the employee home address', async () => {
        // Given an available receipt, viewed by a workspace member who approved the report but neither submitted nor paid it
        // When the approver opens the payment details
        await renderButton({currentUserAccountID: APPROVER_ACCOUNT_ID});

        // Then there is no download button, since the server would refuse the download
        expect(screen.queryByText('Download receipt')).toBeNull();
    });

    it.each([CONST.POLICY.ROLE.ADMIN, CONST.POLICY.ROLE.PAYMENTS_ADMIN])('shows to a %s who neither submitted nor paid the report', async (policyRole) => {
        // Given an available receipt, viewed by a workspace admin or payments admin who is not part of the payment
        // When they open the payment details
        await renderButton({currentUserAccountID: APPROVER_ACCOUNT_ID, policyRole});

        // Then they can download the receipt, because their role lets them download any receipt of the workspace
        expect(screen.getByText('Download receipt')).toBeTruthy();
    });

    it('shows to the payer, who sent the transfer', async () => {
        // Given an available receipt, viewed by the member who paid the report and holds no admin role
        // When the payer opens the payment details
        await renderButton({currentUserAccountID: PAYER_ACCOUNT_ID});

        // Then the payer can download the receipt of the transfer they sent
        expect(screen.getByText('Download receipt')).toBeTruthy();
    });

    it('hides from an admin of the workspace the paid report was moved to, because only the workspace that paid gives access', async () => {
        // Given an available receipt on a report that was moved to another workspace after it was paid
        // When an admin of that other workspace, who neither submitted nor paid the report, opens the payment details
        await renderButton({currentUserAccountID: APPROVER_ACCOUNT_ID, policyRole: CONST.POLICY.ROLE.ADMIN, reportPolicyID: MOVED_TO_POLICY_ID});

        // Then there is no download button, since the server only lets the admins of the workspace that paid download the receipt
        expect(screen.queryByText('Download receipt')).toBeNull();
    });

    it('hides from an admin who did not pay, on a payment made before the backend recorded the workspace that paid', async () => {
        // Given an available receipt on a payment that has no record of the workspace that paid
        // When a workspace admin who neither submitted nor paid the report opens the payment details
        await renderButton({currentUserAccountID: APPROVER_ACCOUNT_ID, policyRole: CONST.POLICY.ROLE.ADMIN, paymentPolicyID: null});

        // Then there is no download button, since without that record the server only lets the employee and the payer download the receipt
        expect(screen.queryByText('Download receipt')).toBeNull();
    });

    it.each([
        ['employee', EMPLOYEE_ACCOUNT_ID],
        ['payer', PAYER_ACCOUNT_ID],
    ])('still shows to the %s on a payment made before the backend recorded the workspace that paid', async (_, currentUserAccountID) => {
        // Given an available receipt on a payment that has no record of the workspace that paid
        // When the employee or the payer opens the payment details
        await renderButton({currentUserAccountID, paymentPolicyID: null});

        // Then they can still download it, because their access comes from the payment itself, not from a workspace role
        expect(screen.getByText('Download receipt')).toBeTruthy();
    });
});
