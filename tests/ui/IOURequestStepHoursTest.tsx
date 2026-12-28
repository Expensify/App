import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';

import type * as DeviceCapabilities from '@libs/DeviceCapabilities';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import Navigation from '@libs/Navigation/Navigation';

import IOURequestStepHours from '@pages/iou/request/step/IOURequestStepHours';

import type {IOUAction, IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import {TextInput} from 'react-native';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {signInWithTestUser} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    goBack: jest.fn(),
    setNavigationActionToMicrotaskQueue: jest.fn((callback: () => void) => callback()),
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useNavigation: jest.fn(() => ({
        navigate: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
    })),
    useIsFocused: jest.fn(() => true),
    useFocusEffect: (callback: Parameters<typeof NativeNavigation.useFocusEffect>[0]) => jest.requireActual<{useEffect: typeof React.useEffect}>('react').useEffect(callback, [callback]),
    useRoute: jest.fn(() => ({key: '', name: '', params: {}})),
    usePreventRemove: jest.fn(),
}));

jest.mock('@hooks/useDiscardChangesConfirmation', () => ({
    __esModule: true,
    default: jest.fn(jest.requireActual<{default: typeof useDiscardChangesConfirmation}>('@hooks/useDiscardChangesConfirmation').default),
}));

jest.mock('@libs/DeviceCapabilities', () => ({
    ...jest.requireActual<typeof DeviceCapabilities>('@libs/DeviceCapabilities'),
    canUseTouchScreen: jest.fn(() => true),
}));

jest.mock('@hooks/useShowNotFoundPageInIOUStep', () => () => false);

jest.mock('@hooks/useResponsiveLayout', () => () => ({
    shouldUseNarrowLayout: false,
    isExtraSmallScreenHeight: false,
    isExtraSmallScreenWidth: false,
    isSmallScreenWidth: false,
    isMediumScreenWidth: false,
    isLargeScreenWidth: true,
}));

const ACCOUNT_ID = 1;
const ACCOUNT_LOGIN = 'test@user.com';
const TRANSACTION_ID = 'transaction-1';
const REPORT_ID = 'report-1';
const POLICY_ID = 'policy-1';

function createPolicyWithTimeTracking(): Policy {
    return {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE, 'Test Policy'),
        id: POLICY_ID,
        outputCurrency: CONST.CURRENCY.USD,
        units: {
            time: {
                enabled: true,
                rate: 50,
            },
        },
    };
}

