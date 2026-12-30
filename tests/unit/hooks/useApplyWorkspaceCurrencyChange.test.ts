import {renderHook} from '@testing-library/react-native';

import useApplyWorkspaceCurrencyChange from '@hooks/useApplyWorkspaceCurrencyChange';
import usePermissions from '@hooks/usePermissions';

import Navigation from '@libs/Navigation/Navigation';

import type * as PolicyActionsModule from '@userActions/Policy/Policy';
import {navigateToBankAccountRoute} from '@userActions/ReimbursementAccount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, Policy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/usePermissions');
jest.mock('@hooks/useReviewWorkspaceSettingsTaskCompletion', () => ({
    __esModule: true,
    default: () => () => ({}),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        goBack: jest.fn(),
        setNavigationActionToMicrotaskQueue: jest.fn(),
    },
}));
jest.mock('@userActions/ReimbursementAccount', () => ({
    __esModule: true,
    navigateToBankAccountRoute: jest.fn(),
}));
jest.mock('@userActions/Policy/Policy', () => {
    const actual = jest.requireActual<typeof PolicyActionsModule>('@userActions/Policy/Policy');
    return {
        ...actual,
        __esModule: true,
        updateGeneralSettings: jest.fn(),
    };
});

const POLICY_ID = '1';
const BANK_ACCOUNT_ID = 123;

const policy = createMock<Policy>({
    id: POLICY_ID,
    name: 'Workspace',
    outputCurrency: 'NOK',
});

const CORPAY_NOK_BANK_ACCOUNT_LIST = createMock<BankAccountList>({
    [`${BANK_ACCOUNT_ID}`]: {
        methodID: BANK_ACCOUNT_ID,
        bankCurrency: 'NOK',
        bankCountry: 'NO',
        accountData: {
            bankAccountID: BANK_ACCOUNT_ID,
            state: CONST.BANK_ACCOUNT.STATE.OPEN,
            type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
            additionalData: {
                globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY,
            },
        },
    },
});

function mockBeta(isEnabled: boolean) {
    jest.mocked(usePermissions).mockReturnValue(
        createMock<ReturnType<typeof usePermissions>>({
            isBetaEnabled: (beta) => isEnabled && beta === CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY,
        }),
    );
}

describe('useApplyWorkspaceCurrencyChange', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, CORPAY_NOK_BANK_ACCOUNT_LIST);
        await waitForBatchedUpdates();
    });

    it('offers the existing mismatched currency Corpay account when a forced change is applied and the beta is on', async () => {
        // Given the beta is on and the user has an open NOK Corpay business account
        mockBeta(true);
        const {result} = renderHook(() => useApplyWorkspaceCurrencyChange(policy));

        // When the workspace is forced to change to EUR, which the global reimbursement setup supports
        const didLeaveCurrencyPage = await result.current(CONST.CURRENCY.EUR, {
            isForcedToChangeCurrency: true,
        });

        // Then the existing account picker opens on top of the currency page, which is reported as still open so its Save can be used again after Back
        expect(didLeaveCurrencyPage).toBe(false);

        // And the picker is the existing account picker, because the NOK account can still pay the EUR workspace
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.BANK_ACCOUNT_CONNECT_EXISTING_BUSINESS_BANK_ACCOUNT.getRoute(POLICY_ID, ROUTES.WORKSPACE_WORKFLOWS.getRoute(POLICY_ID)));
        expect(navigateToBankAccountRoute).not.toHaveBeenCalled();
    });

    it('starts a new bank account setup when a forced change is applied and the beta is off', async () => {
        // Given the beta is off and the user has only an open NOK Corpay business account
        mockBeta(false);
        const {result} = renderHook(() => useApplyWorkspaceCurrencyChange(policy));

        // When the workspace is forced to change to EUR
        const didLeaveCurrencyPage = await result.current(CONST.CURRENCY.EUR, {
            isForcedToChangeCurrency: true,
        });

        // Then the bank account setup replaces the currency page
        expect(didLeaveCurrencyPage).toBe(true);

        // And the NOK account is not offered, because its currency differs from the new workspace currency
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(navigateToBankAccountRoute).toHaveBeenCalledWith(expect.objectContaining({policyID: POLICY_ID}));
    });
});
