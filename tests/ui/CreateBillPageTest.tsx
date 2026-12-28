import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import * as BillPay from '@libs/actions/BillPay';
import Navigation from '@libs/Navigation/Navigation';

import CreateBillPage from '@pages/bills/CreateBillPage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type {Domain} from '@src/types/onyx';
import type {HardwareBackPressEvent} from '@src/types/utils/ReactNativeCompat';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import {BackHandler} from 'react-native';
import Onyx from 'react-native-onyx';

import type * as MockUseConfirmModalUtil from '../utils/mockUseConfirmModal';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import {MockModalActions, mockShowConfirmModal, resetMockConfirmModal, resolveShowConfirmModal} from '../utils/mockUseConfirmModal';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type MockNavigationAction = {type: string; source?: string; target?: string};
type MockBeforeRemoveEvent = {data: {action: MockNavigationAction}};
type HardwareBackHandler = (event: HardwareBackPressEvent) => boolean | null | undefined;

const mockHardwareBackPressEvent: HardwareBackPressEvent = {
    type: 'hardwareBackPress',
    timeStamp: 0,
};
const mockCreatedReportID = '999';
const mockRootKey = 'root';
const mockRHPRouteKey = 'rhp-route';
const mockPreventRemoveFlags: boolean[] = [];
let mockLastPreventRemoveCallback: ((e: MockBeforeRemoveEvent) => void) | undefined;

const mockNavigationDispatch = jest.fn();

jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    const react = jest.requireActual<{
        useEffect: (effect: () => undefined | (() => void), deps: unknown[]) => void;
    }>('react');
    const screensMock = jest.requireActual<{default: typeof SCREENS}>('@src/SCREENS').default;
    return {
        ...actual,
        useIsFocused: () => true,
        useNavigation: () => ({
            navigate: jest.fn(),
            goBack: jest.fn(),
            isFocused: () => true,
            addListener: jest.fn(() => jest.fn()),
            getState: () => ({
                type: 'stack',
                key: 'money-request-stack',
                index: 0,
                routes: [{key: 'create-bill-route'}],
            }),
            getParent: () => ({isFocused: () => true}),
        }),
        useRoute: () => ({
            key: 'create-bill-route',
            name: screensMock.MONEY_REQUEST.CREATE_BILL,
            params: {},
        }),
        useFocusEffect: (callback: () => undefined | (() => void)) => {
            react.useEffect(callback, [callback]);
        },
        usePreventRemove: (shouldPreventRemove: boolean, callback: (e: MockBeforeRemoveEvent) => void) => {
            mockPreventRemoveFlags.push(shouldPreventRemove);
            mockLastPreventRemoveCallback = callback;
        },
    };
});

jest.mock('@hooks/useConfirmModal', () => {
    const {default: mockUseConfirmModal} = jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal');
    return mockUseConfirmModal;
});

jest.mock('@components/Modal/Global/ModalContext', () => {
    const {createMockModalContextModule} = jest.requireActual<typeof MockUseConfirmModalUtil>('../utils/mockUseConfirmModal');
    return createMockModalContextModule();
});

jest.mock('@libs/Navigation/navigationRef', () => {
    const screensMock = jest.requireActual<{default: typeof SCREENS}>('@src/SCREENS').default;
    return {
        __esModule: true,
        default: {
            get current() {
                return {
                    dispatch: mockNavigationDispatch,
                    goBack: jest.fn(),
                    getCurrentRoute: () => ({
                        name: screensMock.MONEY_REQUEST.CREATE_BILL,
                        params: {},
                    }),
                };
            },
            isReady: () => true,
            getRootState: () => ({key: mockRootKey, routes: [{key: mockRHPRouteKey}]}),
            getCurrentRoute: () => ({name: screensMock.MONEY_REQUEST.CREATE_BILL, params: {}}),
        },
    };
});

const mockIsSearchTopmostFullScreenRoute = jest.fn(() => false);
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => ({
    __esModule: true,
    default: () => mockIsSearchTopmostFullScreenRoute(),
}));

jest.mock('@libs/actions/BillPay', () => ({
    createBill: jest.fn(() => mockCreatedReportID),
}));

const RECEIVER_ACCOUNT_ID = 170;
const RECEIVER_EMAIL = 'receiver@receiver.com';
const RECEIVER_DISPLAY_NAME = 'Receiver Contact';

function renderCreateBillPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrencyListContextProvider, PersonalDetailsByLoginProvider, LocaleContextProvider]}>
            <CreateBillPage />
        </ComposeProviders>,
    );
}

describe('CreateBillPage', () => {
    let backHandlerSpy: jest.SpyInstance;
    let dismissModalWithReportSpy: jest.SpyInstance;
    let hardwareBackListeners: HardwareBackHandler[] = [];

    const pressHardwareBack = (): boolean => {
        let handled = false;
        act(() => {
            for (let i = hardwareBackListeners.length - 1; i >= 0; i--) {
                if (hardwareBackListeners[i]?.(mockHardwareBackPressEvent)) {
                    handled = true;
                    break;
                }
            }
        });
        return handled;
    };

    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        resetMockConfirmModal();
        mockPreventRemoveFlags.length = 0;
        mockLastPreventRemoveCallback = undefined;
        hardwareBackListeners = [];
        backHandlerSpy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
            hardwareBackListeners.push(handler);
            return {
                remove: () => {
                    const index = hardwareBackListeners.indexOf(handler);
                    if (index !== -1) {
                        hardwareBackListeners.splice(index, 1);
                    }
                },
            };
        });
        dismissModalWithReportSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});

        await Onyx.clear();
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
        await Onyx.set(ONYXKEYS.SESSION, {
            email: 'admin@receiver.com',
            accountID: 1,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, {
            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
            role: CONST.POLICY.ROLE.ADMIN,
            pendingAction: undefined,
            archivedDate: undefined,
        });
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.DOMAIN}99`,
            createMock<Domain>({
                accountID: 99,
                email: '+@receiver.com',
                validated: true,
                technicalContactEmail: RECEIVER_EMAIL,
            }),
        );
        await Onyx.set(ONYXKEYS.CURRENCY_LIST, {
            [CONST.CURRENCY.USD]: {symbol: '$', decimals: 2, name: 'US Dollar'},
            [CONST.CURRENCY.EUR]: {symbol: '€', decimals: 2, name: 'Euro'},
        });
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [RECEIVER_ACCOUNT_ID]: {
                accountID: RECEIVER_ACCOUNT_ID,
                login: RECEIVER_EMAIL,
                displayName: RECEIVER_DISPLAY_NAME,
            },
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        backHandlerSpy.mockRestore();
        dismissModalWithReportSpy.mockRestore();
    });

    it('renders the technical contact name and email in the To row', async () => {
        // Given a policy admin whose domain has a technical contact with personal details
        // When the Create bill page renders
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        // Then the To row shows the technical contact's display name and email
        expect(screen.getByText('To')).toBeOnTheScreen();
        expect(screen.getByText(RECEIVER_DISPLAY_NAME)).toBeOnTheScreen();
        expect(screen.getByText(RECEIVER_EMAIL)).toBeOnTheScreen();
    });

    it('shows the required field error for empty fields and format errors for invalid input', async () => {
        // Given the Create bill page with empty amount, vendor email and merchant inputs
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        // When the user submits without entering those required fields
        fireEvent.press(screen.getByRole('button', {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then each empty required field shows the consistent required field error
        expect(screen.getAllByText('This field is required')).toHaveLength(3);

        // When the user enters a zero amount and an invalid vendor email, then submits again
        fireEvent.changeText(screen.getByLabelText('Amount'), '0');
        fireEvent.changeText(screen.getByLabelText('Vendor email'), 'not-an-email');
        fireEvent.press(screen.getByRole('button', {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then those non-empty fields show their format errors while the empty merchant keeps the required error
        expect(screen.getByText('Invalid amount')).toBeOnTheScreen();
        expect(screen.getByText('Please enter a valid email address')).toBeOnTheScreen();
        expect(screen.getAllByText('This field is required')).toHaveLength(1);
    });

    it('shows the discard changes modal on device back after entering an amount and stops prompting once cleared', async () => {
        // Given the Create bill page where the user enters an amount
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        mockPreventRemoveFlags.length = 0;
        fireEvent.changeText(screen.getByLabelText('Amount'), '25');
        await waitForBatchedUpdatesWithAct();

        // Then the native removal guard arms during render
        expect(mockPreventRemoveFlags.some(Boolean)).toBe(true);

        // When the user presses the device back button
        expect(pressHardwareBack()).toBe(true);

        // Then the discard changes modal opens
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveShowConfirmModal({action: MockModalActions.CLOSE});
        });

        // When the user clears the amount back to empty
        mockPreventRemoveFlags.length = 0;
        fireEvent.changeText(screen.getByLabelText('Amount'), '');
        await waitForBatchedUpdatesWithAct();

        // Then the discard guard disarms and device back passes through
        expect(mockPreventRemoveFlags.some(Boolean)).toBe(false);
        expect(pressHardwareBack()).toBe(false);
    });

    it('shows the discard changes modal on device back after editing vendor email or merchant', async () => {
        // Given the Create bill page where the user enters a vendor email
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
        await waitForBatchedUpdatesWithAct();

        // When the user presses the device back button
        expect(pressHardwareBack()).toBe(true);

        // Then the discard changes modal opens
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveShowConfirmModal({action: MockModalActions.CLOSE});
        });

        // When the user clears vendor email and instead enters a merchant
        fireEvent.changeText(screen.getByLabelText('Vendor email'), '');
        fireEvent.changeText(screen.getByLabelText('Merchant'), 'Acme Corp');
        await waitForBatchedUpdatesWithAct();

        // Then device back still opens the discard changes modal
        expect(pressHardwareBack()).toBe(true);
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(2);
    });

    it('shows the discard changes modal on device back after changing currency and stops prompting once reverted to USD', async () => {
        // Given the Create bill page with the default USD currency
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        // When the user opens the currency picker and selects EUR
        fireEvent.press(screen.getByLabelText(`Currency, ${CONST.CURRENCY.USD}`));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(`${CONST.CURRENCY.EUR} - €`));
        await waitForBatchedUpdatesWithAct();

        // Then device back opens the discard changes modal
        expect(pressHardwareBack()).toBe(true);
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveShowConfirmModal({action: MockModalActions.CLOSE});
        });

        // When the user changes the currency back to USD
        fireEvent.press(screen.getByLabelText(`Currency, ${CONST.CURRENCY.EUR}`));
        await waitForBatchedUpdatesWithAct();
        mockPreventRemoveFlags.length = 0;
        fireEvent.press(screen.getByText(`${CONST.CURRENCY.USD} - $`));
        await waitForBatchedUpdatesWithAct();

        // Then the discard guard disarms and device back does not open the discard changes modal again.
        // Under Jest, ReanimatedModal never finishes its hide animation, so its own BackHandler listener still consumes the event.
        expect(mockPreventRemoveFlags.some(Boolean)).toBe(false);
        pressHardwareBack();
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });

    it('shows the discard changes modal on device back after clearing the date', async () => {
        // Given the Create bill page with the default date filled in
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        // When the user clears the date field
        fireEvent.press(screen.getByLabelText('Clear Date'));
        await waitForBatchedUpdatesWithAct();

        // Then device back opens the discard changes modal
        expect(pressHardwareBack()).toBe(true);
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });

    it('suppresses the discard changes modal when submitting a valid bill', async () => {
        // Given the Create bill page with valid inputs filled in
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByLabelText('Amount'), '42');
        fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
        fireEvent.changeText(screen.getByLabelText('Merchant'), 'Acme Corp');
        await waitForBatchedUpdatesWithAct();

        // When the user submits the form and navigation removes the screen
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        const dismissAction: MockNavigationAction = {type: CONST.NAVIGATION.ACTION_TYPE.GO_BACK};
        act(() => {
            mockLastPreventRemoveCallback?.({data: {action: dismissAction}});
        });

        // Then the bill is created, the modal dismisses, and the discard changes modal is not shown
        expect(BillPay.createBill).toHaveBeenCalledTimes(1);
        expect(dismissModalWithReportSpy).toHaveBeenCalledWith({reportID: mockCreatedReportID});
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(mockNavigationDispatch).toHaveBeenCalledWith(dismissAction);
    });

    it('clears the discard guard when access is lost and stays clean when access returns', async () => {
        // Given the Create bill page where the policy admin enters an amount
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByLabelText('Amount'), '25');
        await waitForBatchedUpdatesWithAct();
        expect(pressHardwareBack()).toBe(true);
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveShowConfirmModal({action: MockModalActions.CLOSE});
        });

        // When the user loses policy admin access so the Not Found view replaces the form
        mockPreventRemoveFlags.length = 0;
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {role: CONST.POLICY.ROLE.USER});
        });
        await waitForBatchedUpdatesWithAct();

        // Then going back from Not Found does not show the discard changes modal
        expect(screen.getByTestId('FullPageNotFoundView')).toBeOnTheScreen();
        expect(mockPreventRemoveFlags.some(Boolean)).toBe(false);
        expect(pressHardwareBack()).toBe(false);
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

        // When the user regains policy admin access and the empty form remounts
        mockPreventRemoveFlags.length = 0;
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {role: CONST.POLICY.ROLE.ADMIN});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the remounted empty form does not report stale unsaved changes
        expect(screen.getByLabelText('Amount')).toBeOnTheScreen();
        expect(mockPreventRemoveFlags.some(Boolean)).toBe(false);
        expect(pressHardwareBack()).toBe(false);
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });

    it('closes the whole RHP when discarding changes after clicking outside the RHP', async () => {
        // Given the Create bill page where the user enters an amount
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByLabelText('Amount'), '25');
        await waitForBatchedUpdatesWithAct();

        // When a click outside the RHP triggers a root-sourced go back and the user confirms discarding changes
        const outsideRHPAction: MockNavigationAction = {
            type: CONST.NAVIGATION.ACTION_TYPE.GO_BACK,
            source: mockRHPRouteKey,
        };
        act(() => {
            mockLastPreventRemoveCallback?.({data: {action: outsideRHPAction}});
        });
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveShowConfirmModal({action: MockModalActions.CONFIRM});
        });

        // Then the replayed navigation targets the root navigator so the entire RHP closes
        expect(mockNavigationDispatch).toHaveBeenCalledWith({...outsideRHPAction, target: mockRootKey});
    });

    it.each([
        CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
        ` ${CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT} `,
        CONST.TRANSACTION.DEFAULT_MERCHANT,
        ` ${CONST.TRANSACTION.DEFAULT_MERCHANT} `,
    ])('rejects reserved merchant value "%s" without creating a bill or navigating', async (invalidMerchant) => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});

        try {
            // Given the Create bill page with valid amount and vendor email and a reserved merchant value
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.changeText(screen.getByLabelText('Amount'), '25');
            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            fireEvent.changeText(screen.getByLabelText('Merchant'), invalidMerchant);

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then the merchant field shows the invalid merchant error and submission is blocked
            expect(screen.getByText('Please enter a valid merchant')).toBeOnTheScreen();
            expect(createBillSpy).not.toHaveBeenCalled();
            expect(dismissModalSpy).not.toHaveBeenCalled();
        } finally {
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
        }
    });

    it('rejects a merchant longer than the maximum byte limit without creating a bill', async () => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});

        try {
            // Given the Create bill page with valid amount and vendor email and an overlong merchant
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            const overlongMerchant = 'a'.repeat(CONST.MERCHANT_NAME_MAX_BYTES + 1);
            fireEvent.changeText(screen.getByLabelText('Amount'), '25');
            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            fireEvent.changeText(screen.getByLabelText('Merchant'), overlongMerchant);

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then the merchant field shows the length limit error and submission is blocked
            expect(screen.getByText(`Character limit exceeded (${CONST.MERCHANT_NAME_MAX_BYTES + 1}/${CONST.MERCHANT_NAME_MAX_BYTES})`)).toBeOnTheScreen();
            expect(createBillSpy).not.toHaveBeenCalled();
            expect(dismissModalSpy).not.toHaveBeenCalled();
        } finally {
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
        }
    });

    it('rejects a merchant with HTML tags without creating a bill', async () => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});

        try {
            // Given the Create bill page with valid amount and vendor email and a merchant containing HTML tags
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.changeText(screen.getByLabelText('Amount'), '25');
            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            fireEvent.changeText(screen.getByLabelText('Merchant'), '<✓>');

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then the merchant field shows the invalid character error and submission is blocked
            expect(screen.getByText('Invalid character')).toBeOnTheScreen();
            expect(createBillSpy).not.toHaveBeenCalled();
            expect(dismissModalSpy).not.toHaveBeenCalled();
        } finally {
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
        }
    });

    it('creates a bill and navigates when a valid merchant is entered', async () => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});

        try {
            // Given the Create bill page with valid amount, vendor email, and an ordinary merchant surrounded by whitespace
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.changeText(screen.getByLabelText('Amount'), '25');
            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            fireEvent.changeText(screen.getByLabelText('Merchant'), '  Acme Supplies  ');

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then createBill runs with the trimmed merchant and the modal dismisses to the new bill report
            expect(createBillSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    merchant: 'Acme Supplies',
                    submitterEmail: 'vendor@example.com',
                    amount: 2500,
                }),
            );
            expect(dismissModalSpy).toHaveBeenCalledWith({reportID: 'bill-report-1'});
        } finally {
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
        }
    });

    it('does not show a required error on amount when changing currency from a focused empty amount input', async () => {
        // Given a policy admin on the Create bill page with the cursor in an empty amount input
        jest.useFakeTimers();
        try {
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            const amountInput = screen.getByLabelText('Amount');
            fireEvent(amountInput, 'focus');

            // When the admin opens the currency picker, the amount input blurs, and the admin selects EUR
            fireEvent.press(screen.getByLabelText('Currency, USD'));
            fireEvent(amountInput, 'blur');
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('EUR - €'));
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the currency updates to EUR without showing a required error on amount, even after editing another field
            expect(screen.getByLabelText('Currency, EUR')).toBeOnTheScreen();
            expect(screen.queryByText('This field is required')).toBeNull();

            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText('This field is required')).toBeNull();
        } finally {
            jest.useRealTimers();
        }
    });

    it('still validates an empty amount input when blurring it without opening the currency picker', async () => {
        // Given a policy admin on the Create bill page with the cursor in an empty amount input
        jest.useFakeTimers();
        try {
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            const amountInput = screen.getByLabelText('Amount');
            fireEvent(amountInput, 'focus');

            // When the admin blurs the amount input without opening the currency picker
            fireEvent(amountInput, 'blur');
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the required field error shows on the amount input
            expect(screen.getByText('This field is required')).toBeOnTheScreen();
        } finally {
            jest.useRealTimers();
        }
    });

    it('does not show a required error when tabbing from an empty amount input to the currency button, and validates once focus leaves the field', async () => {
        // Given a policy admin on the Create bill page with the cursor in an empty amount input
        jest.useFakeTimers();
        try {
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            const amountInput = screen.getByLabelText('Amount');
            const currencyButton = screen.getByRole(CONST.ROLE.BUTTON, {name: `Currency, ${CONST.CURRENCY.USD}`});
            const currencyButtonInstance: unknown = currencyButton.parent?.instance;
            expect(currencyButtonInstance).toBeTruthy();

            fireEvent(amountInput, 'focus');

            // When the admin tabs from the amount input to the currency button
            fireEvent(amountInput, 'blur', {nativeEvent: {relatedTarget: currencyButtonInstance}});
            fireEvent(currencyButton, 'focus');
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then no required field error shows while focus is on the currency button
            expect(screen.queryByText('This field is required')).toBeNull();

            // When the admin activates the currency button via keyboard, which blurs the button before calling onPress, and picks EUR
            fireEvent(currencyButton, 'pressIn');
            fireEvent(currencyButton, 'pressOut');
            fireEvent(currencyButton, 'blur', {nativeEvent: {relatedTarget: null}});
            fireEvent.press(currencyButton);
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('EUR - €'));
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the currency updates to EUR without showing a required field error
            expect(screen.getByLabelText(`Currency, ${CONST.CURRENCY.EUR}`)).toBeOnTheScreen();
            expect(screen.queryByText('This field is required')).toBeNull();

            // When the admin focuses the currency button again and tabs out to another field without opening the picker
            const updatedCurrencyButton = screen.getByRole(CONST.ROLE.BUTTON, {name: `Currency, ${CONST.CURRENCY.EUR}`});
            fireEvent(updatedCurrencyButton, 'focus');
            fireEvent(updatedCurrencyButton, 'blur', {nativeEvent: {relatedTarget: null}});
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the required field error shows on the amount input
            expect(screen.getByText('This field is required')).toBeOnTheScreen();
        } finally {
            jest.useRealTimers();
        }
    });

    it('keeps the user on Spend when the bill is created from Spend', async () => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);

        try {
            // Given the Create bill page opened over Spend, where opening the bill report would switch the user to Inbox
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.changeText(screen.getByLabelText('Amount'), '25');
            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            fireEvent.changeText(screen.getByLabelText('Merchant'), 'Acme Supplies');

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then the bill is created and only the form closes, so the user stays on Spend instead of going to Inbox
            expect(createBillSpy).toHaveBeenCalledTimes(1);
            expect(dismissModalSpy).toHaveBeenCalledTimes(1);
            expect(dismissModalWithReportSpy).not.toHaveBeenCalled();
        } finally {
            mockIsSearchTopmostFullScreenRoute.mockReturnValue(false);
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
        }
    });
});
