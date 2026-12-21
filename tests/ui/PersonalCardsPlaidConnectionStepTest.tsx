import {act, cleanup, render, screen} from '@testing-library/react-native';

import PlaidLink from '@components/PlaidLink';

import useShouldConfirmMultiplePersonalCards from '@hooks/useShouldConfirmMultiplePersonalCards';

import {setAddNewPersonalCardStepAndData} from '@libs/actions/PersonalCards';
import * as API from '@libs/API';
import {READ_COMMANDS} from '@libs/API/types';

import PlaidConnectionStep from '@pages/settings/Wallet/PersonalCards/steps/PlaidConnectionStep';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {PlaidLinkOnSuccessMetadata} from 'react-plaid-link/src/types';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/API', () => ({
    read: jest.fn(),
    write: jest.fn(),
}));
jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {
        isHybridApp: jest.fn(),
    },
}));
jest.mock('@components/BlockingViews/FullPageOfflineBlockingView', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/PlaidLink', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@hooks/useShouldConfirmMultiplePersonalCards', () => jest.fn(() => false));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));
jest.mock('@libs/getPlaidOAuthReceivedRedirectURI', () => jest.fn(() => undefined));
jest.mock('@libs/KeyboardShortcut', () => ({
    __esModule: true,
    default: {subscribe: jest.fn(() => jest.fn())},
}));
jest.mock('@navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));
jest.mock('@userActions/App', () => ({handleRestrictedEvent: jest.fn()}));
jest.mock('@userActions/BankAccounts', () => ({setPlaidEvent: jest.fn()}));
jest.mock('@libs/actions/PersonalCards', () => ({setAddNewPersonalCardStepAndData: jest.fn()}));

const readSpy = jest.mocked(API.read);
const mockUseShouldConfirmMultiplePersonalCards = jest.mocked(useShouldConfirmMultiplePersonalCards);

/** Renders the step with a Plaid link token and finishes Plaid Link with the given number of selected accounts */
async function connectPlaidAccounts(accountCount: number) {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.ADD_NEW_PERSONAL_CARD, {data: {selectedCountry: CONST.COUNTRY.US}});
    });
    render(<PlaidConnectionStep />);
    await waitForBatchedUpdatesWithAct();
    await act(async () => {
        await Onyx.set(ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN, 'link-token');
    });
    await waitForBatchedUpdatesWithAct();

    const plaidLinkProps = jest.mocked(PlaidLink).mock.calls.at(-1)?.at(0);
    const metadata = createMock<PlaidLinkOnSuccessMetadata>({
        institution: {name: 'Bank'},
        accounts: Array.from({length: accountCount}, (_, index) => ({id: `account${index}`, name: `Card ${index}`, mask: `000${index}`})),
    });
    act(() => {
        plaidLinkProps?.onSuccess?.({publicToken: 'public-token', metadata});
    });
}
const TOO_MANY_ATTEMPTS_KEY = 'bankAccount.error.tooManyAttempts';
const STALE_ERROR_TIMESTAMP = '1700000000000';
const STALE_THROTTLE_ERROR = {[STALE_ERROR_TIMESTAMP]: 'Sorry, you have attempted this action too many times in a short period. Please try again later, thanks!'};

describe('PlaidConnectionStep (personal cards)', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        // The real API layer applies optimisticData before the request is sent, so the mock has to do the same for the
        // component to observe the optimistic state. The server response is never simulated here.
        readSpy.mockImplementation((_command, _parameters, onyxData) => {
            Onyx.update(onyxData?.optimisticData ?? []);
        });
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('re-checks with the server instead of trusting a throttle error saved by an earlier attempt', async () => {
        // Given the browser still holds the throttle state persisted by a throttled attempt on a previous day
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.ADD_NEW_PERSONAL_CARD]: {data: {selectedCountry: CONST.COUNTRY.US}},
                [ONYXKEYS.IS_PLAID_DISABLED]: true,
                [ONYXKEYS.PLAID_DATA]: {...CONST.PLAID.DEFAULT_DATA, errors: STALE_THROTTLE_ERROR},
            });
        });

        // When the user enters the personal card Plaid step again
        render(<PlaidConnectionStep />);
        await waitForBatchedUpdatesWithAct();

        // Then the step asks the server for a fresh personal card link token
        expect(readSpy).toHaveBeenCalledTimes(1);
        expect(readSpy).toHaveBeenCalledWith(READ_COMMANDS.OPEN_PLAID_CARDS_BANK_LOGIN, expect.objectContaining({country: CONST.COUNTRY.US, isPersonal: true}), expect.anything());

        // And the saved throttle message is not shown while the server has not answered
        expect(screen.queryByText(TOO_MANY_ATTEMPTS_KEY)).toBeNull();
    });

    it('asks an admin about company cards before importing several Plaid accounts', async () => {
        // Given an admin who should confirm a connection with several cards
        mockUseShouldConfirmMultiplePersonalCards.mockReturnValue(true);

        // When they select two accounts in Plaid
        await connectPlaidAccounts(2);

        // Then the warning shows before the bank connection step sends the accounts to the backend
        expect(setAddNewPersonalCardStepAndData).toHaveBeenCalledWith(expect.objectContaining({step: CONST.PERSONAL_CARDS.STEP.MULTIPLE_CARDS_WARNING}));
    });

    it('imports a single Plaid account right away', async () => {
        // Given an admin who should confirm a connection with several cards
        mockUseShouldConfirmMultiplePersonalCards.mockReturnValue(true);

        // When they select one account in Plaid
        await connectPlaidAccounts(1);

        // Then there's nothing to warn about, so the import starts
        expect(setAddNewPersonalCardStepAndData).toHaveBeenCalledWith(expect.objectContaining({step: CONST.PERSONAL_CARDS.STEP.BANK_CONNECTION}));
    });

    it('imports several Plaid accounts right away for users who are not asked', async () => {
        // Given a user who isn't asked, such as a member or an admin who already confirmed the personal card warning
        mockUseShouldConfirmMultiplePersonalCards.mockReturnValue(false);

        // When they select two accounts in Plaid
        await connectPlaidAccounts(2);

        // Then the import starts without the warning
        expect(setAddNewPersonalCardStepAndData).toHaveBeenCalledWith(expect.objectContaining({step: CONST.PERSONAL_CARDS.STEP.BANK_CONNECTION}));
    });
});
