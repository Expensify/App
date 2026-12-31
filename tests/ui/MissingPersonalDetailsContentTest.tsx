import {act, render} from '@testing-library/react-native';

import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';

import useSubPage from '@hooks/useSubPage';

import {buildSetPersonalDetailsAndShipExpensifyCardsParams} from '@libs/actions/PersonalDetails';
import Navigation from '@libs/Navigation/Navigation';

import MissingPersonalDetailsContent from '@pages/MissingPersonalDetails/MissingPersonalDetailsContent';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card} from '@src/types/onyx';

import type {PropsWithChildren} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CARD_ID = '123';
const PIN = '1357';
// Different from the default country code, so the request can only get it from the stored value.
const STORED_COUNTRY_CODE = 44;
// What was stored when the step opened, before the account's country changed.
const STALE_COUNTRY_CODE = 33;
const PARAMS_MARKER = {marker: 'built-params'};

let mockPIN = '';
const mockExecuteScenario = jest.fn();

jest.mock('@hooks/useSubPage', () => jest.fn());
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));
jest.mock('@components/InteractiveStepSubPageHeader', () => jest.fn(() => null));
jest.mock('@components/MultifactorAuthentication/Context', () => ({useMultifactorAuthentication: () => ({executeScenario: mockExecuteScenario})}));
jest.mock('@pages/MissingPersonalDetails/PINContext', () => ({
    usePINState: () => ({PIN: mockPIN, isConfirmStep: false}),
    usePINActions: () => ({setIsConfirmStep: jest.fn()}),
}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), closeRHPFlow: jest.fn()}));
jest.mock('@libs/actions/FormActions', () => ({clearDraftValues: jest.fn()}));
jest.mock('@libs/actions/PersonalDetails', () => ({buildSetPersonalDetailsAndShipExpensifyCardsParams: jest.fn(() => PARAMS_MARKER)}));

const UK_PHYSICAL_CARD: Partial<Card> = {bank: CONST.EXPENSIFY_CARD.BANK, nameValuePairs: {feedCountry: CONST.COUNTRY.GB}};
const UK_VIRTUAL_CARD: Partial<Card> = {bank: CONST.EXPENSIFY_CARD.BANK, nameValuePairs: {feedCountry: CONST.COUNTRY.GB, isVirtual: true}};

async function finishLastStep(card: Partial<Card>, countryCodeStoredAfterOpening?: number, walletEnrollmentID?: string) {
    const onComplete = jest.fn();
    await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: card});
    render(
        <MissingPersonalDetailsContent
            privatePersonalDetails={undefined}
            draftValues={undefined}
            onComplete={onComplete}
            cardID={CARD_ID}
            basePath=""
            walletEnrollmentID={walletEnrollmentID}
        />,
    );
    await waitForBatchedUpdatesWithAct();

    expect(useSubPage).toHaveBeenCalled();
    // The callback from the first render, which would still hold the old country code if it had captured it
    const subPageConfig = jest.mocked(useSubPage).mock.calls.at(0);
    if (countryCodeStoredAfterOpening !== undefined) {
        await act(async () => {
            await Onyx.set(ONYXKEYS.COUNTRY_CODE, countryCodeStoredAfterOpening);
        });
    }
    await act(async () => {
        await subPageConfig?.[0].onFinished();
    });
    return onComplete;
}

