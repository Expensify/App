import {act, render} from '@testing-library/react-native';

import useSubPage from '@hooks/useSubPage';

import FeesAndTerms from '@pages/EnablePayments/Wallet/FeesAndTerms/FeesAndTerms';

import {acceptWalletTerms} from '@userActions/BankAccounts';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useSubPage', () => jest.fn());
jest.mock('@userActions/BankAccounts', () => ({
    acceptWalletTerms: jest.fn(),
    clearPersonalBankAccount: jest.fn(),
}));
jest.mock('@navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock(
    '@components/InteractiveStepWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

const CHAT_REPORT_ID = '987654';

describe('FeesAndTerms', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        jest.mocked(useSubPage).mockReturnValue(createMock<ReturnType<typeof useSubPage>>({CurrentPage: () => null}));
    });

    it('accepts the wallet terms for the stored chat report when the last step finishes', async () => {
        // Given the wallet terms carry the chat report of the IOU the user is activating the wallet to pay
        await Onyx.set(ONYXKEYS.WALLET_TERMS, {chatReportID: CHAT_REPORT_ID});
        render(<FeesAndTerms />);
        await waitForBatchedUpdatesWithAct();

        // When the user accepts the terms on the last step
        const finishLastStep = jest.mocked(useSubPage).mock.lastCall?.[0].onFinished;
        await act(async () => {
            await finishLastStep?.();
        });

        // Then the stored chat report ID still reaches acceptWalletTerms, so the server can tie the accepted terms to that IOU
        expect(acceptWalletTerms).toHaveBeenCalledWith({hasAcceptedTerms: true, reportID: CHAT_REPORT_ID});
    });
});
