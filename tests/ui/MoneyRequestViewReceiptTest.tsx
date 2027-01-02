import {act, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import MoneyRequestView from '@components/ReportActionItem/MoneyRequestView';
import {useWideRHPState} from '@components/WideRHPContextProvider';
import {defaultWideRHPStateContextValue} from '@components/WideRHPContextProvider/default';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import {useRoute} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The component renders outside a NavigationContainer here, so the screen-bound hook cannot read focus.
jest.mock('@hooks/useScreenBoundDynamicRoute', () => () => (suffix: string) => suffix);

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
        numberFormat: jest.fn((num: number) => num.toString()),
        toLocaleDigit: jest.fn((digit: string) => digit),
    })),
);

jest.mock('@react-navigation/native', () => ({
    ...((): typeof NativeNavigation => {
        return jest.requireActual('@react-navigation/native');
    })(),
    useNavigation: jest.fn(() => ({
        navigate: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
    })),
    useIsFocused: jest.fn(() => true),
    // Inline field inputs subscribe to screen focus and guard against leaving with an unsaved edit, and these tests
    // render the view outside a navigator
    useFocusEffect: jest.fn(),
    usePreventRemove: jest.fn(),
    useRoute: jest.fn(() => ({key: 'central-report', name: '', params: {reportID: '1'}})),
}));

// `useResponsiveLayout` is mocked to a wide layout so `isSmallScreenWidth` is false; on a narrow layout the
// receipt is always shown, which would mask the wide-RHP scoping the tests below verify.
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());

// The receipt visibility is driven by `wideRHPRouteKeys`; control it explicitly per test.
jest.mock('@components/WideRHPContextProvider', () => ({
    ...jest.requireActual<Record<string, unknown>>('@components/WideRHPContextProvider'),
    useWideRHPState: jest.fn(),
}));

// Render the receipt as a lightweight probe so the test can assert its presence or absence.
jest.mock('@components/ReportActionItem/MoneyRequestReceiptView', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string}>>>('react-native');
    return () => <RN.View testID="money-request-receipt-view" />;
});

jest.mock('@components/MenuItem', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string; children?: React.ReactNode}>>>('react-native');
    const {default: actualMenuItem} = jest.requireActual<{default: Record<string, unknown>}>('@components/MenuItem');
    return Object.assign(({title}: {title?: string}) => <RN.Text testID={`menu-item-simple-${title}`}>{title}</RN.Text>, {...actualMenuItem});
});

jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: jest.fn(() => ({
        convertToDisplayString: jest.fn((amountInCents = 0, currency = '') => `${currency}${amountInCents}`),
        getCurrencySymbol: jest.fn((currency = '') => `${currency}`),
        getCurrencyDecimals: jest.fn(() => 2),
        convertToDisplayStringWithoutCurrency: jest.fn((amountInCents = 0) => `${amountInCents}`),
    })),
    useCurrencyListState: jest.fn(() => ({})),
}));

TestHelper.setupGlobalFetchMock();

const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const mockedUseWideRHPState = jest.mocked(useWideRHPState);
const mockedUseRoute = jest.mocked(useRoute);

const WIDE_LAYOUT = {
    isLargeScreenWidth: true,
    shouldUseNarrowLayout: false,
    isSmallScreenWidth: false,
    isMediumScreenWidth: false,
    isExtraSmallScreenWidth: false,
    isExtraSmallScreenHeight: false,
    isExtraLargeScreenWidth: true,
    isSmallScreen: false,
    isInNarrowPaneModal: false,
    onboardingIsMediumOrLargerScreenWidth: true,
    isInLandscapeMode: false,
} as ReturnType<typeof useResponsiveLayout>;

const WIDE_RHP_ROUTE_KEY = 'wide-rhp-report';

const currentUserAccountID = 10;
const currentUserEmail = 'test@test.com';
const policyID = 'policy_mrv_receipt_test';
const expenseReportID = 'expense_mrv_receipt_123';
const parentReportActionID = 'parent_action_mrv_receipt';
const transactionID = 'txn_mrv_receipt_test';

const threadReport = {
    ...LHNTestUtils.getFakeReport(),
    parentReportID: expenseReportID,
    parentReportActionID,
};

const expensePolicy: Policy = {
    ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM, 'Test Policy'),
    id: policyID,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: currentUserEmail,
    outputCurrency: CONST.CURRENCY.USD,
};

const moneyRequestView = (policy = expensePolicy) => (
    <ComposeProviders components={[OnyxListItemProvider]}>
        <MoneyRequestView
            transactionThreadReport={threadReport}
            parentReportID={expenseReportID}
            expensePolicy={policy}
        />
    </ComposeProviders>
);

const renderMoneyRequestView = () => render(moneyRequestView());

