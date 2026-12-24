import {act, cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import HeaderPageLayout from '@components/HeaderPageLayout';

import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import MultipleCardsWarningStep from '@pages/settings/Wallet/PersonalCards/steps/MultipleCardsWarningStep';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AddNewPersonalCard} from '@src/types/onyx/PersonalCard';

import type {PlaidAccount} from 'react-plaid-link';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockOpenCompanyCardFlow = jest.fn();

jest.mock('@libs/API', () => ({
    read: jest.fn(),
    write: jest.fn(),
}));
jest.mock('@hooks/useOpenCompanyCardFlow', () => jest.fn(() => ({openCompanyCardFlow: mockOpenCompanyCardFlow, hasSinglePolicy: true})));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string, params?: {count?: number}) => (params?.count === undefined ? key : `${key}:${params.count}`),
    })),
);
jest.mock('@components/HeaderPageLayout', () =>
    jest.fn(({children, footer}: {children: React.ReactNode; footer: React.ReactNode}) => (
        <>
            {children}
            {footer}
        </>
    )),
);

const writeSpy = jest.mocked(API.write);
const ADD_AS_PERSONAL = 'personalCard.addAsPersonalCards';
const GO_TO_COMPANY_CARDS = 'personalCard.goToCompanyCards';

function getPlaidAccounts(count: number): PlaidAccount[] {
    return Array.from({length: count}, (_, index) => createMock<PlaidAccount>({id: `account${index}`, name: `Card ${index}`, mask: `000${index}`}));
}

async function renderStep(flow: Partial<AddNewPersonalCard>) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.ADD_NEW_PERSONAL_CARD, flow);
    });
    render(<MultipleCardsWarningStep />);
    await waitForBatchedUpdatesWithAct();
}

function pressBackButton() {
    const props = jest.mocked(HeaderPageLayout).mock.calls.at(-1)?.at(0);
    act(() => props?.onBackButtonPress?.());
}

async function getFlow() {
    let flow: AddNewPersonalCard | undefined;
    await act(async () => {
        flow = (await Onyx.get(ONYXKEYS.ADD_NEW_PERSONAL_CARD)) ?? undefined;
    });
    return flow;
}

