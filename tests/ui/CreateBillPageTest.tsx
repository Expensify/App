import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type PDFThumbnailProps from '@components/PDFThumbnail/types';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import Accessibility from '@libs/Accessibility';
import * as BillPay from '@libs/actions/BillPay';
import * as HadTabNavigation from '@libs/hadTabNavigation';
import Navigation from '@libs/Navigation/Navigation';
import ReceiptStorage from '@libs/ReceiptStorage';
import {resetCycle} from '@libs/ScreenFocusArbiter';
import {buildCannedSearchQuery} from '@libs/SearchQueryUtils';
import * as SuppressFocusRing from '@libs/suppressFocusRing';
import type * as ValidateAttachmentFileModule from '@libs/validateAttachmentFile';
import validateAttachmentFile from '@libs/validateAttachmentFile';

import CreateBillPage from '@pages/bills/CreateBillPage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {useSplashScreenState} from '@src/SplashScreenStateContext';
import type {Domain} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';
import type {HardwareBackPressEvent} from '@src/types/utils/ReactNativeCompat';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import {BackHandler, TextInput} from 'react-native';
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
let mockRootState: Record<string, unknown> = {key: mockRootKey, routes: [{key: mockRHPRouteKey}]};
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
            getRootState: () => mockRootState,
            getCurrentRoute: () => ({name: screensMock.MONEY_REQUEST.CREATE_BILL, params: {}}),
        },
    };
});

jest.mock('@src/SplashScreenStateContext', () => ({useSplashScreenState: jest.fn()}));
jest.mock('@libs/isWindowReadyToFocus', () => () => Promise.resolve());

const mockIsSearchTopmostFullScreenRoute = jest.fn(() => false);
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => ({
    __esModule: true,
    default: () => mockIsSearchTopmostFullScreenRoute(),
}));

jest.mock('@libs/actions/BillPay', () => ({
    createBill: jest.fn(() => mockCreatedReportID),
}));

type MockPickerOptions = {
    onPicked: (files: FileObject[]) => void;
    onCanceled?: () => void;
    onClosed?: () => void;
};

let mockPickedFiles: FileObject[] = [];
let mockIsPickerPending = false;
let latestOpenPickerOptions: MockPickerOptions | undefined;
const mockOpenPicker = jest.fn((options: MockPickerOptions) => {
    latestOpenPickerOptions = options;
    if (!mockIsPickerPending) {
        options.onPicked(mockPickedFiles);
    }
});
let mockPDFValidationMode: 'success' | 'password' | 'error' | 'pending' = 'success';
let latestPDFThumbnailProps: PDFThumbnailProps | undefined;

jest.mock('@components/AttachmentPicker', () => ({
    __esModule: true,
    default: ({children}: {children: (props: {openPicker: (options: MockPickerOptions) => void}) => React.ReactNode}) => children({openPicker: mockOpenPicker}),
}));

jest.mock('@components/PDFThumbnail', () => {
    const react = jest.requireActual<{
        useEffect: (effect: () => undefined | (() => void), deps: unknown[]) => void;
    }>('react');
    return {
        __esModule: true,
        default: (props: PDFThumbnailProps) => {
            latestPDFThumbnailProps = props;
            react.useEffect(() => {
                if (mockPDFValidationMode === 'success') {
                    props.onLoadSuccess?.(1);
                } else if (mockPDFValidationMode === 'password') {
                    props.onPassword?.();
                } else if (mockPDFValidationMode === 'error') {
                    props.onLoadError?.();
                }
            }, [props]);
            return null;
        },
    };
});

jest.mock('@libs/ReceiptStorage/durableFolder', () => ({
    isInDurableFolder: jest.fn((uri: unknown) => typeof uri === 'string' && uri.includes('/receipts/')),
}));

jest.mock('@libs/validateAttachmentFile', () => {
    const actual = jest.requireActual<typeof ValidateAttachmentFileModule>('@libs/validateAttachmentFile').default;
    return {
        __esModule: true,
        default: jest.fn(actual),
    };
});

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

function fillRequiredBillFields() {
    fireEvent.changeText(screen.getByLabelText('Amount'), '125.00');
    fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@vendor.com');
    fireEvent.changeText(screen.getByLabelText('Merchant'), 'Acme Supplies');
}

