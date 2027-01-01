import {act, renderHook} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import ConfirmModalWrapper from '@components/Modal/Global/ConfirmModalWrapper';
import type {ModalStateChangePayload} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PayViaABADownloadModal from '@components/PayViaABADownloadModal';
import type {PayViaABADownloadModalProps} from '@components/PayViaABADownloadModal';

import usePayViaABA from '@hooks/usePayViaABA';

import HttpsError from '@libs/Errors/HttpsError';
import Navigation from '@libs/Navigation/Navigation';

import {payViaABA, payViaABAOnSearch} from '@userActions/IOU/PayMoneyRequest';
import type {PayViaABAResult} from '@userActions/IOU/PayMoneyRequest';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import {translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockShowModal = jest.fn<Promise<ModalStateChangePayload>, [{component: unknown; props?: Partial<PayViaABADownloadModalProps>}]>(() => Promise.resolve({action: 'CLOSE'}));
jest.mock('@components/Modal/Global/ModalContext', () => ({
    ...jest.requireActual<Record<string, unknown>>('@components/Modal/Global/ModalContext'),
    useModal: () => ({showModal: mockShowModal}),
}));

/** Gets the failure message the download modal would show, from the props it was opened with */
function getDownloadFailedMessage(error?: HttpsError) {
    return mockShowModal.mock.calls.at(0)?.[0].props?.getDownloadFailedMessage?.(error);
}

let mockIsAccountLocked = false;
const mockShowLockedAccountModal = jest.fn();
jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: () => ({isAccountLocked: mockIsAccountLocked}),
    useLockedAccountActions: () => ({showLockedAccountModal: mockShowLockedAccountModal}),
}));

let mockIsUserValidated = true;
const mockVerifyAccountAndResume = jest.fn<void, [(() => void) | undefined]>();
jest.mock('@hooks/useVerifyAccountAndResume', () => ({
    __esModule: true,
    default: () => ({isUserValidated: mockIsUserValidated, verifyAccountAndResume: mockVerifyAccountAndResume}),
}));

jest.mock('@libs/deferModalPresentationAfterPopoverDismiss', () => ({
    __esModule: true,
    default: (presentModal: () => void) => presentModal(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
}));

jest.mock('@userActions/IOU/PayMoneyRequest', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/IOU/PayMoneyRequest'),
    payViaABA: jest.fn(() => Promise.resolve()),
    payViaABAOnSearch: jest.fn(),
}));

const ACCOUNT_ID = 1;

function Wrapper({children}: {children: React.ReactNode}) {
    return <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>{children}</ComposeProviders>;
}
const policy: Policy = {...createRandomPolicy(1), id: 'ABAPolicy', ownerAccountID: ACCOUNT_ID};