describe('MissingPersonalDetailsContent finishing the last step', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        mockPIN = '';
        await Onyx.clear();
        jest.mocked(useSubPage).mockReturnValue(
            createMock<ReturnType<typeof useSubPage>>({CurrentPage: () => null, isRedirecting: false, isEditing: false, currentPageName: 'legalName', pageIndex: 0}),
        );
    });

    it.each([
        {
            title: 'orders the UK physical card with the PIN',
            card: UK_PHYSICAL_CARD,
            pin: PIN,
            scenario: CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.SET_PIN_ORDER_CARD,
            scenarioParams: {...PARAMS_MARKER, pin: PIN, cardID: CARD_ID},
        },
        {
            title: 'reveals the UK virtual card',
            card: UK_VIRTUAL_CARD,
            pin: '',
            scenario: CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.SET_PERSONAL_DETAILS_AND_REVEAL_CARD_DETAILS,
            scenarioParams: {...PARAMS_MARKER, cardID: CARD_ID, isFromMissingDetailsFlow: true},
        },
    ])('$title with the country code stored when the user finishes', async ({card, pin, scenario, scenarioParams}) => {
        // Given a UK card and a country code stored when the step opened, which differs from the default so the request can only get it from Onyx
        mockPIN = pin;
        await Onyx.set(ONYXKEYS.COUNTRY_CODE, STALE_COUNTRY_CODE);

        // When the account's country code changes after the step opened, and then the user finishes the last step
        await finishLastStep(card, STORED_COUNTRY_CODE);

        // Then the request params are built for the country stored at that moment, not the one stored when the step opened
        expect(buildSetPersonalDetailsAndShipExpensifyCardsParams).toHaveBeenCalledWith(expect.anything(), STORED_COUNTRY_CODE);
        // And the multifactor scenario starts with those params for this card
        expect(mockExecuteScenario).toHaveBeenCalledWith(scenario, scenarioParams);
    });

    it('falls back to the default country code when none is stored', async () => {
        // Given a UK physical card and an entered PIN, with no stored country code
        mockPIN = PIN;

        // When the user finishes the last step
        await finishLastStep(UK_PHYSICAL_CARD);

        // Then the default country is used, so the request never carries an undefined country
        expect(buildSetPersonalDetailsAndShipExpensifyCardsParams).toHaveBeenCalledWith(expect.anything(), CONST.DEFAULT_COUNTRY_CODE);
    });

    it('sends the user back to the PIN step instead of ordering when no PIN was entered', async () => {
        // Given a UK physical card and no PIN, for example after the user deep-linked to the last step
        await Onyx.set(ONYXKEYS.COUNTRY_CODE, STORED_COUNTRY_CODE);

        // When the user finishes the last step
        await finishLastStep(UK_PHYSICAL_CARD);

        // Then the PIN step opens
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining(CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.PIN), {forceReplace: true});
        // And nothing is ordered without it
        expect(mockExecuteScenario).not.toHaveBeenCalled();
    });

    it.each([UK_PHYSICAL_CARD, UK_VIRTUAL_CARD])('continues wallet enrollment without ordering or revealing the UK card %#', async (card) => {
        // Given a UK card being added to a wallet, without a shipping PIN.
        const walletEnrollmentID = 'wallet-attempt';

        // When the user finishes collecting personal details.
        const onComplete = await finishLastStep(card, undefined, walletEnrollmentID);

        // Then wallet verification continues without shipping, revealing credentials, or collecting a PIN.
        expect(onComplete).toHaveBeenCalledTimes(1);
        expect(mockExecuteScenario).not.toHaveBeenCalled();
        expect(buildSetPersonalDetailsAndShipExpensifyCardsParams).not.toHaveBeenCalled();
        const subPageConfig = jest.mocked(useSubPage).mock.calls.at(-1)?.[0];
        expect(subPageConfig?.pages.map(({pageName}) => pageName)).not.toContain(CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.PIN);
        expect(subPageConfig?.buildRoute?.(CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.CONFIRM)).toContain(`walletEnrollmentID=${walletEnrollmentID}`);
    });

    it('preserves wallet enrollment when returning from an edited field to confirmation', async () => {
        // Given the user is editing a personal detail during wallet enrollment.
        jest.mocked(useSubPage).mockReturnValue(
            createMock<ReturnType<typeof useSubPage>>({CurrentPage: () => null, isRedirecting: false, isEditing: true, currentPageName: 'address', pageIndex: 2}),
        );
        render(
            <MissingPersonalDetailsContent
                privatePersonalDetails={undefined}
                draftValues={undefined}
                onComplete={jest.fn()}
                cardID={CARD_ID}
                basePath=""
                walletEnrollmentID="wallet-attempt"
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user presses back in the edited field.
        act(() => {
            jest.mocked(HeaderWithBackButtonAndTitle).mock.calls.at(-1)?.[0].onBackButtonPress?.();
        });

        // Then confirmation replaces the editor without losing the wallet purpose.
        expect(Navigation.navigate).toHaveBeenCalledWith('missing-personal-details/123/confirm?walletEnrollmentID=wallet-attempt', {forceReplace: true});
        expect(mockExecuteScenario).not.toHaveBeenCalled();
    });
});
