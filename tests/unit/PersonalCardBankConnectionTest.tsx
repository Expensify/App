import {act, cleanup, render} from '@testing-library/react-native';

import useShouldConfirmMultiplePersonalCards from '@hooks/useShouldConfirmMultiplePersonalCards';

import type * as BankConnectionModule from '@pages/settings/Wallet/PersonalCards/steps/BankConnection/index';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AddNewPersonalCard} from '@src/types/onyx/PersonalCard';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Popups opened in the current test only
const mockPopups: Array<{close: jest.Mock}> = [];
const mockOpenBankConnection = jest.fn((url: string) => {
    const popup = {url, close: jest.fn()};
    mockPopups.push(popup);
    return popup;
});

jest.mock('@pages/settings/Wallet/PersonalCards/steps/BankConnection/openBankConnection', () => ({
    __esModule: true,
    default: mockOpenBankConnection,
}));
jest.mock('@hooks/useShouldConfirmMultiplePersonalCards', () => jest.fn(() => false));
// URLs the bank login web view was rendered with in the current test
const mockWebViewURLs: string[] = [];
jest.mock('react-native-webview', () => ({
    WebView: ({source}: {source?: {uri?: string}}) => {
        mockWebViewURLs.push(source?.uri ?? '');
        return null;
    },
}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

// Jest resolves the folder to index.native.tsx, and the popup logic is web-only
const BankConnection = jest.requireActual<typeof BankConnectionModule>('@pages/settings/Wallet/PersonalCards/steps/BankConnection/index.web.tsx').default;
const NativeBankConnection = jest.requireActual<typeof BankConnectionModule>('@pages/settings/Wallet/PersonalCards/steps/BankConnection/index.native.tsx').default;

const mockUseShouldConfirmMultiplePersonalCards = jest.mocked(useShouldConfirmMultiplePersonalCards);
const DIRECT_BANK_FLOW = createMock<AddNewPersonalCard>({
    currentStep: CONST.PERSONAL_CARDS.STEP.BANK_CONNECTION,
    data: {selectedBank: CONST.PERSONAL_CARDS.BANKS.MOCK_BANK, selectedCountry: CONST.COUNTRY.US},
});

async function renderBankConnection(flow: Partial<AddNewPersonalCard>, Component = BankConnection) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.ADD_NEW_PERSONAL_CARD, flow);
    });
    render(<Component />);
    await waitForBatchedUpdatesWithAct();
}

function getWebViewURL() {
    const url = mockWebViewURLs.at(-1);
    return url ? new URL(url) : undefined;
}

function getOpenedURL() {
    const url = mockOpenBankConnection.mock.calls.at(0)?.at(0);
    return url ? new URL(url) : undefined;
}

describe('BankConnection (personal cards, web)', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
        mockPopups.length = 0;
    });

    it('asks the backend to hold several cards when the user should confirm them', async () => {
        // Given a workspace admin who should confirm a connection with several cards
        mockUseShouldConfirmMultiplePersonalCards.mockReturnValue(true);

        // When the bank connection opens
        await renderBankConnection(DIRECT_BANK_FLOW);

        // Then the bank login URL carries the flag the backend reads before creating cards
        expect(getOpenedURL()?.searchParams.get('shouldConfirmMultipleCards')).toBe('true');
    });

    it('lets the backend import right away for users who are not asked', async () => {
        // Given a user who isn't asked to confirm multiple cards
        mockUseShouldConfirmMultiplePersonalCards.mockReturnValue(false);

        // When the bank connection opens
        await renderBankConnection(DIRECT_BANK_FLOW);

        // Then the URL has no flag, so the backend imports as before
        expect(getOpenedURL()?.searchParams.has('shouldConfirmMultipleCards')).toBe(false);
    });

    it('shows the warning when the backend holds the connection', async () => {
        // Given an admin logging in to their bank
        mockUseShouldConfirmMultiplePersonalCards.mockReturnValue(true);
        await renderBankConnection(DIRECT_BANK_FLOW);

        // When the backend holds the connection because it would add several cards
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ADD_NEW_PERSONAL_CARD, {pendingImport: {cardCount: 2, holdID: 'hold1'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the bank window closes and the flow moves to the warning
        expect(mockPopups.at(0)?.close).toHaveBeenCalled();
        const flow = await Onyx.get(ONYXKEYS.ADD_NEW_PERSONAL_CARD);
        expect(flow?.currentStep).toBe(CONST.PERSONAL_CARDS.STEP.MULTIPLE_CARDS_WARNING);
    });

    it('waits for the held cards without opening the bank again', async () => {
        // Given the admin added the held cards as personal cards
        mockUseShouldConfirmMultiplePersonalCards.mockReturnValue(true);

        // When the bank connection step mounts to wait for them
        await renderBankConnection({...DIRECT_BANK_FLOW, data: {...DIRECT_BANK_FLOW.data, isImportingPendingCards: true}});

        // Then the bank login isn't opened a second time
        expect(mockOpenBankConnection).not.toHaveBeenCalled();
    });
});

describe('BankConnection (personal cards, native)', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
        mockWebViewURLs.length = 0;
    });

    it('asks the backend to hold several cards when the user should confirm them', async () => {
        // Given a workspace admin who should confirm a connection with several cards
        mockUseShouldConfirmMultiplePersonalCards.mockReturnValue(true);

        // When the bank login opens in the web view
        await renderBankConnection(DIRECT_BANK_FLOW, NativeBankConnection);

        // Then the bank login URL carries the flag the backend reads before creating cards
        expect(getWebViewURL()?.searchParams.get('shouldConfirmMultipleCards')).toBe('true');
    });

    it('shows the warning when the backend holds the connection', async () => {
        // Given an admin logging in to their bank in the web view
        mockUseShouldConfirmMultiplePersonalCards.mockReturnValue(true);
        await renderBankConnection(DIRECT_BANK_FLOW, NativeBankConnection);

        // When the backend holds the connection because it would add several cards
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ADD_NEW_PERSONAL_CARD, {pendingImport: {cardCount: 2, holdID: 'hold1'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the flow moves to the warning
        const flow = await Onyx.get(ONYXKEYS.ADD_NEW_PERSONAL_CARD);
        expect(flow?.currentStep).toBe(CONST.PERSONAL_CARDS.STEP.MULTIPLE_CARDS_WARNING);
    });

    it('waits for the held cards without loading the bank login again', async () => {
        // Given the admin added the held cards as personal cards
        mockUseShouldConfirmMultiplePersonalCards.mockReturnValue(true);

        // When the bank connection step mounts to wait for them
        await renderBankConnection({...DIRECT_BANK_FLOW, data: {...DIRECT_BANK_FLOW.data, isImportingPendingCards: true}}, NativeBankConnection);

        // Then the web view with the bank login isn't shown again
        expect(mockWebViewURLs).toHaveLength(0);
    });
});
