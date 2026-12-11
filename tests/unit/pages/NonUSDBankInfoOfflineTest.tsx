import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import MockText from '@components/Text';

import {setHasRadio} from '@libs/NetworkState';

import BankInfo from '@pages/ReimbursementAccount/NonUSD/BankInfo/BankInfo';

import {getCorpayBankAccountFields} from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type {CorpayFields} from '@src/types/onyx/CorpayFields';

import React from 'react';
import {Button as MockButton, View as MockView} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/BankAccounts', () => ({
    getCorpayBankAccountFields: jest.fn(),
    createCorpayBankAccount: jest.fn(),
    clearReimbursementAccountBankCreation: jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: () => true,
}));

jest.mock('@components/InteractiveStepWrapper', () => ({
    __esModule: true,
    default: ({children, handleBackButtonPress, headerTitle}: {children: React.ReactNode; handleBackButtonPress: () => void; headerTitle: string}) => (
        <MockView>
            <MockText>{headerTitle}</MockText>
            <MockButton
                title="Back"
                onPress={handleBackButtonPress}
            />
            {children}
        </MockView>
    ),
}));

jest.mock('@pages/ErrorPage/NotFoundPage', () => ({__esModule: true, default: () => <MockText>Not Here</MockText>}));
jest.mock('@pages/ReimbursementAccount/NonUSD/BankInfo/subSteps/AccountHolderDetails', () => () => null);
jest.mock('@pages/ReimbursementAccount/NonUSD/BankInfo/subSteps/BankAccountDetails', () => () => null);
jest.mock('@pages/ReimbursementAccount/NonUSD/BankInfo/subSteps/Confirmation', () => () => null);
jest.mock('@hooks/useSubPage', () => ({
    __esModule: true,
    default: () => ({CurrentPage: () => <MockText>Bank account fields</MockText>, pageIndex: 0, isEditing: false, isRedirecting: false}),
}));

const POLICY_ID = '123';
const OFFLINE_TITLE = 'You appear to be offline.';
const cachedFields: CorpayFields = {
    bankCurrency: CONST.CURRENCY.AUD,
    bankCountry: CONST.COUNTRY.AU,
    formFields: [],
    isLoading: false,
    isSuccess: true,
    classification: '',
    destinationCountry: '',
    paymentMethods: [],
    preferredMethod: '',
};

const onBackButtonPress = jest.fn();

async function renderPage(fields?: Partial<CorpayFields>, currency: string = CONST.CURRENCY.AUD, country: Country = CONST.COUNTRY.AU) {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {id: POLICY_ID, outputCurrency: currency});
        await Onyx.set(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT, {[INPUT_IDS.ADDITIONAL_DATA.COUNTRY]: country});
        if (fields) {
            await Onyx.set(ONYXKEYS.CORPAY_FIELDS, fields);
        }
    });
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <BankInfo
                policyID={POLICY_ID}
                onBackButtonPress={onBackButtonPress}
                onSubmit={jest.fn()}
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('Non-USD bank info offline', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        jest.clearAllMocks();
        act(() => setHasRadio(false));
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
        act(() => setHasRadio(true));
    });

    it.each([
        ['missing', undefined],
        ['loading', {isLoading: true, isSuccess: false}],
        ['failed', {isLoading: false, isSuccess: false}],
        ['missing form fields', {bankCurrency: CONST.CURRENCY.AUD, isSuccess: true}],
        ['another currency', {...cachedFields, bankCurrency: CONST.CURRENCY.CAD}],
        ['failed with cached fields', {...cachedFields, isSuccess: false}],
    ] as const)('shows the offline view with %s fields and retains back navigation', async (_description, fields) => {
        // Given no usable fields for this bank account are cached
        await renderPage(fields);

        // When the user goes back from the offline view
        expect(screen.getByText(OFFLINE_TITLE)).toBeOnTheScreen();
        fireEvent.press(screen.getByText('Back'));

        // Then the wrapper remains navigable without requesting fields or showing Not Here
        expect(onBackButtonPress).toHaveBeenCalledTimes(1);
        expect(getCorpayBankAccountFields).not.toHaveBeenCalled();
        expect(screen.queryByText('Not Here')).toBeNull();
        expect(screen.queryByText('Bank account fields')).toBeNull();
    });

    it('keeps matching cached fields available offline', async () => {
        // Given AUD fields are cached for the AUD workspace
        await renderPage(cachedFields);

        // When the bank info step opens offline
        // Then the form is available without a request
        expect(screen.getByText('Bank account fields')).toBeOnTheScreen();
        expect(screen.queryByText(OFFLINE_TITLE)).toBeNull();
        expect(getCorpayBankAccountFields).not.toHaveBeenCalled();
    });

    it.each([true, false])('checks the country for cached EUR fields (matches: %s)', async (matches) => {
        // Given EUR fields may belong to a different country than the selected business country
        await renderPage({...cachedFields, bankCurrency: CONST.CURRENCY.EUR, bankCountry: matches ? CONST.COUNTRY.BE : CONST.COUNTRY.FR}, CONST.CURRENCY.EUR, CONST.COUNTRY.BE);

        // When the bank info step opens offline
        // Then only fields for the selected country are shown
        expect(screen.queryByText(OFFLINE_TITLE) !== null).toBe(!matches);
        expect(screen.queryByText('Bank account fields') !== null).toBe(matches);
        expect(getCorpayBankAccountFields).not.toHaveBeenCalled();
    });

    it('fetches fields on reconnect and displays them without leaving the page', async () => {
        // Given the page opened offline without cached fields
        await renderPage();
        expect(screen.getByText(OFFLINE_TITLE)).toBeOnTheScreen();

        // When connectivity returns and the request supplies the fields
        act(() => setHasRadio(true));
        await waitForBatchedUpdatesWithAct();
        expect(getCorpayBankAccountFields).toHaveBeenCalledWith(CONST.COUNTRY.AU, CONST.CURRENCY.AUD, CONST.COUNTRY.AU);
        expect(getCorpayBankAccountFields).toHaveBeenCalledTimes(1);
        await act(async () => {
            await Onyx.set(ONYXKEYS.CORPAY_FIELDS, cachedFields);
            await waitForBatchedUpdatesWithAct();
        });

        // Then the form replaces the offline view on the same page
        expect(screen.getByText('Bank account fields')).toBeOnTheScreen();
        expect(screen.queryByText(OFFLINE_TITLE)).toBeNull();
    });

    it('preserves the online failed-request behavior', async () => {
        // Given connectivity is available but the field request failed
        act(() => setHasRadio(true));

        // When the bank info step opens
        await renderPage({isLoading: false, isSuccess: false});

        // Then the existing online error page is unchanged
        expect(screen.getByText('Not Here')).toBeOnTheScreen();
        expect(getCorpayBankAccountFields).toHaveBeenCalled();
    });
});
