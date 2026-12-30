import {render} from '@testing-library/react-native';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import useResetBankAccountModal from '@hooks/useResetBankAccountModal';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import VerifiedBankAccountFlowEntryPoint from '@pages/ReimbursementAccount/VerifiedBankAccountFlowEntryPoint';

import type {ThemeStyles} from '@styles/index';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReimbursementAccount} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';

import createMock from '../../utils/createMock';

const mockPrepareNewBankAccountSetup = jest.fn<void, unknown[]>();
const mockMenuItems: Array<{title: string; onPress?: () => void}> = [];
const mockMenuItemNavigation = jest.fn((props: {title: string; onPress?: () => void}) => {
    mockMenuItems.push(props);
    return null;
});
const mockUseOnyx = jest.fn<unknown[], [string]>();

jest.mock('@components/HeaderWithBackButton', () => ({__esModule: true, default: () => null}));
jest.mock('@components/Icon', () => ({__esModule: true, default: () => null}));
jest.mock('@components/LottieAnimations', () => ({__esModule: true, default: {}}));
jest.mock('@components/MenuItem/presets/MenuItemNavigation', () => ({__esModule: true, default: (props: {title: string; onPress?: () => void}) => mockMenuItemNavigation(props)}));
jest.mock('@components/OfflineWithFeedback', () => ({__esModule: true, default: () => null}));
jest.mock('@components/Pressable/PressableWithoutFeedback', () => ({__esModule: true, default: () => null}));
jest.mock('@components/ScreenWrapper', () => ({__esModule: true, default: ({children}: {children: ReactNode}) => children}));
jest.mock('@components/ScrollView', () => ({__esModule: true, default: ({children}: {children: ReactNode}) => children}));
jest.mock('@components/Section', () => ({__esModule: true, default: ({children}: {children: ReactNode}) => children}));
jest.mock('@components/Text', () => ({__esModule: true, default: () => null}));
jest.mock('@components/TextLink', () => ({__esModule: true, default: () => null}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: (key: string) => mockUseOnyx(key)}));
jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useResetBankAccountModal', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useTheme', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@userActions/BankAccounts', () => ({__esModule: true, goToWithdrawalAccountSetupStep: jest.fn(), openPlaidView: jest.fn(), updateReimbursementAccountDraft: jest.fn()}));
jest.mock('@userActions/FormActions', () => ({__esModule: true, setDraftValues: jest.fn()}));
jest.mock('@userActions/Link', () => ({__esModule: true, openExternalLink: jest.fn()}));
jest.mock('@userActions/ReimbursementAccount', () => ({
    __esModule: true,
    prepareNewBankAccountSetup: (...args: unknown[]) => mockPrepareNewBankAccountSetup(...args),
    requestResetBankAccount: jest.fn(),
    resetReimbursementAccount: jest.fn(),
    setBankAccountSubStep: jest.fn(),
    setReimbursementAccountOptionPressed: jest.fn(),
    updateReimbursementAccount: jest.fn(),
}));

const POLICY_ID = 'policy-1';

describe('VerifiedBankAccountFlowEntryPoint', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useCurrentUserPersonalDetails).mockReturnValue(createMock<ReturnType<typeof useCurrentUserPersonalDetails>>({login: 'admin@example.com'}));
        jest.mocked(useLocalize).mockReturnValue(createMock<ReturnType<typeof useLocalize>>({translate: (...args: unknown[]) => String(args[0])}));
        jest.mocked(useTheme).mockReturnValue(createMock<ReturnType<typeof useTheme>>({fallbackIconColor: 'white', icon: 'black', colorScheme: CONST.COLOR_SCHEME.LIGHT}));
        jest.mocked(useThemeStyles).mockReturnValue(createMock<ThemeStyles>(new Proxy({}, {get: () => ({})})));
        jest.mocked(useResetBankAccountModal).mockReturnValue(undefined);
        mockMenuItems.length = 0;
        mockUseOnyx.mockImplementation((key: string) => {
            if (key === ONYXKEYS.ACCOUNT) {
                return [{validated: true}];
            }
            if (key.startsWith(ONYXKEYS.COLLECTION.POLICY)) {
                return [CONST.CURRENCY.GBP];
            }
            return [undefined];
        });
    });

    function renderChangingBankAccount() {
        render(
            <VerifiedBankAccountFlowEntryPoint
                reimbursementAccount={createMock<ReimbursementAccount>({achData: {currency: CONST.CURRENCY.EUR}})}
                onContinuePress={jest.fn()}
                shouldShowContinueSetupButton={false}
                isNonUSDWorkspace
                policyID={POLICY_ID}
                isChangingBankAccount
            />,
        );
        mockMenuItems.find((props) => props.title === 'bankAccount.connectManually')?.onPress?.();
    }

    function mockBeta(isEnabled: boolean) {
        jest.mocked(usePermissions).mockReturnValue(
            createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: (beta) => isEnabled && beta === CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY}),
        );
    }

    it('starts replacement setup with the workspace currency when the beta is on', () => {
        // Given a GBP workspace linked to an EUR account and the beta on
        mockBeta(true);

        // When the admin starts a manual replacement setup
        renderChangingBankAccount();

        // Then the setup draft uses the workspace currency
        expect(mockPrepareNewBankAccountSetup).toHaveBeenCalledWith(CONST.CURRENCY.GBP, expect.anything());
    });

    it('starts replacement setup with the account currency when the beta is off', () => {
        // Given a GBP workspace linked to an EUR account and the beta off
        mockBeta(false);

        // When the admin starts a manual replacement setup
        renderChangingBankAccount();

        // Then the setup draft keeps the account currency, as on main
        expect(mockPrepareNewBankAccountSetup).toHaveBeenCalledWith(CONST.CURRENCY.EUR, expect.anything());
    });
});
