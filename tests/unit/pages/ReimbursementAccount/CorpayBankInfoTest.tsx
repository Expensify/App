import {act, render} from '@testing-library/react-native';

import useNetwork from '@hooks/useNetwork';
import useSubPage from '@hooks/useSubPage';

import Navigation from '@libs/Navigation/Navigation';

import BankInfo from '@pages/ReimbursementAccount/NonUSD/BankInfo/BankInfo';
import type BankInfoSubStepProps from '@pages/ReimbursementAccount/NonUSD/BankInfo/types';
import type NonUSDPageProps from '@pages/ReimbursementAccount/NonUSD/types';

import {createCorpayBankAccount, getCorpayBankAccountFields} from '@userActions/BankAccounts';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReimbursementAccountForm} from '@src/types/form';
import type {CorpayFields, CorpayFormField} from '@src/types/onyx/CorpayFields';

import type {ReactNode} from 'react';

import {useIsFocused} from '@react-navigation/native';
import React from 'react';

import createMock from '../../../utils/createMock';

let mockPageProps: BankInfoSubStepProps | undefined;
let mockBack: (() => void) | undefined;
let mockIsEditing = false;
const mockPage = jest.fn((props: BankInfoSubStepProps) => {
    mockPageProps = props;
    return null;
});
const mockGetOnyxValue = jest.fn<unknown, [string]>();
const mockNextPage = jest.fn();

