import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {updateMoneyRequestDistanceRate} from '@libs/actions/IOU/UpdateMoneyRequest';
import type * as UpdateMoneyRequest from '@libs/actions/IOU/UpdateMoneyRequest';
import Log from '@libs/Log';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import DynamicIOURequestStepDistanceRate from '@pages/iou/request/step/DynamicIOURequestStepDistanceRate';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import {NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useShowNotFoundPageInIOUStep', () => () => false);
jest.mock('@hooks/useDynamicBackPath', () => () => '');
jest.mock('@libs/actions/IOU/UpdateMoneyRequest', () => ({
    ...jest.requireActual<typeof UpdateMoneyRequest>('@libs/actions/IOU/UpdateMoneyRequest'),
    updateMoneyRequestDistanceRate: jest.fn(),
}));

const ACCOUNT_ID = 1;
const ACCOUNT_LOGIN = 'test@user.com';
const TRANSACTION_ID = 'transaction-1';
const REPORT_ID = 'report-1';
const POLICY_ID = 'policy-1';
const CUSTOM_UNIT_ID = 'unit-1';
const OTHER_RATE = 'Company car';
const TOO_HIGH_RATE = 'Helicopter';

const DISTANCE_RATE_SCREEN = SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_RATE;
const Stack = createPlatformStackNavigator<Record<string, Record<string, string> | undefined>>();

TestHelper.setupGlobalFetchMock();

const buildRate = (customUnitRateID: string, name: string, rate: number) => ({
    customUnitRateID,
    name,
    rate,
    attributes: {},
    currency: CONST.CURRENCY.USD,
    enabled: true,
    subRates: [],
});

const policy = createMock<Policy>({
    id: POLICY_ID,
    name: 'Test Workspace',
    role: CONST.POLICY.ROLE.ADMIN,
    type: CONST.POLICY.TYPE.CORPORATE,
    owner: ACCOUNT_LOGIN,
    outputCurrency: CONST.CURRENCY.USD,
    customUnits: {
        [CUSTOM_UNIT_ID]: {
            attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
            customUnitID: CUSTOM_UNIT_ID,
            enabled: true,
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            rates: {
                current: buildRate('current', 'Own car', 100),
                other: buildRate('other', OTHER_RATE, 200),
                tooHigh: buildRate('tooHigh', TOO_HIGH_RATE, 1e12),
            },
        },
    },
});

const report = createMock<Report>({
    reportID: REPORT_ID,
    policyID: POLICY_ID,
    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
    type: CONST.REPORT.TYPE.CHAT,
    ownerAccountID: ACCOUNT_ID,
    isOwnPolicyExpenseChat: true,
});

const transaction = createMock<Transaction>({
    transactionID: TRANSACTION_ID,
    reportID: REPORT_ID,
    currency: CONST.CURRENCY.USD,
    amount: -1000,
    created: '2026-12-01',
    merchant: '10 mi',
    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
    comment: {
        type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
        customUnit: {
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            customUnitID: CUSTOM_UNIT_ID,
            customUnitRateID: 'current',
            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            quantity: 10,
        },
    },
});

const RATE_FLOW = 'DistanceRateFlow';

/** The page's own navigator with an earlier step below it, the way the App opens it on top of an expense */
function DistanceRateFlow() {
    return (
        <Stack.Navigator initialRouteName="EarlierStep">
            <Stack.Screen
                name="EarlierStep"
                component={View}
            />
            <Stack.Screen
                name={DISTANCE_RATE_SCREEN}
                // @ts-expect-error The test navigator doesn't know the page's own route params.
                component={DynamicIOURequestStepDistanceRate}
            />
        </Stack.Navigator>
    );
}

const openRatePage = async () => {
    act(() =>
        navigationRef.dispatch(
            StackActions.push(DISTANCE_RATE_SCREEN, {
                action: CONST.IOU.ACTION.EDIT,
                iouType: CONST.IOU.TYPE.SUBMIT,
                reportID: REPORT_ID,
                transactionID: TRANSACTION_ID,
            }),
        ),
    );
    await waitForBatchedUpdatesWithAct();
};

/** Opens the page on top of two screens, so a second close would be visible, and picks a rate */
const openPageAndPickRate = async (rateName: string, isInOwnFlow = false) => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator>
                    <Stack.Screen
                        name="Home"
                        component={View}
                    />
                    <Stack.Screen
                        name="Expense"
                        component={View}
                    />
                    <Stack.Screen
                        name={DISTANCE_RATE_SCREEN}
                        // @ts-expect-error The test navigator doesn't know the page's own route params.
                        component={DynamicIOURequestStepDistanceRate}
                    />
                    <Stack.Screen
                        name={RATE_FLOW}
                        component={DistanceRateFlow}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
    act(() => navigationRef.dispatch(StackActions.push('Expense')));
    if (isInOwnFlow) {
        act(() => navigationRef.dispatch(StackActions.push(RATE_FLOW)));
    }
    await openRatePage();
    fireEvent.press(screen.getByText(rateName));
    await waitForBatchedUpdatesWithAct();
};