describe('CreateBillPage', () => {
    let backHandlerSpy: jest.SpyInstance;
    let dismissModalWithReportSpy: jest.SpyInstance;
    let discardReceiptSpy: jest.SpyInstance;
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
        resetCycle();
        jest.mocked(useSplashScreenState).mockReturnValue({splashScreenState: CONST.BOOT_SPLASH_STATE.HIDDEN});
        jest.mocked(validateAttachmentFile).mockImplementation(jest.requireActual<typeof ValidateAttachmentFileModule>('@libs/validateAttachmentFile').default);
        mockPickedFiles = [];
        mockIsPickerPending = false;
        latestOpenPickerOptions = undefined;
        mockPDFValidationMode = 'success';
        latestPDFThumbnailProps = undefined;
        // Earlier tests restore the createBill spy, which clears its implementation.
        jest.mocked(BillPay.createBill).mockReturnValue(mockCreatedReportID);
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
        discardReceiptSpy = jest.spyOn(ReceiptStorage, 'discard').mockResolvedValue();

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
        jest.useRealTimers();
        backHandlerSpy.mockRestore();
        dismissModalWithReportSpy.mockRestore();
        discardReceiptSpy.mockRestore();
    });

    it('focuses the Amount field after the screen transition ends', async () => {
        const focus = jest.spyOn(TextInput.prototype, 'focus');

        try {
            // Given the Create bill page renders with an empty Amount field
            jest.useFakeTimers();
            renderCreateBillPage();
            await act(async () => {
                await Promise.resolve();
            });

            // When the page has not finished its entry transition
            // Then nothing has focus yet, so the field is not focused during the mounting transition
            expect(focus).not.toHaveBeenCalled();

            // When the entry transition finishes
            await act(async () => {
                jest.advanceTimersByTime(CONST.SCREEN_TRANSITION_END_TIMEOUT);
            });

            // Then the Amount input receives focus without showing validation errors
            expect(focus).toHaveBeenCalled();
            expect(focus.mock.contexts.at(-1)).toHaveProperty('props.accessibilityLabel', 'Amount');
            expect(screen.queryByText('This field is required')).toBeNull();
        } finally {
            focus.mockRestore();
        }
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
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then each empty required field shows the consistent required field error
        expect(screen.getAllByText('This field is required')).toHaveLength(3);

        // When the user enters a zero amount and an invalid vendor email, then submits again
        fireEvent.changeText(screen.getByLabelText('Amount'), '0');
        fireEvent.changeText(screen.getByLabelText('Vendor email'), 'not-an-email');
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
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

    it('shows the discard changes modal on device back after attaching a PDF and stops prompting once it is removed', async () => {
        // Given the Create bill page where the user attaches a PDF and changes nothing else
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        mockPickedFiles = [
            {
                name: 'invoice.pdf',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
                size: 1024,
                uri: 'file:///tmp/invoice.pdf',
            },
        ];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('invoice.pdf')).toBeOnTheScreen();
        });

        // When the user presses the device back button
        expect(pressHardwareBack()).toBe(true);

        // Then the discard changes modal opens
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveShowConfirmModal({action: MockModalActions.CLOSE});
        });

        // When the user removes the attached PDF
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Remove'}));
        await waitForBatchedUpdatesWithAct();

        // Then device back passes through
        expect(pressHardwareBack()).toBe(false);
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

    it('locks text inputs while the discard changes modal is visible and unlocks them on cancel', async () => {
        // Given the Create bill page where the policy admin enters an amount
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        const amountInput = screen.getByLabelText('Amount');
        const vendorEmailInput = screen.getByLabelText('Vendor email');
        const merchantInput = screen.getByLabelText('Merchant');

        expect(amountInput).toHaveProp('readOnly', false);
        expect(vendorEmailInput).toHaveProp('editable', true);
        expect(merchantInput).toHaveProp('editable', true);

        fireEvent.changeText(amountInput, '25');
        await waitForBatchedUpdatesWithAct();

        // When the discard guard intercepts a back navigation to open the discard changes modal
        const goBackAction: MockNavigationAction = {type: CONST.NAVIGATION.ACTION_TYPE.GO_BACK};
        act(() => {
            mockLastPreventRemoveCallback?.({data: {action: goBackAction}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then all text inputs lock so iOS cannot refocus them over the modal
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(screen.getByLabelText('Amount')).toHaveProp('readOnly', true);
        expect(screen.getByLabelText('Vendor email')).toHaveProp('editable', false);
        expect(screen.getByLabelText('Merchant')).toHaveProp('editable', false);

        // When the policy admin cancels the discard changes modal
        await act(async () => {
            resolveShowConfirmModal({action: MockModalActions.CLOSE});
        });
        await waitForBatchedUpdatesWithAct();

        // Then all text inputs unlock so the policy admin can edit them again
        expect(screen.getByLabelText('Amount')).toHaveProp('readOnly', false);
        expect(screen.getByLabelText('Vendor email')).toHaveProp('editable', true);
        expect(screen.getByLabelText('Merchant')).toHaveProp('editable', true);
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

    it('passes billSenderAccountID when the vendor has personal details', async () => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});

        try {
            // Given a vendor whose personal details are loaded in Onyx
            const vendorAccountID = 200;
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [vendorAccountID]: {
                    accountID: vendorAccountID,
                    login: 'vendor@example.com',
                    displayName: 'Acme Vendor',
                },
            });
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            fireEvent.changeText(screen.getByLabelText('Amount'), '25');
            fireEvent.changeText(screen.getByLabelText('Vendor email'), '  Vendor@Example.com  ');
            fireEvent.changeText(screen.getByLabelText('Merchant'), 'Acme Supplies');

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then createBill receives the normalized vendor email and matching billSenderAccountID
            expect(createBillSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    submitterEmail: 'vendor@example.com',
                    billSenderAccountID: 200,
                }),
            );
        } finally {
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
        }
    });

    it('submits a bill without a PDF attachment when none is selected', async () => {
        // Given the Create bill page filled out with valid required fields and no attached PDF
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        // When the user submits the form
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then createBill runs without a file and navigates to the optimistic bill report
        expect(BillPay.createBill).toHaveBeenCalledWith(
            expect.objectContaining({
                domain: 'receiver.com',
                submitterEmail: 'vendor@vendor.com',
                merchant: 'Acme Supplies',
                amount: 12500,
                currency: CONST.CURRENCY.USD,
                receiverAccountID: RECEIVER_ACCOUNT_ID,
                file: undefined,
            }),
        );
        expect(dismissModalWithReportSpy).toHaveBeenCalledWith({reportID: mockCreatedReportID});
    });

    it('attaches and replaces a PDF before submitting', async () => {
        // Given the Create bill page filled out with valid required fields
        const firstPDF: FileObject = {
            name: 'invoice-first.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/invoice-first.pdf',
        };
        const secondPDF: FileObject = {
            name: 'invoice-second.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 2048,
            uri: 'file:///tmp/invoice-second.pdf',
        };
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        // When the user attaches a valid PDF file and then replaces it with a second PDF
        mockPickedFiles = [firstPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('invoice-first.pdf')).toBeOnTheScreen();
        });

        mockPickedFiles = [secondPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('invoice-second.pdf')).toBeOnTheScreen();
        });
        expect(screen.queryByText('invoice-first.pdf')).not.toBeOnTheScreen();

        // When the user submits with the replacement PDF attached
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then createBill receives the replacement PDF file
        expect(BillPay.createBill).toHaveBeenCalledWith(expect.objectContaining({file: secondPDF}));
    });

    it('removes an attached PDF before submitting', async () => {
        // Given the Create bill page with valid required fields and an attached PDF
        const attachedPDF: FileObject = {
            name: 'invoice.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/invoice.pdf',
        };
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        mockPickedFiles = [attachedPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('invoice.pdf')).toBeOnTheScreen();
        });

        // When the user removes the attached PDF and submits the form
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Remove'}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('invoice.pdf')).not.toBeOnTheScreen();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'})).toBeOnTheScreen();

        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then createBill runs without a file
        expect(BillPay.createBill).toHaveBeenCalledWith(expect.objectContaining({file: undefined}));
    });

    it('rejects non-PDF, oversized, and undersized files while keeping a valid attached PDF', async () => {
        // Given the Create bill page with a valid PDF already attached
        const validPDF: FileObject = {
            name: 'valid.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/valid.pdf',
        };
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        mockPickedFiles = [validPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('valid.pdf')).toBeOnTheScreen();
        });

        // When the user tries to attach a non-PDF file
        mockPickedFiles = [
            {
                name: 'receipt.png',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PNG,
                size: 1024,
                uri: 'file:///tmp/receipt.png',
            },
        ];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('This file type is not allowed. Please try a different file type.')).toBeOnTheScreen();
        });

        // Then the previous valid PDF stays attached
        expect(screen.getByText('valid.pdf')).toBeOnTheScreen();

        // When the user tries to attach an oversized PDF
        mockPickedFiles = [
            {
                name: 'huge.pdf',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
                size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1,
                uri: 'file:///tmp/huge.pdf',
            },
        ];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('Attachment size is larger than 24 MB limit')).toBeOnTheScreen();
        });

        // When the user tries to attach a PDF smaller than the minimum allowed size
        mockPickedFiles = [
            {
                name: 'empty.pdf',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
                size: 100,
                uri: 'file:///tmp/empty.pdf',
            },
        ];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('Attachment size must be greater than 240 bytes')).toBeOnTheScreen();
        });

        // Then the valid PDF is still preserved
        expect(screen.getByText('valid.pdf')).toBeOnTheScreen();

        // When the user attaches another valid PDF, the error clears
        mockPickedFiles = [
            {
                name: 'replacement.pdf',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
                size: 2048,
                uri: 'file:///tmp/replacement.pdf',
            },
        ];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('replacement.pdf')).toBeOnTheScreen();
        });
        expect(screen.queryByText('Attachment size must be greater than 240 bytes')).not.toBeOnTheScreen();

        // When another error occurs and the user removes the attachment, the error clears too
        mockPickedFiles = [
            {
                name: 'bad.txt',
                type: CONST.SHARE_FILE_MIMETYPE.TEXT,
                size: 1024,
                uri: 'file:///tmp/bad.txt',
            },
        ];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('This file type is not allowed. Please try a different file type.')).toBeOnTheScreen();
        });

        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Remove'}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('This file type is not allowed. Please try a different file type.')).not.toBeOnTheScreen();
        expect(screen.queryByText('replacement.pdf')).not.toBeOnTheScreen();
    });

    it('revokes superseded and unmounted blob URIs and ignores stale async validations', async () => {
        // Given a stubbed URL.revokeObjectURL and a deferred first PDF validation
        const originalDescriptor = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
        const revokeObjectURLMock = jest.fn();
        Object.defineProperty(URL, 'revokeObjectURL', {
            value: revokeObjectURLMock,
            configurable: true,
            writable: true,
        });

        let resolveFirstValidation!: (result: Awaited<ReturnType<typeof validateAttachmentFile>>) => void;
        const firstDeferred = new Promise<Awaited<ReturnType<typeof validateAttachmentFile>>>((resolve) => {
            resolveFirstValidation = resolve;
        });

        const slowPDF: FileObject = {
            name: 'slow.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'blob:slow-original',
        };
        const validatedSlowPDF: FileObject = {
            ...slowPDF,
            uri: 'blob:slow-validated',
        };
        const fastPDF: FileObject = {
            name: 'fast.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 2048,
            uri: 'blob:fast-original',
        };
        const validatedFastPDF: FileObject = {
            ...fastPDF,
            uri: 'blob:fast-validated',
        };

        jest.mocked(validateAttachmentFile)
            .mockImplementationOnce(() => firstDeferred)
            .mockResolvedValueOnce({isValid: true, file: validatedFastPDF});

        try {
            const {unmount} = renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            // When the user picks a first PDF whose validation stays pending, then picks a second PDF that finishes first
            mockPickedFiles = [slowPDF];
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));

            mockPickedFiles = [fastPDF];
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
            await waitFor(() => {
                expect(screen.getByText('fast.pdf')).toBeOnTheScreen();
            });

            // And the stale first validation resolves afterward
            resolveFirstValidation({isValid: true, file: validatedSlowPDF});
            await waitForBatchedUpdatesWithAct();

            // Then the second PDF stays shown and the stale validated blob URI is revoked
            expect(screen.getByText('fast.pdf')).toBeOnTheScreen();
            expect(screen.queryByText('slow.pdf')).not.toBeOnTheScreen();
            expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:slow-validated');

            // When the page unmounts with the second PDF still attached
            unmount();

            // Then the attached PDF's blob URI is revoked on cleanup
            expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:fast-validated');

            // When a fresh form submits a bill with a blob PDF and then unmounts
            revokeObjectURLMock.mockClear();
            const submittedBlobPDF: FileObject = {
                name: 'submitted.pdf',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
                size: 1024,
                uri: 'blob:submitted-original',
            };
            const validatedSubmittedBlobPDF: FileObject = {
                ...submittedBlobPDF,
                uri: 'blob:submitted-validated',
            };
            jest.mocked(validateAttachmentFile).mockResolvedValueOnce({isValid: true, file: validatedSubmittedBlobPDF});

            const {unmount: unmountAfterSubmit} = renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();
            fillRequiredBillFields();

            mockPickedFiles = [submittedBlobPDF];
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
            await waitFor(() => {
                expect(screen.getByText('submitted.pdf')).toBeOnTheScreen();
            });

            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();
            unmountAfterSubmit();

            // Then the submitted blob URI is still revoked on unmount
            expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:submitted-validated');
        } finally {
            if (originalDescriptor) {
                Object.defineProperty(URL, 'revokeObjectURL', originalDescriptor);
            } else {
                Reflect.deleteProperty(URL, 'revokeObjectURL');
            }
        }
    });

    it('blocks submission while PDF validation is pending and submits once validation settles', async () => {
        // Given the Create bill page filled out with valid required fields and a pending PDF validation
        let resolveValidation!: (result: Awaited<ReturnType<typeof validateAttachmentFile>>) => void;
        const pendingValidation = new Promise<Awaited<ReturnType<typeof validateAttachmentFile>>>((resolve) => {
            resolveValidation = resolve;
        });

        const pendingPDF: FileObject = {
            name: 'pending-invoice.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/pending-invoice.pdf',
        };
        jest.mocked(validateAttachmentFile).mockImplementationOnce(() => pendingValidation);

        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        // When the user picks a PDF and tries to submit before validation finishes
        mockPickedFiles = [pendingPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitForBatchedUpdatesWithAct();

        const submitButton = screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'});
        expect(submitButton).toBeDisabled();
        fireEvent.press(submitButton);
        await waitForBatchedUpdatesWithAct();

        // Then createBill does not run and the modal stays open
        expect(BillPay.createBill).not.toHaveBeenCalled();
        expect(dismissModalWithReportSpy).not.toHaveBeenCalled();

        // When validation resolves with the valid PDF and the user submits
        resolveValidation({isValid: true, file: pendingPDF});
        await waitFor(() => {
            expect(screen.getByText('pending-invoice.pdf')).toBeOnTheScreen();
            expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeEnabled();
        });

        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then createBill runs with the validated PDF and dismisses the modal
        expect(BillPay.createBill).toHaveBeenCalledWith(expect.objectContaining({file: pendingPDF}));
        expect(dismissModalWithReportSpy).toHaveBeenCalledWith({reportID: mockCreatedReportID});
    });

    it('blocks keyboard submission from a text input while PDF validation is pending', async () => {
        // Given the Create bill page filled out with valid required fields and a pending PDF validation
        let resolveValidation!: (result: Awaited<ReturnType<typeof validateAttachmentFile>>) => void;
        const pendingValidation = new Promise<Awaited<ReturnType<typeof validateAttachmentFile>>>((resolve) => {
            resolveValidation = resolve;
        });

        const pendingPDF: FileObject = {
            name: 'pending-keyboard.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/pending-keyboard.pdf',
        };
        jest.mocked(validateAttachmentFile).mockImplementationOnce(() => pendingValidation);

        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        // When the user picks a PDF and presses Enter in a text input before validation finishes
        mockPickedFiles = [pendingPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitForBatchedUpdatesWithAct();

        fireEvent(screen.getByLabelText('Merchant'), 'submitEditing');
        await waitForBatchedUpdatesWithAct();

        // Then createBill does not run and the modal stays open
        expect(BillPay.createBill).not.toHaveBeenCalled();
        expect(dismissModalWithReportSpy).not.toHaveBeenCalled();

        // Clean up the pending promise before the test finishes
        resolveValidation({isValid: true, file: pendingPDF});
        await waitFor(() => {
            expect(screen.getByText('pending-keyboard.pdf')).toBeOnTheScreen();
        });
    });

    it('re-enables submission when pending validation is superseded by removal, a non-PDF, or a validation failure', async () => {
        // Given the Create bill page with an attached PDF and a pending replacement validation
        const initialPDF: FileObject = {
            name: 'initial.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/initial.pdf',
        };
        const replacementPDF: FileObject = {
            name: 'replacement.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 2048,
            uri: 'file:///tmp/replacement.pdf',
        };
        let resolvePendingReplacement!: (result: Awaited<ReturnType<typeof validateAttachmentFile>>) => void;
        const pendingReplacement = new Promise<Awaited<ReturnType<typeof validateAttachmentFile>>>((resolve) => {
            resolvePendingReplacement = resolve;
        });

        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        mockPickedFiles = [initialPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('initial.pdf')).toBeOnTheScreen();
        });

        // When the user starts replacing the PDF and removes the attachment before validation resolves
        jest.mocked(validateAttachmentFile).mockImplementationOnce(() => pendingReplacement);
        mockPickedFiles = [replacementPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeDisabled();

        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Remove'}));
        await waitForBatchedUpdatesWithAct();

        // Then submission is re-enabled and the stale validation does not reattach the file
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeEnabled();
        resolvePendingReplacement({isValid: true, file: replacementPDF});
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('replacement.pdf')).not.toBeOnTheScreen();

        // When a new PDF validation is pending and the user picks a non-PDF file instead
        let resolvePendingForNonPDF!: (result: Awaited<ReturnType<typeof validateAttachmentFile>>) => void;
        const pendingForNonPDF = new Promise<Awaited<ReturnType<typeof validateAttachmentFile>>>((resolve) => {
            resolvePendingForNonPDF = resolve;
        });
        jest.mocked(validateAttachmentFile).mockImplementationOnce(() => pendingForNonPDF);
        mockPickedFiles = [replacementPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeDisabled();

        mockPickedFiles = [
            {
                name: 'not-a-pdf.png',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PNG,
                size: 1024,
                uri: 'file:///tmp/not-a-pdf.png',
            },
        ];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitForBatchedUpdatesWithAct();

        // Then the file type error shows and submission is re-enabled
        expect(screen.getByText('This file type is not allowed. Please try a different file type.')).toBeOnTheScreen();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeEnabled();
        resolvePendingForNonPDF({isValid: true, file: replacementPDF});
        await waitForBatchedUpdatesWithAct();

        // When validateAttachmentFile rejects unexpectedly
        jest.mocked(validateAttachmentFile).mockRejectedValueOnce(new Error('Disk read failed'));
        mockPickedFiles = [replacementPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('An error occurred while selecting an attachment. Please try again.')).toBeOnTheScreen();
        });

        // Then the button does not stay disabled
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeEnabled();
    });

    it('blocks submission while the picker is copying a file and re-enables when the picker cancels, closes, or returns empty', async () => {
        // Given the Create bill page filled out with valid required fields and a pending native picker copy
        mockIsPickerPending = true;
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        // When the user opens the attachment picker twice and tries to submit before onPicked runs
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitForBatchedUpdatesWithAct();

        expect(mockOpenPicker).toHaveBeenCalledTimes(1);
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeDisabled();
        fireEvent(screen.getByLabelText('Merchant'), 'submitEditing');
        await waitForBatchedUpdatesWithAct();

        // Then createBill does not run while the picker copy is still pending
        expect(BillPay.createBill).not.toHaveBeenCalled();
        expect(dismissModalWithReportSpy).not.toHaveBeenCalled();

        // When the picker is canceled
        act(() => {
            latestOpenPickerOptions?.onCanceled?.();
        });
        await waitForBatchedUpdatesWithAct();

        // Then submission is re-enabled
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeEnabled();

        // When the picker opens again and closes without calling onPicked or onCanceled
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeDisabled();

        act(() => {
            latestOpenPickerOptions?.onClosed?.();
        });
        await waitForBatchedUpdatesWithAct();

        // Then submission is re-enabled
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeEnabled();

        // When the picker opens again and returns an empty file list
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeDisabled();

        act(() => {
            latestOpenPickerOptions?.onPicked([]);
        });
        await waitForBatchedUpdatesWithAct();

        // Then submission is re-enabled
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeEnabled();
    });

    it('rejects password-protected and corrupted PDFs while keeping a valid attached PDF', async () => {
        // Given the Create bill page filled out with valid required fields and an already attached PDF
        const validPDF: FileObject = {
            name: 'valid.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/valid.pdf',
        };
        const protectedPDF: FileObject = {
            name: 'locked.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/locked.pdf',
        };
        const corruptedPDF: FileObject = {
            name: 'corrupted.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/corrupted.pdf',
        };

        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        mockPickedFiles = [validPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('valid.pdf')).toBeOnTheScreen();
        });

        // When the user selects a password-protected PDF
        mockPDFValidationMode = 'pending';
        mockPickedFiles = [protectedPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(latestPDFThumbnailProps?.previewSourceURL).toBe(protectedPDF.uri);
        });

        // Then submission stays blocked while PDFThumbnail is inspecting the document
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeDisabled();

        act(() => {
            latestPDFThumbnailProps?.onPassword?.();
        });
        await waitFor(() => {
            expect(screen.getByText('Password-protected PDF is not supported')).toBeOnTheScreen();
        });

        // Then the previous valid PDF stays attached, submission re-enables, and the rejected copy is discarded
        expect(screen.getByText('valid.pdf')).toBeOnTheScreen();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeEnabled();
        expect(discardReceiptSpy).toHaveBeenCalledWith(protectedPDF.uri);

        // When the user selects a corrupted PDF
        mockPDFValidationMode = 'error';
        mockPickedFiles = [corruptedPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('An error occurred while selecting a corrupted attachment. Please try another file.')).toBeOnTheScreen();
        });

        // Then the previous valid PDF stays attached and the corrupted copy is discarded
        expect(screen.getByText('valid.pdf')).toBeOnTheScreen();
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'})).toBeEnabled();
        expect(discardReceiptSpy).toHaveBeenCalledWith(corruptedPDF.uri);
    });

    it('lets the user dismiss a PDF attachment error without removing an existing valid PDF and restores focus to the PDF button', async () => {
        // Given the Create bill page with a valid PDF attached and a password-protected PDF error shown
        const moveAccessibilityFocusSpy = jest.spyOn(Accessibility, 'moveAccessibilityFocus').mockImplementation(jest.fn());
        const hadTabNavigationSpy = jest.spyOn(HadTabNavigation, 'default').mockReturnValue(false);
        const suppressFocusRingSpy = jest.spyOn(SuppressFocusRing, 'default').mockImplementation(jest.fn());
        const validPDF: FileObject = {
            name: 'valid.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/valid.pdf',
        };
        const protectedPDF: FileObject = {
            name: 'locked.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/locked.pdf',
        };

        try {
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            mockPickedFiles = [validPDF];
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
            await waitFor(() => {
                expect(screen.getByText('valid.pdf')).toBeOnTheScreen();
            });

            mockPDFValidationMode = 'password';
            mockPickedFiles = [protectedPDF];
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
            await waitFor(() => {
                expect(screen.getByText('Password-protected PDF is not supported')).toBeOnTheScreen();
            });

            // When the user dismisses the PDF error without keyboard Tab navigation
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Dismiss'}));
            await waitForBatchedUpdatesWithAct();

            // Then the PDF error disappears, focus moves back to the PDF button with the focus ring suppressed, and the valid PDF stays attached
            expect(screen.queryByText('Password-protected PDF is not supported')).not.toBeOnTheScreen();
            expect(screen.queryByRole(CONST.ROLE.BUTTON, {name: 'Dismiss'})).not.toBeOnTheScreen();
            expect(screen.getByText('valid.pdf')).toBeOnTheScreen();
            const pdfButtonTarget = moveAccessibilityFocusSpy.mock.calls.at(0)?.at(0);
            expect(moveAccessibilityFocusSpy).toHaveBeenCalledTimes(1);
            expect(pdfButtonTarget).toBeTruthy();
            expect(suppressFocusRingSpy).toHaveBeenCalledWith(pdfButtonTarget);

            // When another PDF error appears and the user dismisses it during keyboard Tab navigation
            moveAccessibilityFocusSpy.mockClear();
            suppressFocusRingSpy.mockClear();
            hadTabNavigationSpy.mockReturnValue(true);
            mockPDFValidationMode = 'password';
            mockPickedFiles = [protectedPDF];
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
            await waitFor(() => {
                expect(screen.getByText('Password-protected PDF is not supported')).toBeOnTheScreen();
            });

            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Dismiss'}));
            await waitForBatchedUpdatesWithAct();

            // Then focus moves back to the PDF button without suppressing the keyboard focus ring
            expect(screen.queryByText('Password-protected PDF is not supported')).not.toBeOnTheScreen();
            expect(moveAccessibilityFocusSpy).toHaveBeenCalledWith(pdfButtonTarget);
            expect(suppressFocusRingSpy).not.toHaveBeenCalled();
        } finally {
            moveAccessibilityFocusSpy.mockRestore();
            hadTabNavigationSpy.mockRestore();
            suppressFocusRingSpy.mockRestore();
        }
    });

    it('deletes unused native durable copies on replace, remove, rejection, and discard, but keeps the submitted copy', async () => {
        // Given durable native PDF copies in the receipts folder
        const firstPDF: FileObject = {
            name: 'first.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/first.pdf',
        };
        const secondPDF: FileObject = {
            name: 'second.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/second.pdf',
        };
        const oversizedPDF: FileObject = {
            name: 'oversized.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1,
            uri: 'file:///app/receipts/oversized.pdf',
        };
        const discardedPDF: FileObject = {
            name: 'discarded.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/discarded.pdf',
        };
        const submittedPDF: FileObject = {
            name: 'submitted.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/submitted.pdf',
        };

        const {unmount: unmountDiscarded} = renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        // When the user attaches a PDF, replaces it, picks an oversized PDF, removes it, attaches another, and discards the form
        mockPickedFiles = [firstPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('first.pdf')).toBeOnTheScreen();
        });

        mockPickedFiles = [secondPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('second.pdf')).toBeOnTheScreen();
        });
        expect(discardReceiptSpy).toHaveBeenCalledWith(firstPDF.uri);

        mockPickedFiles = [oversizedPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('Attachment size is larger than 24 MB limit')).toBeOnTheScreen();
        });
        expect(discardReceiptSpy).toHaveBeenCalledWith(oversizedPDF.uri);

        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Remove'}));
        await waitForBatchedUpdatesWithAct();
        expect(discardReceiptSpy).toHaveBeenCalledWith(secondPDF.uri);

        mockPickedFiles = [discardedPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('discarded.pdf')).toBeOnTheScreen();
        });

        unmountDiscarded();

        // Then the unsubmitted attachment copy is deleted on unmount
        expect(discardReceiptSpy).toHaveBeenCalledWith(discardedPDF.uri);

        // When the user attaches a PDF on a fresh form, submits the bill, and the page unmounts
        discardReceiptSpy.mockClear();
        const {unmount: unmountSubmitted} = renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        mockPickedFiles = [submittedPDF];
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('submitted.pdf')).toBeOnTheScreen();
        });

        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();
        unmountSubmitted();

        // Then the submitted PDF copy stays on disk for the upload queue
        expect(BillPay.createBill).toHaveBeenCalledWith(expect.objectContaining({file: submittedPDF}));
        expect(discardReceiptSpy).not.toHaveBeenCalledWith(submittedPDF.uri);
    });

    it('deletes native durable copies when unmounting during PDF inspection or before a late picker result arrives', async () => {
        // Given durable native PDF copies for an in-flight PDF inspection and a late picker callback
        const inspectingPDF: FileObject = {
            name: 'inspecting.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/inspecting.pdf',
        };
        const latePickedPDF: FileObject = {
            name: 'late-picked.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///app/receipts/late-picked.pdf',
        };

        // When the page unmounts while PDFThumbnail is still inspecting a PDF
        mockPDFValidationMode = 'pending';
        mockPickedFiles = [inspectingPDF];
        const {unmount: unmountInspecting} = renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(latestPDFThumbnailProps?.previewSourceURL).toBe(inspectingPDF.uri);
        });
        unmountInspecting();

        // Then the pending PDF copy is discarded
        expect(discardReceiptSpy).toHaveBeenCalledWith(inspectingPDF.uri);

        // When the page unmounts while the native picker is copying and onPicked resolves afterward
        discardReceiptSpy.mockClear();
        mockIsPickerPending = true;
        const {unmount: unmountPicking} = renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
        await waitForBatchedUpdatesWithAct();
        unmountPicking();

        act(() => {
            latestOpenPickerOptions?.onPicked([latePickedPDF]);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the late picked copy is discarded immediately
        expect(discardReceiptSpy).toHaveBeenCalledWith(latePickedPDF.uri);
    });

    it('keeps the user on Spend when the bill is created from Spend > Bills', async () => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        const revealRouteSpy = jest.spyOn(Navigation, 'revealRouteBeforeDismissingModal').mockImplementation(() => {});
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);
        mockRootState = {
            key: mockRootKey,
            routes: [
                {
                    key: 'tab-nav',
                    name: NAVIGATORS.TAB_NAVIGATOR,
                    state: {
                        routes: [
                            {
                                key: 'search-nav',
                                name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
                                state: {
                                    routes: [{key: 'search-root', name: SCREENS.SEARCH.ROOT, params: {q: 'type:bill status:processing'}}],
                                },
                            },
                        ],
                    },
                },
                {key: mockRHPRouteKey, name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR},
            ],
        };

        try {
            // Given the Create bill page opened over Spend > Bills with an active filter
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            fillRequiredBillFields();

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then the bill is created and only the form closes, so the user stays on their filtered bill search
            expect(createBillSpy).toHaveBeenCalledTimes(1);
            expect(dismissModalSpy).toHaveBeenCalledTimes(1);
            expect(revealRouteSpy).not.toHaveBeenCalled();
            expect(dismissModalWithReportSpy).not.toHaveBeenCalled();
        } finally {
            mockRootState = {key: mockRootKey, routes: [{key: mockRHPRouteKey}]};
            mockIsSearchTopmostFullScreenRoute.mockReturnValue(false);
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
            revealRouteSpy.mockRestore();
        }
    });

    it('opens the Bills search when the bill is created from Spend > Expenses', async () => {
        const createBillSpy = jest.spyOn(BillPay, 'createBill').mockReturnValue('bill-report-1');
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
        const revealRouteSpy = jest.spyOn(Navigation, 'revealRouteBeforeDismissingModal').mockImplementation(() => {});
        mockIsSearchTopmostFullScreenRoute.mockReturnValue(true);
        mockRootState = {
            key: mockRootKey,
            routes: [
                {
                    key: 'tab-nav',
                    name: NAVIGATORS.TAB_NAVIGATOR,
                    state: {
                        routes: [
                            {
                                key: 'search-nav',
                                name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR,
                                state: {
                                    routes: [{key: 'search-root', name: SCREENS.SEARCH.ROOT, params: {q: buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE})}}],
                                },
                            },
                        ],
                    },
                },
                {key: mockRHPRouteKey, name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR},
            ],
        };

        try {
            // Given the Create bill page opened over Spend > Expenses
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            fillRequiredBillFields();

            // When the user submits the form
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Create bill'}));
            await waitForBatchedUpdatesWithAct();

            // Then the bill is created and Spend switches to the Bills search before dismissing the form
            expect(createBillSpy).toHaveBeenCalledTimes(1);
            expect(revealRouteSpy).toHaveBeenCalledWith(
                ROUTES.SEARCH_ROOT.getRoute({
                    query: buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.BILL}),
                    searchKey: CONST.SEARCH.SEARCH_KEYS.BILLS,
                }),
            );
            expect(dismissModalSpy).not.toHaveBeenCalled();
            expect(dismissModalWithReportSpy).not.toHaveBeenCalled();
        } finally {
            mockRootState = {key: mockRootKey, routes: [{key: mockRHPRouteKey}]};
            mockIsSearchTopmostFullScreenRoute.mockReturnValue(false);
            createBillSpy.mockRestore();
            dismissModalSpy.mockRestore();
            revealRouteSpy.mockRestore();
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

    it('does not show a required error on amount when clicking Attach PDF and closing the file picker', async () => {
        // Given a policy admin on the Create bill page with the cursor in an empty amount input
        jest.useFakeTimers();
        mockIsPickerPending = true;
        try {
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            const amountInput = screen.getByLabelText('Amount');
            const attachPDFButton = screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'});
            const preventDefault = jest.fn();
            fireEvent(amountInput, 'focus');

            // When the admin clicks Attach PDF, mousedown keeps focus on web, the picker opens, the amount input blurs, and the admin closes the picker
            fireEvent(attachPDFButton, 'mouseDown', {preventDefault});
            fireEvent.press(attachPDFButton);
            fireEvent(amountInput, 'blur');
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            act(() => {
                latestOpenPickerOptions?.onCanceled?.();
                latestOpenPickerOptions?.onClosed?.();
            });
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then mousedown prevented default focus loss and no required error shows on amount, even after editing another field
            expect(preventDefault).toHaveBeenCalledTimes(1);
            expect(screen.queryByText('This field is required')).toBeNull();

            fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@example.com');
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText('This field is required')).toBeNull();

            // When the admin focuses the empty amount input and blurs it after the picker is closed
            fireEvent(amountInput, 'focus');
            fireEvent(amountInput, 'blur');
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the required field error shows normally
            expect(screen.getByText('This field is required')).toBeOnTheScreen();
        } finally {
            jest.useRealTimers();
        }
    });

    it('does not show required errors on vendor email or merchant when clicking Attach PDF while those fields are focused', async () => {
        // Given a policy admin on the Create bill page with empty vendor email and merchant inputs
        jest.useFakeTimers();
        mockIsPickerPending = true;
        try {
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            const vendorEmailInput = screen.getByLabelText('Vendor email');
            const merchantInput = screen.getByLabelText('Merchant');
            const attachPDFButton = screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'});

            // When the admin focuses vendor email, opens Attach PDF, vendor email blurs, and the admin closes the picker
            fireEvent(vendorEmailInput, 'focus');
            fireEvent.press(attachPDFButton);
            fireEvent(vendorEmailInput, 'blur');
            act(() => {
                jest.runOnlyPendingTimers();
                latestOpenPickerOptions?.onCanceled?.();
                latestOpenPickerOptions?.onClosed?.();
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // And the admin repeats the same flow from merchant
            fireEvent(merchantInput, 'focus');
            fireEvent.press(attachPDFButton);
            fireEvent(merchantInput, 'blur');
            act(() => {
                jest.runOnlyPendingTimers();
                latestOpenPickerOptions?.onCanceled?.();
                latestOpenPickerOptions?.onClosed?.();
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then neither vendor email nor merchant shows a required error
            expect(screen.queryByText('This field is required')).toBeNull();

            // When vendor email blurs after the picker has closed
            fireEvent(vendorEmailInput, 'focus');
            fireEvent(vendorEmailInput, 'blur');
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then vendor email validates normally
            expect(screen.getByText('This field is required')).toBeOnTheScreen();
        } finally {
            jest.useRealTimers();
        }
    });

    it('prevents blur validation when removing an attached PDF or dismissing a PDF error while Amount is empty', async () => {
        // Given a policy admin on the Create bill page with an empty focused amount input and a valid PDF attached
        jest.useFakeTimers();
        const moveAccessibilityFocusSpy = jest.spyOn(Accessibility, 'moveAccessibilityFocus');
        const validPDF: FileObject = {
            name: 'valid.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/valid.pdf',
        };
        const invalidFile: FileObject = {
            name: 'receipt.png',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PNG,
            size: 1024,
            uri: 'file:///tmp/receipt.png',
        };

        try {
            renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            const amountInput = screen.getByLabelText('Amount');
            fireEvent(amountInput, 'focus');

            mockPickedFiles = [validPDF];
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
            await waitFor(() => {
                expect(screen.getByText('valid.pdf')).toBeOnTheScreen();
            });

            // When the admin clicks the remove button on the PDF chip
            const removeButton = screen.getByRole(CONST.ROLE.BUTTON, {name: 'Remove'});
            const removePreventDefault = jest.fn();
            fireEvent(removeButton, 'mouseDown', {preventDefault: removePreventDefault});
            fireEvent.press(removeButton);
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then mousedown prevented focus loss and no required error appears
            expect(removePreventDefault).toHaveBeenCalledTimes(1);
            expect(screen.queryByText('valid.pdf')).toBeNull();
            expect(screen.queryByText('This field is required')).toBeNull();

            // When the admin picks a rejected file and clicks Dismiss, which moves focus off the empty amount input
            mockPickedFiles = [invalidFile];
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Attach PDF'}));
            await waitFor(() => {
                expect(screen.getByText('This file type is not allowed. Please try a different file type.')).toBeOnTheScreen();
            });

            moveAccessibilityFocusSpy.mockImplementationOnce(() => {
                fireEvent(amountInput, 'blur');
            });
            const dismissButton = screen.getByRole(CONST.ROLE.BUTTON, {name: 'Dismiss'});
            const dismissPreventDefault = jest.fn();
            fireEvent(dismissButton, 'mouseDown', {preventDefault: dismissPreventDefault});
            fireEvent.press(dismissButton);
            act(() => {
                jest.runOnlyPendingTimers();
            });
            await waitForBatchedUpdatesWithAct();

            // Then mousedown prevented focus loss, the PDF error disappears, and moving focus to Attach PDF does not show a required error on amount
            expect(dismissPreventDefault).toHaveBeenCalledTimes(1);
            expect(screen.queryByText('This file type is not allowed. Please try a different file type.')).toBeNull();
            expect(screen.queryByText('This field is required')).toBeNull();
        } finally {
            moveAccessibilityFocusSpy.mockRestore();
            jest.useRealTimers();
        }
    });
});