jest.mock('@components/InteractiveStepWrapper', () => ({children, handleBackButtonPress}: {children: ReactNode; handleBackButtonPress: () => void}) => {
    mockBack = handleBackButtonPress;
    return children;
});
jest.mock('@components/FullscreenLoadingIndicator', () => jest.fn(() => null));
jest.mock('@components/BlockingViews/FullPageOfflineBlockingView', () => jest.fn(() => null));
jest.mock('@pages/ErrorPage/NotFoundPage', () => jest.fn(() => null));
jest.mock('@pages/ReimbursementAccount/NonUSD/BankInfo/subSteps/AccountHolderDetails', () => jest.fn(() => null));
jest.mock('@pages/ReimbursementAccount/NonUSD/BankInfo/subSteps/BankAccountDetails', () => jest.fn(() => null));
jest.mock('@pages/ReimbursementAccount/NonUSD/BankInfo/subSteps/Confirmation', () => jest.fn(() => null));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));
jest.mock('@hooks/useOnyx', () => jest.fn((key: string) => [mockGetOnyxValue(key)]));
jest.mock('@hooks/useSubPage', () => jest.fn(() => ({CurrentPage: mockPage, isEditing: mockIsEditing, pageIndex: 1, isRedirecting: false, nextPage: mockNextPage})));
jest.mock('@react-navigation/native', () => ({useIsFocused: jest.fn(() => true)}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@userActions/BankAccounts', () => ({getCorpayBankAccountFields: jest.fn(), createCorpayBankAccount: jest.fn(), clearReimbursementAccountBankCreation: jest.fn()}));
jest.mock('@userActions/FormActions', () => ({clearErrors: jest.fn()}));

const defaultDraft = createMock<ReimbursementAccountForm>({country: 'CA', currency: 'CAD', accountHolderCountry: 'CA', accountHolderRegion: 'ON', accountHolderPostal: 'M5V2H1'});
const defaultFields = createMock<CorpayFields>({
    bankCountry: 'CA',
    bankCurrency: 'CAD',
    isLoading: false,
    isSuccess: true,
    formFields: [createMock<CorpayFormField>({id: 'accountHolderCountry', validationRules: []})],
});
const props = createMock<NonUSDPageProps>({policyID: '1'});

describe('Corpay business bank rules', () => {
    let draft = defaultDraft;
    let fields = defaultFields;

    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useIsFocused).mockReturnValue(true);
        mockIsEditing = false;
        draft = defaultDraft;
        fields = defaultFields;
        mockGetOnyxValue.mockImplementation((key: string) => {
            if (key === ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT) {
                return draft;
            }
            if (key === ONYXKEYS.CORPAY_FIELDS) {
                return fields;
            }
            return undefined;
        });
    });

    it('fetches rules for a holder restored from the draft', () => {
        // Given a US holder saved with Canadian bank details
        draft = {...defaultDraft, accountHolderCountry: 'US'};

        // When resuming bank setup with Canadian holder rules cached
        render(<BankInfo {...props} />);

        // Then the restored holder country is requested independently of the bank
        expect(getCorpayBankAccountFields).toHaveBeenCalledWith('CA', 'CAD', 'US');
        expect(mockPageProps?.accountHolderCountry).toBe('US');
    });

    it('fetches the live selection before saving an edit', () => {
        // Given matching Canadian rules and an unchanged saved draft
        mockIsEditing = true;
        render(<BankInfo {...props} />);

        // When the holder country changes inside the edit
        act(() => mockPageProps?.onAccountHolderCountryChange?.('US'));

        // Then US rules are requested without requiring a saved draft change
        expect(getCorpayBankAccountFields).toHaveBeenLastCalledWith('CA', 'CAD', 'US');
        expect(draft.accountHolderCountry).toBe('CA');
    });

    it('returns to the saved holder country when canceling an edit', () => {
        // Given an unconfirmed country edit
        mockIsEditing = true;
        render(<BankInfo {...props} />);
        act(() => mockPageProps?.onAccountHolderCountryChange?.('US'));

        // When canceling through the back button
        act(() => mockBack?.());

        // Then the original holder country is active again
        expect(mockPageProps?.accountHolderCountry).toBe('CA');
        expect(getCorpayBankAccountFields).toHaveBeenLastCalledWith('CA', 'CAD', 'CA');
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it.each([false, true])('restores the latest confirmed country when returning to a previous screen (editing: %s)', (isEditing) => {
        // Given a holder screen that advances after saving its US selection
        mockIsEditing = isEditing;
        const screen = render(<BankInfo {...props} />);
        act(() => mockPageProps?.onAccountHolderCountryChange?.('US'));
        draft = {...defaultDraft, accountHolderCountry: 'US', accountHolderRegion: 'NY', accountHolderPostal: '10001'};
        act(() => mockPageProps?.onNext(draft));
        jest.mocked(useIsFocused).mockReturnValue(false);
        screen.rerender(<BankInfo {...props} />);

        // When a summary edit confirms Canada and Back restores this mounted screen
        draft = {...defaultDraft};
        jest.mocked(useIsFocused).mockReturnValue(true);
        screen.rerender(<BankInfo {...props} />);

        // Then the saved country determines the visible selection and refreshed rules
        expect(mockPageProps?.accountHolderCountry).toBe('CA');
        expect(getCorpayBankAccountFields).toHaveBeenLastCalledWith('CA', 'CAD', 'CA');
        expect(mockNextPage).toHaveBeenCalledWith(expect.objectContaining({accountHolderCountry: 'US'}));
    });

    it('refreshes the selected holder country on reconnect', () => {
        // Given a US holder selected in the active form
        render(<BankInfo {...props} />);
        act(() => mockPageProps?.onAccountHolderCountryChange?.('US'));

        // When connectivity returns
        act(() => jest.mocked(useNetwork).mock.lastCall?.[0]?.onReconnect?.());

        // Then the bank country stays Canadian while US holder rules refresh
        expect(getCorpayBankAccountFields).toHaveBeenLastCalledWith('CA', 'CAD', 'US');
    });

    it('prevents creation while rules are loading', () => {
        // Given an in-flight holder-country rules request
        fields = {...defaultFields, isLoading: true};
        render(<BankInfo {...props} />);

        // When confirming the bank account
        act(() => jest.mocked(useSubPage).mock.lastCall?.[0].onFinished?.());

        // Then no bank-account creation request is sent
        expect(createCorpayBankAccount).not.toHaveBeenCalled();
    });

    it('fetches fresh rules when opening the business bank form', () => {
        // Given previously loaded rules in the shared Onyx key
        // When opening the business bank form
        render(<BankInfo {...props} />);

        // Then the form fetches its rules instead of evaluating cache metadata
        expect(getCorpayBankAccountFields).toHaveBeenCalledTimes(1);
        expect(getCorpayBankAccountFields).toHaveBeenCalledWith('CA', 'CAD', 'CA');
    });

    it('does not fetch from an inactive screen', () => {
        // Given a bank form behind the active screen
        jest.mocked(useIsFocused).mockReturnValue(false);

        // When the inactive form renders
        render(<BankInfo {...props} />);

        // Then it leaves the active screen's rules alone
        expect(getCorpayBankAccountFields).not.toHaveBeenCalled();
    });
});
