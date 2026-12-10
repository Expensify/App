import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {startNewPersonalCardImport} from '@libs/actions/ImportSpreadsheet';
import Navigation from '@libs/Navigation/Navigation';

import ImportTransactionsPage from '@pages/settings/Wallet/ImportTransactionsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

let mockBeforeRemove: (() => void) | undefined;
const PERSONAL_CARD_ID = 1;
const BANK_CARD_ID = 2;
const COMPANY_CARD_ID = 3;
const RENAMED_CARD_ID = 4;
const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    isFocused: () => true,
    addListener: (event: string, callback: () => void) => {
        if (event === 'beforeRemove') {
            mockBeforeRemove = callback;
        }
        return jest.fn();
    },
};

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useNavigation: () => mockNavigation,
    useIsFocused: () => true,
    useFocusEffect: jest.fn(),
    usePreventRemove: jest.fn(),
    useRoute: () => ({key: 'test-import', name: 'Settings_Wallet_ImportTransactions'}),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    getTopmostReportId: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    removeScreenFromNavigationState: jest.fn(),
    dismissModal: jest.fn(),
}));

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <ImportTransactionsPage />
        </ComposeProviders>,
    );
}

describe('ImportTransactionsPage default names', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        mockBeforeRemove = undefined;
    });

    it('persists the default name for the editor and upload step', async () => {
        // Given a Wallet with no existing cards or layouts
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user continues without editing the name
        expect(screen.getByText('Personal Card Upload 1')).toBeOnTheScreen();
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // Then navigation forward preserves the same draft name
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET_IMPORT_TRANSACTIONS_SPREADSHEET.getRoute());
        expect((await Onyx.get(ONYXKEYS.IMPORTED_SPREADSHEET))?.importTransactionSettings?.cardDisplayName).toBe('Personal Card Upload 1');
    });

    it('checks personal card titles and custom names but not company cards', async () => {
        // Given Wallet names occupying 1, 2 and 4, and a company card occupying 3
        await Onyx.merge(ONYXKEYS.CARD_LIST, {
            [PERSONAL_CARD_ID]: {cardID: PERSONAL_CARD_ID, fundID: '0', bank: CONST.PERSONAL_CARDS.BANK_NAME.CSV, cardName: 'Personal Card Upload 1'},
            [BANK_CARD_ID]: {cardID: BANK_CARD_ID, fundID: '0', bank: CONST.PERSONAL_CARDS.BANK_NAME.CHASE, nameValuePairs: {cardTitle: 'Personal Card Upload 4'}},
            [COMPANY_CARD_ID]: {cardID: COMPANY_CARD_ID, fundID: '123', bank: CONST.PERSONAL_CARDS.BANK_NAME.CHASE, cardName: 'Personal Card Upload 3'},
            [RENAMED_CARD_ID]: {cardID: RENAMED_CARD_ID, fundID: '0', bank: CONST.PERSONAL_CARDS.BANK_NAME.CSV, cardName: 'My card'},
        });
        await Onyx.set(ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES, {[RENAMED_CARD_ID]: 'Personal Card Upload 2'});
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the next name is selected
        const settings = (await Onyx.get(ONYXKEYS.IMPORTED_SPREADSHEET))?.importTransactionSettings;

        // Then company cards do not reserve Wallet numbers
        expect(settings?.cardDisplayName).toBe('Personal Card Upload 3');
    });

    it('frees the number of a renamed card even though its import-time name and saved layout keep it', async () => {
        // Given a card imported as "Personal Card Upload 1" and then renamed, which only updates its title and custom name
        await Onyx.merge(ONYXKEYS.CARD_LIST, {
            [PERSONAL_CARD_ID]: {
                cardID: PERSONAL_CARD_ID,
                fundID: '0',
                bank: CONST.PERSONAL_CARDS.BANK_NAME.CSV,
                cardName: 'Personal Card Upload 1',
                nameValuePairs: {cardTitle: 'My Visa'},
            },
        });
        await Onyx.set(ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES, {[PERSONAL_CARD_ID]: 'My Visa'});
        await Onyx.merge(ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST, {[PERSONAL_CARD_ID]: {name: 'Personal Card Upload 1'}});

        // When a new import is opened
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then only the name the Wallet shows is counted, so number 1 is free again
        expect(screen.getByText('Personal Card Upload 1')).toBeOnTheScreen();
    });

    it('reserves names from saved layouts even without a current card', async () => {
        // Given a saved layout whose card is no longer in the Wallet
        await Onyx.merge(ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST, {oldCard: {name: 'Personal Card Upload 1'}});

        // When a new import is opened
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then its default does not collide with the saved layout
        expect(screen.getByText('Personal Card Upload 2')).toBeOnTheScreen();
    });

    it.each(['My custom card', ''])('preserves the edited name %p and validates an empty name', async (name) => {
        // Given a generated name which the user then edits in a child screen
        renderPage();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {importTransactionSettings: {cardDisplayName: name}});
        });

        // When returning and continuing
        fireEvent.press(screen.getByText('Next'));
        await waitForBatchedUpdatesWithAct();

        // Then the edit remains authoritative, including a deliberately empty name
        expect((await Onyx.get(ONYXKEYS.IMPORTED_SPREADSHEET))?.importTransactionSettings?.cardDisplayName).toBe(name);
        if (name) {
            expect(Navigation.navigate).toHaveBeenCalled();
        } else {
            expect(Navigation.navigate).not.toHaveBeenCalled();
        }
    });

    it('clears the draft on whole-flow removal and generates a fresh name on re-entry', async () => {
        // Given an edited draft in an open import flow
        const page = renderPage();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {importTransactionSettings: {cardDisplayName: 'Abandoned draft'}});
        });

        // When the root screen is removed, rather than merely blurred by a child screen
        await act(async () => {
            mockBeforeRemove?.();
        });
        page.unmount();
        await waitForBatchedUpdatesWithAct();

        // Then the next import does not inherit the abandoned name
        expect((await Onyx.get(ONYXKEYS.IMPORTED_SPREADSHEET))?.importTransactionSettings).toBeUndefined();
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Personal Card Upload 1')).toBeOnTheScreen();
    });

    it('starts fresh when cancellation happened on a restored upload route without the root screen', async () => {
        // Given an abandoned draft restored directly into a child route after a browser refresh
        await Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {importTransactionSettings: {cardDisplayName: 'Restored draft'}});

        // When the user starts a new import from the Wallet
        await startNewPersonalCardImport();
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then initialization sees a clean draft instead of treating the previous name as a new edit
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET_IMPORT_TRANSACTIONS);
        expect(screen.getByText('Personal Card Upload 1')).toBeOnTheScreen();
    });
});