const setupTestData = async () => {
    const iouReportAction = {
        ...LHNTestUtils.getFakeReportAction(),
        reportActionID: parentReportActionID,
        reportID: expenseReportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        actorAccountID: currentUserAccountID,
        originalMessage: {
            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            IOUTransactionID: transactionID,
            amount: 5000,
            currency: CONST.CURRENCY.USD,
        },
    };

    const transaction = {
        transactionID,
        reportID: expenseReportID,
        amount: 5000,
        currency: CONST.CURRENCY.USD,
        created: '2025-06-01',
        merchant: 'Coffee Shop',
        comment: {},
    };

    await act(async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID, email: currentUserEmail});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [currentUserAccountID]: {accountID: currentUserAccountID, login: currentUserEmail, displayName: 'Test User'},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
            id: policyID,
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            name: 'Test Policy',
            owner: currentUserEmail,
            outputCurrency: CONST.CURRENCY.USD,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {
            reportID: expenseReportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID,
            ownerAccountID: currentUserAccountID,
            managerID: currentUserAccountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`, {
            [parentReportActionID]: iouReportAction,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction);
    });
    await waitForBatchedUpdatesWithAct();
};

describe('MoneyRequestView receipt visibility with a wide RHP open', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });

    beforeEach(() => {
        mockedUseResponsiveLayout.mockReturnValue(WIDE_LAYOUT);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('shows the inline receipt on a background report screen while another screen owns the wide RHP', async () => {
        // The bug: a wide RHP registered by another screen hid the receipt on this background view. `route.key` is not
        // in `wideRHPRouteKeys`, so the receipt must stay visible (this assertion fails on the pre-fix global check).
        mockedUseWideRHPState.mockReturnValue({...defaultWideRHPStateContextValue, wideRHPRouteKeys: [WIDE_RHP_ROUTE_KEY]});
        mockedUseRoute.mockReturnValue({key: 'central-report', name: '', params: {reportID: expenseReportID}} as ReturnType<typeof useRoute>);

        await setupTestData();
        renderMoneyRequestView();
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(screen.getByTestId('money-request-receipt-view')).toBeOnTheScreen();
        });
    });

    async function moveExpenseToUncachedWorkspace() {
        mockedUseWideRHPState.mockReturnValue(defaultWideRHPStateContextValue);
        await setupTestData();
        const destinationPolicy: Policy = {...expensePolicy, id: 'destination-policy', outputCurrency: 'AFN', isFromFullPolicy: false};
        const destinationPolicyKey = `${ONYXKEYS.COLLECTION.POLICY}${destinationPolicy.id}` as const;
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}` as const;
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
        const rateID = 'destination-rate';
        await act(async () => {
            await Onyx.set(destinationPolicyKey, destinationPolicy);
            await Onyx.merge(transactionKey, {iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL});
        });
        const {rerender} = renderMoneyRequestView();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(reportKey, {policyID: destinationPolicy.id});
            await Onyx.merge(transactionKey, {
                modifiedAmount: -800,
                modifiedCurrency: 'AFN',
                comment: {customUnit: {customUnitRateID: rateID, distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, quantity: 10}},
            });
        });
        rerender(moneyRequestView(destinationPolicy));
        return {destinationPolicy, destinationPolicyKey, rateID, rerender};
    }

    it('exits the pending rate state when the full policy snapshot arrives without the selected rate', async () => {
        // Given a moved expense whose rate cannot be checked until the destination settings arrive
        const {destinationPolicy} = await moveExpenseToUncachedWorkspace();
        expect(await screen.findByText('iou.fieldPending')).toBeOnTheScreen();
        expect(screen.queryByText('common.rateOutOfPolicy')).not.toBeOnTheScreen();

        // When the full snapshot arrives without the selected rate
        await act(async () => Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${destinationPolicy.id}`, {lastModified: 123}));

        // Then the missing rate is out of policy and the expense no longer shows Pending
        expect(await screen.findByText('common.rateOutOfPolicy')).toBeOnTheScreen();
        expect(screen.queryByText('iou.fieldPending')).not.toBeOnTheScreen();
    });

    it('exits the pending rate state when the destination rate arrives without a full policy snapshot', async () => {
        // Given a mounted distance expense that moves to a workspace whose rates are uncached
        const {destinationPolicy, destinationPolicyKey, rateID, rerender} = await moveExpenseToUncachedWorkspace();
        expect(screen.queryByText('common.rateOutOfPolicy')).not.toBeOnTheScreen();

        // When OpenReport supplies the exact rate without a full-policy marker, the same view displays it
        const policyWithRates: Policy = {
            ...destinationPolicy,
            customUnits: {
                distance: {
                    name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID: 'distance',
                    attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                    rates: {[rateID]: {customUnitRateID: rateID, rate: 80, currency: 'AFN', enabled: true}},
                },
            },
        };
        await act(async () => Onyx.set(destinationPolicyKey, policyWithRates));
        rerender(moneyRequestView(policyWithRates));
        expect(await screen.findByText(/AFN.*0\.8.*common\.mile/)).toBeOnTheScreen();

        // Then losing the rate later shows the normal warning instead of falling back into move pending
        await act(async () => Onyx.set(destinationPolicyKey, destinationPolicy));
        rerender(moneyRequestView(destinationPolicy));
        expect(await screen.findByText('common.rateOutOfPolicy')).toBeOnTheScreen();
    });

    it('hides the inline receipt for the view that owns the wide RHP', async () => {
        // The original intent: the MoneyRequestView inside the wide RHP hides its inline receipt because the wide RHP's
        // left panel shows it. `route.key` matches the registered wide-RHP key.
        mockedUseWideRHPState.mockReturnValue({...defaultWideRHPStateContextValue, wideRHPRouteKeys: [WIDE_RHP_ROUTE_KEY]});
        mockedUseRoute.mockReturnValue({key: WIDE_RHP_ROUTE_KEY, name: '', params: {reportID: expenseReportID}} as ReturnType<typeof useRoute>);

        await setupTestData();
        renderMoneyRequestView();
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            // Anchor on an always-rendered field so the absence below reflects the hidden receipt, not an unrendered view.
            expect(screen.getByLabelText('common.merchant')).toBeOnTheScreen();
            expect(screen.queryByTestId('money-request-receipt-view')).not.toBeOnTheScreen();
        });
    });
});
