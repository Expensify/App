import {fireEvent, render, screen} from '@testing-library/react-native';

import isReportTopmostSplitNavigator from '@libs/Navigation/helpers/isReportTopmostSplitNavigator';
import Navigation from '@libs/Navigation/Navigation';

import RejectExpenseReportPage from '@pages/RejectExpenseReportPage';

import {rejectExpenseReport} from '@userActions/IOU/RejectMoneyRequest';
import {navigateToConciergeChat} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const REPORT_ID = '3646885945156113';
const OWNER_ACCOUNT_ID = 155;
const CURRENT_USER_ACCOUNT_ID = 156;

const mockCallOrder: string[] = [];

jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn(() => true));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        dismissModal: jest.fn(({afterTransition}: {afterTransition?: () => void} = {}) => {
            mockCallOrder.push('dismissModal');
            afterTransition?.();
        }),
        getTopmostReportId: jest.fn(() => '3646885945156113'),
        popToSidebar: jest.fn(() => mockCallOrder.push('popToSidebar')),
        goBack: jest.fn(() => mockCallOrder.push('goBack')),
    },
}));

jest.mock('@libs/Navigation/TransitionTracker', () => ({
    __esModule: true,
    default: {runAfterTransitions: jest.fn(({callback}: {callback: () => void}) => callback())},
}));

jest.mock('@userActions/IOU/RejectMoneyRequest', () => ({
    rejectExpenseReport: jest.fn(() => mockCallOrder.push('rejectExpenseReport')),
}));

jest.mock('@userActions/Report', () => ({
    navigateToConciergeChat: jest.fn(() => mockCallOrder.push('navigateToConciergeChat')),
}));

jest.mock('@components/Form/FormProvider', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access -- A mock factory can't use out-of-scope imports
    const MockPressable = require('react-native').Pressable;
    return ({children, onSubmit}: {children: ReactNode; onSubmit: (values: Record<string, string>) => void}) => (
        <MockPressable
            testID="submit"
            onPress={() => onSubmit({comment: 'test reject'})}
        >
            {children}
        </MockPressable>
    );
});
jest.mock('@components/Form/InputWrapper', () => () => null);
jest.mock('@components/HeaderWithBackButton', () => () => null);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
}));
jest.mock('@hooks/useAutoFocusInput', () => () => ({inputCallbackRef: jest.fn()}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 156, displayName: 'Approver', avatar: ''}));
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, formatPhoneNumber: (phone: string) => phone}));

function renderPage() {
    render(<RejectExpenseReportPage {...createMock<React.ComponentProps<typeof RejectExpenseReportPage>>({route: {params: {reportID: REPORT_ID}}})} />);
}

describe('RejectExpenseReportPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        mockCallOrder.length = 0;
    });

    it('leaves a bill and opens Concierge before it rejects the bill back to its owner', async () => {
        // Given a submitted bill with no previous approver, so the reject goes back to the bill's owner
        const bill = {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.BILL,
            ownerAccountID: OWNER_ACCOUNT_ID,
            managerID: CURRENT_USER_ACCOUNT_ID,
            policyID: 'A',
            stateNum: 1,
            statusNum: 1,
        } as Report;
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, bill);
        await waitForBatchedUpdates();
        renderPage();
        await waitForBatchedUpdates();

        // When the approver submits the rejection
        fireEvent.press(screen.getByTestId('submit'));

        // Then the app leaves the bill and opens Concierge, and only then rejects it, because the bill screen can't follow the removal
        expect(Navigation.dismissModal).toHaveBeenCalled();
        expect(mockCallOrder).toEqual(['dismissModal', 'popToSidebar', 'navigateToConciergeChat', 'rejectExpenseReport']);
        expect(rejectExpenseReport).toHaveBeenCalledWith(
            expect.objectContaining({reportID: REPORT_ID}),
            OWNER_ACCOUNT_ID,
            'test reject',
            CURRENT_USER_ACCOUNT_ID,
            'Approver',
            '',
            false,
            undefined,
            {},
        );
        expect(navigateToConciergeChat).toHaveBeenCalledWith(expect.objectContaining({currentUserAccountID: CURRENT_USER_ACCOUNT_ID}));
    });

    it('keeps going back to the report for an expense report', async () => {
        // Given a submitted expense report
        const expenseReport = {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: OWNER_ACCOUNT_ID,
            managerID: CURRENT_USER_ACCOUNT_ID,
            policyID: 'A',
            stateNum: 1,
            statusNum: 1,
        } as Report;
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, expenseReport);
        await waitForBatchedUpdates();
        renderPage();
        await waitForBatchedUpdates();

        // When the approver submits the rejection
        fireEvent.press(screen.getByTestId('submit'));

        // Then the report is rejected and the modal closes, without opening Concierge
        expect(mockCallOrder).toEqual(['rejectExpenseReport', 'goBack']);
        expect(navigateToConciergeChat).not.toHaveBeenCalled();
    });

    it('returns to Search before rejecting a bill opened from Search', async () => {
        // Given Search is active and the same bill is still in the inactive Inbox stack
        const bill = {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.BILL,
            ownerAccountID: OWNER_ACCOUNT_ID,
            managerID: CURRENT_USER_ACCOUNT_ID,
            policyID: 'A',
            stateNum: 1,
            statusNum: 1,
        } as Report;
        jest.mocked(isReportTopmostSplitNavigator).mockReturnValueOnce(false);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, bill);
        await waitForBatchedUpdates();
        renderPage();
        await waitForBatchedUpdates();

        // When the approver submits the rejection to the vendor
        fireEvent.press(screen.getByTestId('submit'));

        // Then the app returns to Search before deleting the bill, without opening Concierge
        expect(mockCallOrder).toEqual(['dismissModal', 'rejectExpenseReport']);
        expect(Navigation.popToSidebar).not.toHaveBeenCalled();
        expect(navigateToConciergeChat).not.toHaveBeenCalled();
    });
});
