import {act, render} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useBillReceiverEmail from '@hooks/useBillReceiverEmail';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';

import {startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import Navigation from '@libs/Navigation/Navigation';
import {getDisplayNameForParticipant, getIcons} from '@libs/ReportUtils';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';
import QuickActionMenuItem from '@pages/inbox/sidebar/FABPopoverContent/menuItems/QuickActionMenuItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createPolicyExpenseChat, createRegularChat} from '../utils/collections/reports';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockTranslate = jest.fn((path: string) => path);
const mockFormatPhoneNumber = jest.fn((value: string) => value);

jest.mock('@hooks/useLocalize', () => () => ({translate: mockTranslate, formatPhoneNumber: mockFormatPhoneNumber}));
jest.mock('@hooks/useCurrentUserPersonalDetails');
jest.mock('@hooks/useBillReceiverEmail');

jest.mock('@libs/actions/IOU/MoneyRequest', () => ({
    startMoneyRequest: jest.fn(),
}));
jest.mock('@libs/interceptAnonymousUser', () => jest.fn((callback: () => void) => callback()));

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => new Proxy({}, {get: (_, name) => String(name)}),
}));

jest.mock('@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem', () => jest.fn(() => null));

const AVATAR_ACCOUNT_ID = 555001;

jest.mock('@libs/ReportUtils', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/ReportUtils');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        __esModule: true,
        getDisplayNameForParticipant: jest.fn(() => 'SPY_NAME'),
        getIcons: jest.fn(() => [{id: 555001, source: '', name: 'Avatar', type: 'avatar'}]),
    };
});

const mockGetDisplayNameForParticipant = jest.mocked(getDisplayNameForParticipant);
const mockGetIcons = jest.mocked(getIcons);
const mockUseCurrentUserPersonalDetails = jest.mocked(useCurrentUserPersonalDetails);
const mockUseBillReceiverEmail = jest.mocked(useBillReceiverEmail);
const mockStartMoneyRequest = jest.mocked(startMoneyRequest);
const mockFABFocusableMenuItem = jest.mocked(FABFocusableMenuItem);

const QUICK_ACTION_REPORT_ID = '991001';
const ACTIVE_POLICY_ID = '1234';
const POLICY_CHAT_REPORT_ID = '1235';
const CONCIERGE_REPORT_ID = '1236';

