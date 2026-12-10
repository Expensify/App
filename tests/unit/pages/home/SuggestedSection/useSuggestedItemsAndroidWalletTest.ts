import {renderHook, waitFor} from '@testing-library/react-native';

import useIsCardInWallet from '@components/AddToWalletButton/useIsCardInWallet';

import useSuggestedItems from '@pages/home/SuggestedSection/useSuggestedItems';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createRandomCard from '../../../../utils/collections/card';
import waitForBatchedUpdates from '../../../../utils/waitForBatchedUpdates';

const ACCOUNT_ID = 12345;
const CARD_ID = 1;

// The platform is read once when the hook's module loads, so Android needs its own file
jest.mock('@hooks/useTabFocusedRefresh', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: jest.fn(() => 'android'),
}));
jest.mock('@components/AddToWalletButton/useIsCardInWallet', () => ({
    __esModule: true,
    default: jest.fn(),
}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
    })),
);
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: ACCOUNT_ID})),
}));
jest.mock('@hooks/useShouldSuppressPromotionalUI', () => ({
    __esModule: true,
    default: jest.fn(() => false),
}));

const mockUseIsCardInWallet = jest.mocked(useIsCardInWallet);

describe('useSuggestedItems on the Android app', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, firstName: 'Ada'}});
        await waitForBatchedUpdates();
    });

    it('suggests adding an open Expensify Card that is not in Google Wallet', async () => {
        // Given an open Expensify Card that Google Wallet does not have
        mockUseIsCardInWallet.mockImplementation((card) => ({
            isInWallet: card ? false : null,
            isCardAvailable: !!card,
            isWalletAvailable: true,
            refreshWalletStatus: jest.fn(),
        }));
        await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: createRandomCard(CARD_ID, {bank: CONST.EXPENSIFY_CARD.BANK, state: CONST.EXPENSIFY_CARD.STATE.OPEN})});
        await waitForBatchedUpdates();

        // When the suggestions are built
        const {result} = renderHook(() => useSuggestedItems());

        // Then the wallet suggestion shows
        await waitFor(() => expect(result.current.map((item) => item.key)).toEqual(['addToWallet']));
    });
});
