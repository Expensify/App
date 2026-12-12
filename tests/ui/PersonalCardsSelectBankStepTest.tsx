import {render} from '@testing-library/react-native';

import {useEnvironmentState} from '@components/EnvironmentContextProvider';
import SelectionList from '@components/SelectionList';

import useOnyx from '@hooks/useOnyx';

import SelectBankStep from '@pages/settings/Wallet/PersonalCards/steps/SelectBankStep';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

jest.mock('@components/EnvironmentContextProvider', () => ({useEnvironmentState: jest.fn()}));
jest.mock('@components/FormHelpMessage', () => jest.fn(() => null));
jest.mock('@components/Icon', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => jest.fn(() => null));
jest.mock('@components/Text', () => jest.fn(() => null));
jest.mock('@hooks/useCompanyCardIcons', () => ({useCompanyCardBankIcons: () => ({})}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/useThemeIllustrations', () => () => ({}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@libs/CardUtils', () => ({getPersonalBankCardDetailsImage: jest.fn()}));
jest.mock('@userActions/PersonalCards', () => ({setAddNewPersonalCardStepAndData: jest.fn()}));

describe('Personal cards bank selection', () => {
    beforeEach(() => {
        // Native staging builds can use production config while resolving a different runtime environment.
        jest.replaceProperty(CONFIG, 'ENVIRONMENT', CONST.ENVIRONMENT.PRODUCTION);
        jest.mocked(useOnyx).mockReturnValue([undefined, {status: 'loaded'}]);
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    it.each([
        {environment: CONST.ENVIRONMENT.PRODUCTION, activeServer: CONST.SERVER.PRODUCTION, shouldShowMockBank: false},
        {environment: CONST.ENVIRONMENT.PRODUCTION, activeServer: CONST.SERVER.STAGING, shouldShowMockBank: false},
        {environment: CONST.ENVIRONMENT.STAGING, activeServer: CONST.SERVER.PRODUCTION, shouldShowMockBank: true},
        {environment: CONST.ENVIRONMENT.STAGING, activeServer: CONST.SERVER.STAGING, shouldShowMockBank: true},
        {environment: CONST.ENVIRONMENT.STAGING, activeServer: CONST.SERVER.QA, shouldShowMockBank: true},
        {environment: CONST.ENVIRONMENT.STAGING, activeServer: undefined, shouldShowMockBank: true},
        {environment: CONST.ENVIRONMENT.DEV, activeServer: CONST.SERVER.PRODUCTION, shouldShowMockBank: true},
        {environment: CONST.ENVIRONMENT.DEV, activeServer: CONST.SERVER.STAGING, shouldShowMockBank: true},
        {environment: CONST.ENVIRONMENT.DEV, activeServer: CONST.SERVER.QA, shouldShowMockBank: true},
        {environment: CONST.ENVIRONMENT.DEV, activeServer: undefined, shouldShowMockBank: true},
        {environment: CONST.ENVIRONMENT.PRODUCTION, activeServer: undefined, shouldShowMockBank: false},
        {environment: CONST.ENVIRONMENT.PRODUCTION, activeServer: CONST.SERVER.QA, shouldShowMockBank: false},
        {environment: CONST.ENVIRONMENT.QA, activeServer: CONST.SERVER.QA, shouldShowMockBank: true},
        {environment: CONST.ENVIRONMENT.ADHOC, activeServer: CONST.SERVER.PRODUCTION, shouldShowMockBank: true},
    ])('sets Mock Bank visibility to $shouldShowMockBank for $environment on $activeServer', ({environment, activeServer, shouldShowMockBank}) => {
        // Given the resolved environment can differ from the production config and selected server.
        jest.mocked(useEnvironmentState).mockReturnValue({environment, environmentURL: ''});
        jest.mocked(useOnyx).mockImplementation((key) => [key === ONYXKEYS.ACTIVE_SERVER ? activeServer : undefined, {status: 'loaded'}]);

        // When the personal card step builds the selectable bank list.
        render(<SelectBankStep />);

        // Then only Mock Bank depends on the environment; every real bank remains available in order.
        const banks = jest.mocked(SelectionList).mock.lastCall?.[0].data.map((item) => item.keyForList);
        const expectedBanks = Object.values(CONST.PERSONAL_CARDS.BANKS).filter((bank) => shouldShowMockBank || bank !== CONST.PERSONAL_CARDS.BANKS.MOCK_BANK);
        expect(banks).toEqual(expectedBanks);
    });

    it('shows Mock Bank when the runtime environment resolves to staging after mounting', () => {
        // Given environment detection defaults to production until the native beta check completes.
        jest.mocked(useEnvironmentState).mockReturnValue({environment: CONST.ENVIRONMENT.PRODUCTION, environmentURL: ''});
        const {rerender} = render(<SelectBankStep />);
        expect(jest.mocked(SelectionList).mock.lastCall?.[0].data.map((item) => item.keyForList)).not.toContain(CONST.PERSONAL_CARDS.BANKS.MOCK_BANK);

        // When the native beta check resolves staging despite production config.
        jest.mocked(useEnvironmentState).mockReturnValue({environment: CONST.ENVIRONMENT.STAGING, environmentURL: ''});
        rerender(<SelectBankStep />);

        // Then Mock Bank becomes available without removing or reordering other banks.
        expect(jest.mocked(SelectionList).mock.lastCall?.[0].data.map((item) => item.keyForList)).toEqual(Object.values(CONST.PERSONAL_CARDS.BANKS));
    });
});