describe('MultipleCardsWarningStep', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        // The real API layer applies optimisticData before the request is sent, so the mock does the same.
        writeSpy.mockImplementation(async (_command, _parameters, onyxData) => {
            await Onyx.update(onyxData?.optimisticData ?? []);
        });
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    describe('direct bank connection held by the backend', () => {
        const heldFlow = createMock<AddNewPersonalCard>({
            currentStep: CONST.PERSONAL_CARDS.STEP.MULTIPLE_CARDS_WARNING,
            data: {selectedBank: CONST.PERSONAL_CARDS.BANKS.CHASE, selectedCountry: CONST.COUNTRY.US},
            pendingImport: {cardCount: 3, holdID: 'hold1'},
        });

        it('shows how many cards the connection would add', async () => {
            // Given the backend held a connection with three new cards
            await renderStep(heldFlow);

            // Then the count comes from the held connection
            expect(screen.getByText('personalCard.multipleCardsCount:3')).toBeTruthy();
        });

        it('imports the held cards and waits for them on the bank connection step', async () => {
            // Given the backend held a connection with three new cards
            await renderStep(heldFlow);

            // When the admin adds them as personal cards
            fireEvent.press(screen.getByText(ADD_AS_PERSONAL));
            await waitForBatchedUpdatesWithAct();

            // Then the backend creates the held cards, and the flow waits for them instead of showing the warning again
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.IMPORT_PENDING_PERSONAL_CARDS, {holdID: 'hold1'}, expect.anything());
            const flow = await getFlow();
            expect(flow?.currentStep).toBe(CONST.PERSONAL_CARDS.STEP.BANK_CONNECTION);
            expect(flow?.data?.isImportingPendingCards).toBe(true);
            expect(flow?.pendingImport).toBeFalsy();
        });

        it('stops waiting with an error when the held cards cannot be imported', async () => {
            // Given the backend held a connection, and the import request is going to fail
            writeSpy.mockImplementation(async (_command, _parameters, onyxData) => {
                await Onyx.update(onyxData?.optimisticData ?? []);
                await Onyx.update(onyxData?.failureData ?? []);
            });
            await renderStep(heldFlow);

            // When the admin adds them as personal cards
            fireEvent.press(screen.getByText(ADD_AS_PERSONAL));
            await waitForBatchedUpdatesWithAct();

            // Then the bank connection step stops waiting for cards and shows an error instead
            const flow = await getFlow();
            expect(flow?.data?.isImportingPendingCards).toBe(false);
            expect(Object.values(flow?.errors ?? {})).toHaveLength(1);
        });

        it('drops the held cards and opens company cards', async () => {
            // Given the backend held a connection with three new cards
            await renderStep(heldFlow);

            // When the admin goes to company cards instead
            fireEvent.press(screen.getByText(GO_TO_COMPANY_CARDS));
            await waitForBatchedUpdatesWithAct();

            // Then no card is imported and the company card flow opens
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.DISCARD_PENDING_PERSONAL_CARDS, {holdID: 'hold1'}, expect.anything());
            expect(writeSpy).not.toHaveBeenCalledWith(WRITE_COMMANDS.IMPORT_PENDING_PERSONAL_CARDS, expect.anything(), expect.anything());
            expect(mockOpenCompanyCardFlow).toHaveBeenCalledTimes(1);
        });

        it('drops the held cards when the admin goes back', async () => {
            // Given the backend held a connection with three new cards
            await renderStep(heldFlow);

            // When the admin goes back instead of answering
            pressBackButton();
            await waitForBatchedUpdatesWithAct();

            // Then the held connection isn't left behind and the admin can pick another bank
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.DISCARD_PENDING_PERSONAL_CARDS, {holdID: 'hold1'}, expect.anything());
            expect((await getFlow())?.currentStep).toBe(CONST.PERSONAL_CARDS.STEP.SELECT_BANK);
        });
    });

    describe('Plaid connection', () => {
        const plaidFlow = createMock<AddNewPersonalCard>({
            currentStep: CONST.PERSONAL_CARDS.STEP.MULTIPLE_CARDS_WARNING,
            data: {
                selectedCountry: CONST.COUNTRY.GB,
                publicToken: 'public-token',
                plaidConnectedFeed: 'ins_1',
                plaidAccounts: getPlaidAccounts(2),
            },
        });

        it('shows how many accounts were selected in Plaid', async () => {
            // Given two accounts selected in Plaid
            await renderStep(plaidFlow);

            // Then the count comes from the Plaid accounts
            expect(screen.getByText('personalCard.multipleCardsCount:2')).toBeTruthy();
        });

        it('hands the accounts to the bank connection step, which imports them', async () => {
            // Given two accounts selected in Plaid
            await renderStep(plaidFlow);

            // When the admin adds them as personal cards
            fireEvent.press(screen.getByText(ADD_AS_PERSONAL));
            await waitForBatchedUpdatesWithAct();

            // Then the bank connection step takes over, and no held import is involved
            expect((await getFlow())?.currentStep).toBe(CONST.PERSONAL_CARDS.STEP.BANK_CONNECTION);
            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('opens company cards without sending the accounts to the backend', async () => {
            // Given two accounts selected in Plaid
            await renderStep(plaidFlow);

            // When the admin goes to company cards instead
            fireEvent.press(screen.getByText(GO_TO_COMPANY_CARDS));
            await waitForBatchedUpdatesWithAct();

            // Then nothing reaches the backend, so no card is imported
            expect(writeSpy).not.toHaveBeenCalled();
            expect(mockOpenCompanyCardFlow).toHaveBeenCalledTimes(1);
        });

        it('drops the Plaid connection when the admin goes back outside the US', async () => {
            // Given two accounts selected in Plaid from a country where Plaid is the only option
            await renderStep(plaidFlow);

            // When the admin goes back
            pressBackButton();
            await waitForBatchedUpdatesWithAct();

            // Then they return to the country list, and the Plaid token is gone so a later direct bank isn't treated as Plaid
            const flow = await getFlow();
            expect(flow?.currentStep).toBe(CONST.PERSONAL_CARDS.STEP.SELECT_COUNTRY);
            expect(flow?.data?.publicToken).toBeFalsy();
        });
    });
});