describe('usePayViaABA', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsAccountLocked = false;
        mockIsUserValidated = true;
        await act(async () => {
            await Onyx.clear();
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, email: 'admin@test.com'});
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: 'admin@test.com'}});
            await Onyx.merge(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 100);
        });
    });

    it("pays the reports via ABA with the current user's details", async () => {
        // Given the hook's pay function
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When two reports are paid without their held expenses
        const onPaid = jest.fn();
        act(() => result.current.payReportsViaABA([{reportID: '123'}, {reportID: '456'}], policy, {shouldReimburseHeldTransactions: false, onPaid}));

        // Then the ABA file is downloaded for them, with what the onboarding checks need about the current user
        expect(payViaABA).toHaveBeenCalledWith(
            expect.objectContaining({
                reportIDs: ['123', '456'],
                shouldReimburseHeldTransactions: false,
                onPaid,
                currentUserAccountID: ACCOUNT_ID,
            }),
        );
    });

    it('sends the owner to the restricted action page instead of downloading the ABA file when their billing is overdue', async () => {
        // Given a workspace owner who owes money and is past their billing grace period
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END, Math.floor(Date.now() / 1000) - 86400 * 30);
        });
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When a report is paid via ABA
        act(() => result.current.payReportsViaABA([{reportID: '123'}], policy));

        // Then they're told why they can't pay, without the download modal flashing up first
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
        expect(payViaABA).not.toHaveBeenCalled();
        expect(mockShowModal).not.toHaveBeenCalled();
    });

    it('shows the download modal for the ABA file', async () => {
        // Given a payment via ABA
        const payViaABAResult = {abaFile: {fileName: 'ABA_Report_123.aba', content: 'ABA file'}, skippedReportIDs: {}};
        jest.mocked(payViaABA).mockResolvedValueOnce(payViaABAResult);
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the report is paid via ABA
        act(() => result.current.payReportsViaABA([{reportID: '123'}], policy));

        // Then the download modal waits for the file, so it can save it once the report is paid
        expect(mockShowModal.mock.calls.at(0)?.[0].component).toBe(PayViaABADownloadModal);
        await expect(mockShowModal.mock.calls.at(0)?.[0].props?.abaFileRequest).resolves.toEqual(payViaABAResult);
    });

    it('lists the reports the App left out with the reports the backend found nothing to pay on', async () => {
        // Given a payment via ABA where the backend left out a report with nothing to pay
        jest.mocked(payViaABA).mockResolvedValueOnce({
            abaFile: {fileName: 'ABA_Report_123.aba', content: 'ABA file'},
            skippedReportIDs: {[CONST.ABA_SKIPPED_REPORT_REASON.NOTHING_TO_PAY]: ['456']},
        });
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When a report is paid via ABA after the App left out another selected report for having nothing owed
        act(() => result.current.payReportsViaABA([{reportID: '123'}], policy, {skippedBeforePaymentReportIDs: ['789']}));

        // Then the download modal gets both as reports with nothing to pay, so it explains them in one place instead of another modal replacing it
        await expect(mockShowModal.mock.calls.at(0)?.[0].props?.abaFileRequest).resolves.toEqual(
            expect.objectContaining({skippedReportIDs: {[CONST.ABA_SKIPPED_REPORT_REASON.NOTHING_TO_PAY]: ['456', '789']}}),
        );
    });

    it('tells the user when the ABA file fails to download', async () => {
        // Given a payment via ABA
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();
        act(() => result.current.payReportsViaABA([{reportID: '123'}], policy));

        // When the download fails
        const message = getDownloadFailedMessage();

        // Then the same "download failed" message as other file downloads is shown
        expect(message).toBe(translateLocal('common.downloadFailedDescription'));
    });

    it("names the employee when the ABA file can't pay them because they have no bank account", async () => {
        // Given a report submitted by an employee who hasn't added a bank account the ABA file can pay into
        const employeeAccountID = 2;
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[employeeAccountID]: {accountID: employeeAccountID, login: 'tom@test.com', displayName: 'Tom Jones'}});
        });
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();
        act(() => result.current.payReportsViaABA([{reportID: '123', ownerAccountID: employeeAccountID}], policy));

        // When the download fails because they're missing a deposit account
        const message = getDownloadFailedMessage(new HttpsError({message: '402 Missing AU deposit account', status: '402'}));

        // Then the admin is told who needs to add one, since trying again won't work until they do
        expect(message).toBe(translateLocal('iou.missingABADepositAccount', {name: 'Tom Jones'}));
    });

    it("tells the admin that someone is missing a bank account when it doesn't know who", async () => {
        // Given several reports being paid via ABA
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();
        act(() => result.current.payReportsViaABA([{reportID: '123'}, {reportID: '456'}], policy));

        // When the download fails because one of their submitters is missing a deposit account
        const message = getDownloadFailedMessage(new HttpsError({message: '402 Missing AU deposit account', status: '402'}));

        // Then the admin is still told why, without a name, since the error doesn't say which report it was
        expect(message).toBe(translateLocal('iou.submittersMissingABADepositAccount'));
    });

    it('shows the locked account modal instead of downloading the ABA file', async () => {
        // Given a locked account
        mockIsAccountLocked = true;
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When a report is paid via ABA
        act(() => result.current.payReportsViaABA([{reportID: '123'}], policy));

        // Then the user is told their account is locked, since the backend rejects payments from locked accounts
        expect(mockShowLockedAccountModal).toHaveBeenCalled();
        expect(payViaABA).not.toHaveBeenCalled();
    });

    it('downloads the ABA file once an unvalidated user has verified their account', async () => {
        // Given a user who hasn't validated their account
        mockIsUserValidated = false;
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When a report is paid via ABA
        act(() => result.current.payReportsViaABA([{reportID: '123'}], policy));

        // Then they're asked to verify their account first, because the file pays out of the workspace's bank account
        expect(payViaABA).not.toHaveBeenCalled();

        // When they've verified it
        act(() => mockVerifyAccountAndResume.mock.calls.at(0)?.at(0)?.());

        // Then the file they asked for is downloaded
        expect(payViaABA).toHaveBeenCalledWith(expect.objectContaining({reportIDs: ['123']}));
    });

    it('is loading until the ABA payment finishes', async () => {
        // Given an ABA payment that takes a while
        const {promise, resolve: finishPayment} = Promise.withResolvers<PayViaABAResult>();
        jest.mocked(payViaABA).mockReturnValueOnce(promise);
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When a report is paid via ABA
        act(() => result.current.payReportsViaABA([{reportID: '123'}], policy));
        await waitForBatchedUpdatesWithAct();

        // Then it's still loading, so the Pay button can't start a second payment for the same report
        expect(result.current.isDownloadingABAFile).toBe(true);

        // When the payment finishes
        await act(async () => finishPayment({abaFile: {fileName: 'ABA_Report_123.aba', content: 'ABA file'}, skippedReportIDs: {}}));

        // Then it stops loading
        expect(result.current.isDownloadingABAFile).toBe(false);
    });

    it('stops loading when the ABA payment fails', async () => {
        // Given an ABA payment that fails
        jest.mocked(payViaABA).mockImplementationOnce(() => Promise.reject(new Error('Failed to download the ABA file')));
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When a report is paid via ABA
        act(() => result.current.payReportsViaABA([{reportID: '123'}], policy));
        await waitForBatchedUpdatesWithAct();

        // Then the Pay button is usable again, so the admin can retry
        expect(result.current.isDownloadingABAFile).toBe(false);
    });

    it('pays every report matching the search via ABA without opening the download modal', async () => {
        // Given the hook's pay function for Select all
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When every report matching a search is paid via ABA
        act(() => result.current.payAllMatchingReportsViaABA('{"type":"expense-report"}', policy));

        // Then the backend pays them from the search query, and the export download modal shows the file's progress instead
        expect(payViaABAOnSearch).toHaveBeenCalledWith('{"type":"expense-report"}');
        expect(payViaABA).not.toHaveBeenCalled();
        expect(mockShowModal).not.toHaveBeenCalled();
    });

    it('pays every report matching the search once an unvalidated user has verified their account', async () => {
        // Given a user who hasn't validated their account
        mockIsUserValidated = false;
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When every report matching a search is paid via ABA
        act(() => result.current.payAllMatchingReportsViaABA('{"type":"expense-report"}', policy));

        // Then they're asked to verify their account first, same as when paying selected reports
        expect(payViaABAOnSearch).not.toHaveBeenCalled();

        // When they've verified it
        act(() => mockVerifyAccountAndResume.mock.calls.at(0)?.at(0)?.());

        // Then the reports are paid
        expect(payViaABAOnSearch).toHaveBeenCalledWith('{"type":"expense-report"}');
    });

    it("tells the user that reports on different workspaces can't be paid via ABA together", async () => {
        // Given the hook's functions
        const {result} = renderHook(() => usePayViaABA(), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the user is blocked from paying reports on different workspaces
        act(() => result.current.showDifferentWorkspacesError());

        // Then a modal explains why, since one ABA file can only pay from one workspace's withdrawal account
        expect(mockShowModal).toHaveBeenCalledWith(
            expect.objectContaining({
                component: ConfirmModalWrapper,
                props: expect.objectContaining({prompt: translateLocal('iou.payViaABADifferentWorkspaces'), shouldShowCancelButton: false}),
            }),
        );
        expect(payViaABA).not.toHaveBeenCalled();
        expect(payViaABAOnSearch).not.toHaveBeenCalled();
    });
});