describe('IOURequestStepHours', () => {
    let setMoneyRequestAmountSpy: jest.SpyInstance;
    let setMoneyRequestMerchantSpy: jest.SpyInstance;
    let setMoneyRequestTimeCountSpy: jest.SpyInstance;
    let setMoneyRequestTimeRateSpy: jest.SpyInstance;

    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await signInWithTestUser(ACCOUNT_ID, ACCOUNT_LOGIN);

        setMoneyRequestAmountSpy = jest.spyOn(require('@libs/actions/IOU/MoneyRequest'), 'setMoneyRequestAmount');
        setMoneyRequestMerchantSpy = jest.spyOn(require('@libs/actions/IOU/MoneyRequest'), 'setMoneyRequestMerchant');
        setMoneyRequestTimeCountSpy = jest.spyOn(require('@libs/actions/IOU/MoneyRequest'), 'setMoneyRequestTimeCount');
        setMoneyRequestTimeRateSpy = jest.spyOn(require('@libs/actions/IOU/MoneyRequest'), 'setMoneyRequestTimeRate');

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, createPolicyWithTimeTracking());
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.restoreAllMocks();
    });

    function renderComponent(
        routeName: typeof SCREENS.MONEY_REQUEST.STEP_HOURS | typeof SCREENS.MONEY_REQUEST.STEP_HOURS_EDIT | typeof SCREENS.MONEY_REQUEST.CREATE = SCREENS.MONEY_REQUEST.STEP_HOURS,
        action: IOUAction = CONST.IOU.ACTION.CREATE,
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND> = CONST.IOU.TYPE.SUBMIT,
    ) {
        return render(
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsProvider>
                    <LocaleContextProvider>
                        <CurrencyListContextProvider>
                            <IOURequestStepHours
                                route={{
                                    key: 'IOURequestStepHours',
                                    params: {
                                        iouType,
                                        reportID: REPORT_ID,
                                        transactionID: TRANSACTION_ID,
                                        action,
                                        reportActionID: '1',
                                    },
                                    name: routeName,
                                }}
                                // @ts-expect-error we don't need navigation param here
                                navigation={undefined}
                            />
                        </CurrencyListContextProvider>
                    </LocaleContextProvider>
                </CurrentUserPersonalDetailsProvider>
            </OnyxListItemProvider>,
        );
    }

    describe('input focus', () => {
        beforeEach(async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                });
            });
            jest.useFakeTimers();
        });

        afterEach(() => {
            jest.useRealTimers();
            jest.mocked(canUseTouchScreen).mockReturnValue(true);
        });

        it('focuses on the next frame and accepts the full hours value before the transition delay', () => {
            // Given a non-touch device and an empty Hours input
            jest.mocked(canUseTouchScreen).mockReturnValue(false);
            const focus = jest.spyOn(TextInput.prototype, 'focus');

            // When the screen opens and the first animation frame runs
            renderComponent();
            expect(focus).not.toHaveBeenCalled();
            act(() => jest.advanceTimersToNextFrame());

            // Then the input is already ready for the first digit and retains the full entry
            expect(focus).toHaveBeenCalledTimes(1);
            const input = screen.getByLabelText(/^(Hours|iou\.timeTracking\.hours)$/);
            fireEvent.changeText(input, '1');
            expect(screen.getByDisplayValue('1')).toBeDefined();
            fireEvent.changeText(input, '125');
            expect(screen.getByDisplayValue('125')).toBeDefined();
        });

        it('cancels the queued desktop focus when the screen unmounts', () => {
            // Given a non-touch device with focus scheduled on opening
            jest.mocked(canUseTouchScreen).mockReturnValue(false);
            const requestFrame = jest.spyOn(globalThis, 'requestAnimationFrame');
            const cancelFrame = jest.spyOn(globalThis, 'cancelAnimationFrame');
            const {unmount} = renderComponent();
            const scheduledFrame: unknown = requestFrame.mock.results.at(-1)?.value;

            // When the screen unmounts before the frame runs
            unmount();

            // Then the pending focus callback is removed
            expect(scheduledFrame).toBeDefined();
            expect(cancelFrame).toHaveBeenCalledWith(scheduledFrame);
        });

        it('restores desktop focus on the next frame after cancelling discard', () => {
            // Given the desktop input has received its initial focus
            jest.mocked(canUseTouchScreen).mockReturnValue(false);
            const focus = jest.spyOn(TextInput.prototype, 'focus');
            renderComponent();
            act(() => jest.advanceTimersToNextFrame());
            focus.mockClear();

            // When the discard prompt calls its cancel handler
            act(() => jest.mocked(useDiscardChangesConfirmation).mock.lastCall?.[0].onCancel?.());

            // Then focus returns on the next frame rather than after the transition delay
            expect(focus).not.toHaveBeenCalled();
            act(() => jest.advanceTimersToNextFrame());
            expect(focus).toHaveBeenCalledTimes(1);
        });

        it('waits for the existing transition delay on touch devices', () => {
            // Given a touch device
            const focus = jest.spyOn(TextInput.prototype, 'focus');

            // When the Hours screen opens
            renderComponent();
            act(() => jest.advanceTimersByTime(CONST.ANIMATED_TRANSITION - 1));

            // Then focus is requested only after the full delay
            expect(focus).not.toHaveBeenCalled();
            act(() => jest.advanceTimersByTime(1));
            expect(focus).toHaveBeenCalledTimes(1);
        });
    });

    describe('rendering', () => {
        it('should render the hours input component', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                });
            });

            // Given a draft time expense that has no hours entered yet
            // When the hours step renders
            renderComponent();

            await waitForBatchedUpdatesWithAct();

            // Then the KeypadAmountEditor shows the "hrs" unit suffix, since hours are not a currency and need a unit next to the number
            expect(screen.getByText('hrs')).toBeDefined();
            // And the Next button is present, since it is the only way to move on from the step
            expect(screen.getByText(/next/i)).toBeDefined();
        });

        it('should display existing hours from transaction', async () => {
            // Given a draft time expense that already has hours saved on it
            const existingHours = 999;

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            count: existingHours,
                            rate: 5000,
                        },
                    },
                });
            });

            // When the hours step renders
            renderComponent();

            await waitForBatchedUpdatesWithAct();

            // Then the input is seeded with the saved hours, so editing starts from the current value
            expect(screen.getByDisplayValue(String(existingHours))).toBeDefined();
        });
    });

    describe('hours input validation', () => {
        it('should show error for zero hours', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            rate: 5000,
                        },
                    },
                });
            });

            renderComponent();

            await waitForBatchedUpdatesWithAct();

            // Find and press the save/next button
            const nextButton = screen.getByText(/next|save/i);
            fireEvent.press(nextButton);

            await waitFor(() => {
                expect(screen.getByText(/greater than zero/i)).toBeDefined();
            });

            expect(setMoneyRequestAmountSpy).not.toHaveBeenCalled();
        });

        it('should clear the zero hours error once the user types a new value', async () => {
            // Given a draft time expense with no hours
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            rate: 5000,
                        },
                    },
                });
            });

            renderComponent();

            await waitForBatchedUpdatesWithAct();

            // And pressing Next has already surfaced the validation error
            fireEvent.press(screen.getByText(/next|save/i));

            await waitFor(() => {
                expect(screen.getByText(/greater than zero/i)).toBeDefined();
            });

            // When the user types hours into the input
            fireEvent.changeText(screen.getByLabelText('Hours'), '3');

            // Then the error disappears, since onInputChange resets it as soon as the value being validated changes
            await waitFor(() => {
                expect(screen.queryByText(/greater than zero/i)).toBeNull();
            });
        });

        it('should clear the zero hours error and reset the input when the saved hours change', async () => {
            // Given a draft time expense with no hours
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            rate: 5000,
                        },
                    },
                });
            });

            renderComponent();

            await waitForBatchedUpdatesWithAct();

            // And pressing Next has already surfaced the validation error
            fireEvent.press(screen.getByText(/next|save/i));

            await waitFor(() => {
                expect(screen.getByText(/greater than zero/i)).toBeDefined();
            });

            // When the saved hours change without the user typing anything
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    comment: {
                        units: {
                            count: 4,
                            rate: 5000,
                        },
                    },
                });
            });

            await waitForBatchedUpdatesWithAct();

            // Then the render-phase reset (not typing) clears the stale error and the input shows the new hours
            expect(screen.queryByText(/greater than zero/i)).toBeNull();
            expect(screen.getByDisplayValue('4')).toBeDefined();
        });

        it('should accept valid hours', async () => {
            const hours = 2.5;

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            count: hours,
                            rate: 5000,
                        },
                    },
                });
            });

            renderComponent();

            await waitForBatchedUpdatesWithAct();

            const nextButton = screen.getByText(/next|save/i);
            fireEvent.press(nextButton);

            await waitFor(() => {
                expect(setMoneyRequestTimeCountSpy).toHaveBeenCalledWith(TRANSACTION_ID, hours, true);
            });

            // Should compute amount: 5000 * 2.5 = 12500
            expect(setMoneyRequestAmountSpy).toHaveBeenCalledWith(TRANSACTION_ID, 12500, CONST.CURRENCY.USD);
        });
    });

    describe('time expense transaction fields', () => {
        it('should set all required transaction fields', async () => {
            const hours = 8;
            const rate = 5000;

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {outputCurrency: CONST.CURRENCY.EUR});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                    reportID: REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            count: hours,
                            rate,
                        },
                    },
                });
            });

            renderComponent();

            await waitForBatchedUpdatesWithAct();

            const nextButton = screen.getByText(/next|save/i);
            fireEvent.press(nextButton);

            await waitFor(() => {
                expect(setMoneyRequestTimeCountSpy).toHaveBeenCalledWith(TRANSACTION_ID, hours, true);
            });

            // Verify all transaction updates
            expect(setMoneyRequestAmountSpy).toHaveBeenCalledWith(TRANSACTION_ID, 40000, CONST.CURRENCY.EUR);
            expect(setMoneyRequestMerchantSpy).toHaveBeenCalledWith(TRANSACTION_ID, '8 hours @ €50.00 / hour', true);
            expect(setMoneyRequestTimeRateSpy).toHaveBeenCalledWith(TRANSACTION_ID, rate, true);
        });
    });

    describe('rate handling', () => {
        it('should use rate from transaction if available', async () => {
            const hours = 4;
            const customRate = 7500; // $75.00 (different from policy default)

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            count: hours,
                            rate: customRate,
                        },
                    },
                });
            });

            renderComponent();

            await waitForBatchedUpdatesWithAct();

            const nextButton = screen.getByText(/next|save/i);
            fireEvent.press(nextButton);

            await waitFor(() => {
                expect(setMoneyRequestAmountSpy).toHaveBeenCalledWith(TRANSACTION_ID, 30000, CONST.CURRENCY.USD);
            });
        });

        it('should use policy default rate if no transaction rate', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                    reportID: REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            count: 2,
                            // No rate specified
                        },
                    },
                });
            });

            renderComponent();

            await waitForBatchedUpdatesWithAct();

            const nextButton = screen.getByText(/next|save/i);
            fireEvent.press(nextButton);

            await waitFor(() => {
                // Policy default rate is 50 ($50.00), converted to 5000 (cents). Amount: 5000 * 2 = 10000
                expect(setMoneyRequestAmountSpy).toHaveBeenCalledWith(TRANSACTION_ID, 10000, CONST.CURRENCY.USD);
            });
        });

        it('should not save if rate is undefined', async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {units: {time: {enabled: true, rate: undefined}}});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            count: 5,
                            // No rate specified
                        },
                    },
                });
            });

            renderComponent();

            await waitForBatchedUpdatesWithAct();

            const nextButton = screen.getByText(/next|save/i);
            fireEvent.press(nextButton);

            await waitForBatchedUpdatesWithAct();

            // Should not call any setMoneyRequest functions if rate is undefined
            expect(setMoneyRequestAmountSpy).not.toHaveBeenCalled();
            expect(setMoneyRequestTimeCountSpy).not.toHaveBeenCalled();
        });
    });

    describe('iouType resolution', () => {
        it('should resolve CREATE iouType to SUBMIT when navigating to confirmation', async () => {
            const hours = 2;

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                    reportID: REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            count: hours,
                            rate: 5000,
                        },
                    },
                });
            });

            renderComponent(SCREENS.MONEY_REQUEST.STEP_HOURS, CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.CREATE);

            await waitForBatchedUpdatesWithAct();

            const nextButton = screen.getByText(/next/i);
            fireEvent.press(nextButton);

            await waitFor(() => {
                expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, TRANSACTION_ID, REPORT_ID));
            });
        });

        it('should keep SUBMIT iouType unchanged when navigating to confirmation', async () => {
            const hours = 2;

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                    reportID: REPORT_ID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TRANSACTION_ID}`, {
                    transactionID: TRANSACTION_ID,
                    reportID: REPORT_ID,
                    comment: {
                        units: {
                            count: hours,
                            rate: 5000,
                        },
                    },
                });
            });

            renderComponent(SCREENS.MONEY_REQUEST.STEP_HOURS, CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT);

            await waitForBatchedUpdatesWithAct();

            const nextButton = screen.getByText(/next/i);
            fireEvent.press(nextButton);

            await waitFor(() => {
                expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, TRANSACTION_ID, REPORT_ID));
            });
        });
    });
});