const getSaveButton = () => screen.getByRole('button', {name: TestHelper.translateLocal('common.save')});
const isSpinning = () => screen.UNSAFE_queryByType(ActivityIndicator) !== null;
const getCurrentScreen = () => navigationRef.getCurrentRoute()?.name;

describe('DynamicIOURequestStepDistanceRate spinner', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(updateMoneyRequestDistanceRate).mockReset();
        await act(async () => {
            await Onyx.clear();
            await TestHelper.signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);
            await Onyx.multiSet({
                [ONYXKEYS.IS_LOADING_APP]: false,
                [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: policy,
                [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: report,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}` as const]: transaction,
            });
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('shows the spinner before the rate is saved, saves it once and closes the page', async () => {
        // Given another rate picked for an existing distance expense
        await openPageAndPickRate(OTHER_RATE);

        // When the user presses Save
        fireEvent.press(getSaveButton());

        // Then the spinner is up before the save starts, because nothing can be drawn while the expense is recalculated
        expect(isSpinning()).toBe(true);
        expect(updateMoneyRequestDistanceRate).not.toHaveBeenCalled();

        // And a second press while it waits is ignored, because the same change would be sent twice
        fireEvent.press(getSaveButton());
        await waitForBatchedUpdatesWithAct();
        expect(updateMoneyRequestDistanceRate).toHaveBeenCalledTimes(1);
        expect(updateMoneyRequestDistanceRate).toHaveBeenCalledWith(expect.objectContaining({rateID: 'other'}));

        // And only this page closes
        expect(getCurrentScreen()).toBe('Expense');
    });

    it('keeps the spinner off when the rate makes the amount too large', async () => {
        // Given a rate that takes the expense over the largest amount the server accepts
        await openPageAndPickRate(TOO_HIGH_RATE);

        // When the user presses Save
        fireEvent.press(getSaveButton());

        // Then the error shows without a flash of the spinner, because nothing is being saved
        expect(isSpinning()).toBe(false);
        expect(screen.getByText(TestHelper.translateLocal('iou.error.distanceAmountTooLargeReduceRate'))).toBeOnTheScreen();
        await waitForBatchedUpdatesWithAct();
        expect(updateMoneyRequestDistanceRate).not.toHaveBeenCalled();
        expect(getCurrentScreen()).toBe(DISTANCE_RATE_SCREEN);
    });

    it('still saves the rate when the user goes back right after saving, and closes nothing else', async () => {
        // Given another rate picked for an existing distance expense
        await openPageAndPickRate(OTHER_RATE);

        // When the user presses Save and goes back before the save has started, which can happen on a busy device
        fireEvent.press(getSaveButton());
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the rate the user confirmed is still saved, and the screen they went back to stays open
        expect(updateMoneyRequestDistanceRate).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe('Expense');
    });

    it('still saves the rate when the user leaves the whole flow right after saving, and closes nothing else', async () => {
        // Given another rate picked, with the page in its own navigator on top of the expense
        await openPageAndPickRate(OTHER_RATE, true);

        // When the user presses Save and leaves the whole flow before the save has started, as a press on the dimmed report does
        fireEvent.press(getSaveButton());
        act(() => navigationRef.dispatch(StackActions.popTo('Expense')));
        await waitForBatchedUpdatesWithAct();

        // Then the rate the user confirmed is still saved, and the expense stays open because it is already on top
        expect(updateMoneyRequestDistanceRate).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe('Expense');
    });

    it('clears the spinner when the save fails, so the user can try again', async () => {
        // Given a save that throws the first time, which leaves the page open
        const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
        jest.mocked(updateMoneyRequestDistanceRate).mockImplementationOnce(() => {
            throw new Error('save failed');
        });
        await openPageAndPickRate(OTHER_RATE);

        // When the user presses Save
        fireEvent.press(getSaveButton());
        await waitForBatchedUpdatesWithAct();

        // Then the failure is logged and the spinner is gone
        expect(alertSpy).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(isSpinning()).toBe(false));

        // And a second press saves the rate and closes the page
        fireEvent.press(getSaveButton());
        await waitForBatchedUpdatesWithAct();
        expect(updateMoneyRequestDistanceRate).toHaveBeenCalledTimes(2);
        expect(getCurrentScreen()).toBe('Expense');
    });
});
