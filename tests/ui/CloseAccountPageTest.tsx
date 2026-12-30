import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import {calculateBillNewDot} from '@libs/actions/Policy/Policy';
import {requestValidateCodeAction} from '@libs/actions/User';
import type * as UserActions from '@libs/actions/User';
import {WRITE_COMMANDS} from '@libs/API/types';
import Navigation from '@libs/Navigation/Navigation';

import CloseAccountPage from '@pages/settings/Security/CloseAccount/CloseAccountPage';
import CloseAccountValidateCodePage from '@pages/settings/Security/CloseAccount/CloseAccountValidateCodePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type * as NativeNavigation from '@react-navigation/native';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
    useFocusEffect: jest.fn(),
    useNavigation: jest.fn(() => ({
        navigate: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
        isFocused: jest.fn(() => true),
    })),
    useRoute: jest.fn(() => ({key: '', name: '', params: {}})),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
}));

jest.mock('@libs/actions/Policy/Policy', () => ({
    calculateBillNewDot: jest.fn(),
}));

const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () => jest.fn(() => ({showConfirmModal: mockShowConfirmModal})));

jest.mock('@libs/actions/Modal', () => ({
    close: (callback?: () => void) => callback?.(),
}));

jest.mock('@hooks/useScreenBoundDynamicRoute', () => {
    const buildDynamicRoute = (suffix: string) => suffix;
    return () => buildDynamicRoute;
});

jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));
jest.mock('@components/ValidateCodeActionModal/ValidateCodeActionContent', () => jest.fn(() => null));
jest.mock('@libs/actions/User', () => ({
    ...jest.requireActual<typeof UserActions>('@libs/actions/User'),
    requestValidateCodeAction: jest.fn(),
}));
jest.mock('@hooks/useSafeAreaInsets', () => ({
    __esModule: true,
    default: () => ({top: 0, right: 0, bottom: 0, left: 0}),
}));

const TEST_LOGIN = 'test@user.com';

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <CloseAccountPage />
        </ComposeProviders>,
    );
}

function getCloseAccountButton() {
    return screen.getByRole(CONST.ROLE.BUTTON, {name: TestHelper.translateLocal('closeAccountPage.closeAccount')});
}

async function submitCloseAccountForm() {
    fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('closeAccountPage.enterMessageHere')), 'Leaving');
    fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('closeAccountPage.enterDefaultContact')), TEST_LOGIN);
    fireEvent.press(getCloseAccountButton());
    await waitForBatchedUpdatesWithAct();
}