describe('QuickActionMenuItem', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        mockUseCurrentUserPersonalDetails.mockReturnValue({accountID: 1});
        mockUseBillReceiverEmail.mockReturnValue(undefined);
        mockFABFocusableMenuItem.mockClear();
        mockTranslate.mockClear();
        mockFormatPhoneNumber.mockClear();
        mockGetDisplayNameForParticipant.mockClear();
        mockGetIcons.mockClear();
        mockStartMoneyRequest.mockClear();
    });

    const renderWithActivePolicy = async (policyType: ValueOf<typeof CONST.POLICY.TYPE>, shouldIncludePolicyChat = true, policyChatReportID = POLICY_CHAT_REPORT_ID) => {
        const activePolicy = createRandomPolicy(Number(ACTIVE_POLICY_ID), policyType);

        const policyExpenseChat = {
            ...createPolicyExpenseChat(Number(POLICY_CHAT_REPORT_ID)),
            reportID: policyChatReportID,
            policyID: ACTIVE_POLICY_ID,
            ownerAccountID: 1,
        };

        await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, ACTIVE_POLICY_ID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${ACTIVE_POLICY_ID}`, activePolicy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_CHAT_REPORT_ID}`, shouldIncludePolicyChat ? policyExpenseChat : null);
        await Onyx.merge(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, null);
        await waitForBatchedUpdates();

        render(
            <OnyxListItemProvider>
                <QuickActionMenuItem reportID={QUICK_ACTION_REPORT_ID} />
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        return mockFABFocusableMenuItem.mock.calls.at(-1)?.[0];
    };

    it('resolves the pay-someone title name through the translate function from useLocalize', async () => {
        const report = {...createRegularChat(Number(QUICK_ACTION_REPORT_ID), [1, AVATAR_ACCOUNT_ID]), reportID: QUICK_ACTION_REPORT_ID};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${QUICK_ACTION_REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, {action: CONST.QUICK_ACTIONS.SEND_MONEY, chatReportID: QUICK_ACTION_REPORT_ID});
        await waitForBatchedUpdates();

        render(
            <OnyxListItemProvider>
                <QuickActionMenuItem reportID={QUICK_ACTION_REPORT_ID} />
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        // The pay-someone quick action resolves the payee name via getDisplayNameForParticipant, which must receive the translate from useLocalize.
        expect(mockGetDisplayNameForParticipant).toHaveBeenCalledWith(expect.objectContaining({accountID: AVATAR_ACCOUNT_ID, shouldUseShortForm: true, hiddenTranslation: 'common.hidden'}));
        expect(mockTranslate).toHaveBeenCalledWith('quickAction.paySomeone', 'SPY_NAME');
    });

    it('shows the workspace fallback quick action for a group policy', async () => {
        const props = await renderWithActivePolicy(CONST.POLICY.TYPE.TEAM);

        expect(mockFABFocusableMenuItem).toHaveBeenCalled();
        expect(props).toEqual(expect.objectContaining({isVisible: true, title: 'quickAction.scanReceipt', rightIconReportID: POLICY_CHAT_REPORT_ID}));
    });

    it('starts a scan request in the selected workspace chat', async () => {
        const props = await renderWithActivePolicy(CONST.POLICY.TYPE.TEAM);

        await act(async () => {
            await props?.onPress?.();
        });

        expect(mockStartMoneyRequest.mock.calls.at(-1)?.[1]).toBe(POLICY_CHAT_REPORT_ID);
    });

    it('falls back to the component report when the selected workspace chat ID is empty', async () => {
        const props = await renderWithActivePolicy(CONST.POLICY.TYPE.TEAM, true, '');

        await act(async () => {
            await props?.onPress?.();
        });

        expect(mockStartMoneyRequest.mock.calls.at(-1)?.[1]).toBe(QUICK_ACTION_REPORT_ID);
    });

    it('falls back to the component report when no workspace chat is selected', async () => {
        const props = await renderWithActivePolicy(CONST.POLICY.TYPE.TEAM, false);

        await act(async () => {
            await props?.onPress?.();
        });

        expect(mockStartMoneyRequest.mock.calls.at(-1)?.[1]).toBe(QUICK_ACTION_REPORT_ID);
    });

    it('hides the workspace fallback quick action for a personal policy', async () => {
        const props = await renderWithActivePolicy(CONST.POLICY.TYPE.PERSONAL);

        expect(mockFABFocusableMenuItem).toHaveBeenCalled();
        expect(props).toEqual(expect.objectContaining({isVisible: false}));
    });

    it('hides the workspace fallback quick action for a group policy without a matching chat', async () => {
        const props = await renderWithActivePolicy(CONST.POLICY.TYPE.TEAM, false);

        expect(mockFABFocusableMenuItem).toHaveBeenCalled();
        expect(props).toEqual(expect.objectContaining({isVisible: false, rightIconReportID: undefined}));
    });

    it('uses the mapped title for a non-send quick action', async () => {
        const report = {...createRegularChat(Number(QUICK_ACTION_REPORT_ID), [1, AVATAR_ACCOUNT_ID]), reportID: QUICK_ACTION_REPORT_ID};
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${QUICK_ACTION_REPORT_ID}`, report);
        await Onyx.merge(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, {action: CONST.QUICK_ACTIONS.REQUEST_MANUAL, chatReportID: QUICK_ACTION_REPORT_ID});
        await waitForBatchedUpdates();

        render(
            <OnyxListItemProvider>
                <QuickActionMenuItem reportID={QUICK_ACTION_REPORT_ID} />
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        expect(mockFABFocusableMenuItem.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({title: 'quickAction.requestMoney'}));
    });

    it('passes the Concierge report ID to getIcons so a Concierge thread keeps the Concierge avatar', async () => {
        const conciergeThread = {
            ...createRegularChat(Number(QUICK_ACTION_REPORT_ID), [1, CONST.ACCOUNT_ID.CONCIERGE]),
            reportID: QUICK_ACTION_REPORT_ID,
            parentReportID: CONCIERGE_REPORT_ID,
            parentReportActionID: '1',
        };
        await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${QUICK_ACTION_REPORT_ID}`, conciergeThread);
        await Onyx.merge(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, {action: CONST.QUICK_ACTIONS.ASSIGN_TASK, chatReportID: QUICK_ACTION_REPORT_ID});
        await waitForBatchedUpdates();

        render(
            <OnyxListItemProvider>
                <QuickActionMenuItem reportID={QUICK_ACTION_REPORT_ID} />
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        // getIcons only returns the Concierge icon for a thread when it knows which report is the Concierge DM, so it has to be passed in.
        expect(mockGetIcons).toHaveBeenLastCalledWith(expect.objectContaining({conciergeReportID: CONCIERGE_REPORT_ID}));
    });

    it('renders the Create bill quick action without a report when the user can create bills and navigates to Create bill on press', async () => {
        // Given a user who can create bills and whose last quick action is Create bill with no chat report
        mockUseBillReceiverEmail.mockReturnValue('receiver@receiver.com');
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        await Onyx.set(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, {action: CONST.QUICK_ACTIONS.CREATE_BILL});
        await waitForBatchedUpdates();

        try {
            // When QuickActionMenuItem renders and is pressed
            render(
                <OnyxListItemProvider>
                    <QuickActionMenuItem reportID={QUICK_ACTION_REPORT_ID} />
                </OnyxListItemProvider>,
            );
            await waitForBatchedUpdates();

            const props = mockFABFocusableMenuItem.mock.calls.at(-1)?.[0];

            // Then it shows Create bill with the InvoiceGeneric icon, no subtitle, and no right avatar
            expect(props).toEqual(
                expect.objectContaining({
                    isVisible: true,
                    icon: 'InvoiceGeneric',
                    quickActionName: CONST.QUICK_ACTIONS.CREATE_BILL,
                    title: 'billPay.createBill',
                    description: '',
                    rightIconAccountID: undefined,
                    rightIconReportID: undefined,
                }),
            );

            await act(async () => {
                await props?.onPress?.();
            });

            // And pressing it opens the Create bill page
            expect(navigateSpy).toHaveBeenCalledWith(ROUTES.CREATE_BILL);
        } finally {
            navigateSpy.mockRestore();
        }
    });

    it('hides the Create bill quick action when the user cannot create bills', async () => {
        // Given a user who cannot create bills and has Create bill stored as their quick action
        mockUseBillReceiverEmail.mockReturnValue(undefined);
        await Onyx.set(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, {action: CONST.QUICK_ACTIONS.CREATE_BILL});
        await waitForBatchedUpdates();

        // When QuickActionMenuItem renders
        render(
            <OnyxListItemProvider>
                <QuickActionMenuItem reportID={QUICK_ACTION_REPORT_ID} />
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdates();

        // Then the quick action row stays hidden
        expect(mockFABFocusableMenuItem.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({isVisible: false}));
    });
});