describe('CloseAccountPage', () => {
    const mockFetch = TestHelper.setupGlobalFetchMock();

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(calculateBillNewDot).mockReset();
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        mockFetch.succeed();

        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        await TestHelper.signInWithTestUser(1, TEST_LOGIN);

        const policy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION, {type: CONST.SUBSCRIPTION.TYPE.PAY_PER_USE});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {...policy, ownerAccountID: 1, ruleBotAccountID: undefined});
        });
    });

    it('asks a validated account for a magic code before closing', async () => {
        // Given a validated account with no paid workspace that requires a final bill
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true});
        });
        await Onyx.set(ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION, null);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user submits the form and confirms the warning
        await submitCloseAccountForm();

        // Then the magic code page opens and the account is not closed yet
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE);
        expect(TestHelper.getFetchMockCalls(WRITE_COMMANDS.CLOSE_ACCOUNT)).toHaveLength(0);
    });

    it('closes an unvalidated account without a magic code', async () => {
        // Given an unvalidated account, which has no confirmed login to send a magic code to
        await Onyx.set(ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION, null);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user submits the form and confirms the warning
        await submitCloseAccountForm();

        // Then the account closes right away with an empty code instead of opening the magic code page
        expect(Navigation.navigate).not.toHaveBeenCalled();
        const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.CLOSE_ACCOUNT).at(-1)?.[1]?.body;
        expect(body instanceof FormData ? Object.fromEntries(body) : {}).toEqual(expect.objectContaining({message: 'Leaving', validateCode: ''}));
    });

    it('calculates the final bill before going to the validate code page when the last paid workspace may owe one', async () => {
        // Given an owner of one paid workspace on a pay-per-use subscription
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When they submit the close account form
        await submitCloseAccountForm();

        // Then the final bill is calculated first, and the flow waits for it instead of going to the validate code page
        await waitFor(() => expect(calculateBillNewDot).toHaveBeenCalledTimes(1));
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('goes to the validate code page when there is no final bill to pay', async () => {
        // Given the final bill is being calculated after submitting the close account form
        jest.mocked(calculateBillNewDot).mockImplementation(() => {
            Onyx.merge(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE, true);
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();
        await submitCloseAccountForm();
        await waitFor(() => expect(calculateBillNewDot).toHaveBeenCalledTimes(1));

        // When it comes back with nothing to bill
        await act(async () => {
            await Onyx.set(ONYXKEYS.SHOULD_BILL_WHEN_DOWNGRADING, false);
            await Onyx.merge(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE, false);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the flow continues to the validate code page, as it does when no bill is needed
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE);
    });

    it('calculates the final bill before closing an unvalidated account', async () => {
        // Given an unvalidated owner of one paid workspace on a pay-per-use subscription, whose workspace can't be deleted until its final bill is paid
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When they submit the close account form
        await submitCloseAccountForm();

        // Then the final bill is calculated first, and the account isn't closed until it comes back
        await waitFor(() => expect(calculateBillNewDot).toHaveBeenCalledTimes(1));
        expect(TestHelper.getFetchMockCalls(WRITE_COMMANDS.CLOSE_ACCOUNT)).toHaveLength(0);
    });

    it('closes an unvalidated account without a code when there is no final bill to pay', async () => {
        // Given the final bill is being calculated after an unvalidated account submits the close account form
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
        });
        jest.mocked(calculateBillNewDot).mockImplementation(() => {
            Onyx.merge(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE, true);
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();
        await submitCloseAccountForm();
        await waitFor(() => expect(calculateBillNewDot).toHaveBeenCalledTimes(1));

        // When it comes back with nothing to bill
        await act(async () => {
            await Onyx.set(ONYXKEYS.SHOULD_BILL_WHEN_DOWNGRADING, false);
            await Onyx.merge(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE, false);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the account closes with the saved reason and an empty code, since there is no confirmed login to send a code to
        expect(Navigation.navigate).not.toHaveBeenCalled();
        const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.CLOSE_ACCOUNT).at(-1)?.[1]?.body;
        expect(body instanceof FormData ? Object.fromEntries(body) : {}).toEqual(expect.objectContaining({message: 'Leaving', validateCode: ''}));
    });

    it('requests the close-account code at the primary contact', async () => {
        // Given a valid close-account draft and a primary contact that differs from the session login
        const primaryLogin = 'work@example.com';
        await Onyx.set(ONYXKEYS.ACCOUNT, {primaryLogin});
        await Onyx.set(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM_DRAFT, {reasonForLeaving: 'Leaving'});
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <CloseAccountValidateCodePage />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the confirmation screen requests a code
        act(() => jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0].sendValidateCode());

        // Then the code goes to the primary contact with the close account reason
        expect(requestValidateCodeAction).toHaveBeenCalledWith({email: primaryLogin, reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.CAN_CLOSE_ACCOUNT});
    });

    it('does not keep the close account button loading when the bill flag was left on before the page opened', async () => {
        // Given the persisted bill loading flag was left on after a reload during bill calculation
        await act(async () => {
            await Onyx.merge(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE, true);
        });

        // When the close account page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the button can still be pressed, since this page never asked for that bill
        expect(getCloseAccountButton()).not.toBeDisabled();
    });
});
