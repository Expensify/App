import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import usePermissions from '@hooks/usePermissions';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {ReimbursementAccountNavigatorParamList} from '@libs/Navigation/types';

import ReimbursementAccountPage from '@pages/ReimbursementAccount/ReimbursementAccountPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy, ReimbursementAccount} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import type * as ReimbursementAccountTestUtils from '../../utils/ReimbursementAccountTestUtils';

import createMock from '../../utils/createMock';
import {buildAchData, POLICY_ID} from '../../utils/ReimbursementAccountTestUtils';
import {getGlobalFetchMock} from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: () => true,
        usePreventRemove: jest.fn(),
    };
});

jest.mock('@src/hooks/useResponsiveLayout');

jest.mock('@hooks/usePermissions', () => ({__esModule: true, default: jest.fn()}));

jest.mock('@hooks/useRootNavigationState', () => ({
    __esModule: true,
    default: () => undefined,
}));

jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: () => ({didScreenTransitionEnd: true}),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: jest.requireActual<typeof ReimbursementAccountTestUtils>('../../utils/ReimbursementAccountTestUtils').createNavigationMock(),
}));

const mockEntryPoint = jest.fn(() => null);
const mockConnectedAccount = jest.fn<null, [{isNonUSDWorkspace: boolean}]>(() => null);

jest.mock('@pages/ReimbursementAccount/VerifiedBankAccountFlowEntryPoint', () => ({
    __esModule: true,
    default: () => mockEntryPoint(),
}));

jest.mock('@pages/ReimbursementAccount/ConnectedVerifiedBankAccount', () => ({
    __esModule: true,
    default: (props: {isNonUSDWorkspace: boolean}) => mockConnectedAccount(props),
}));

type PageProps = PlatformStackScreenProps<ReimbursementAccountNavigatorParamList, typeof SCREENS.REIMBURSEMENT_ACCOUNT_ROOT>;

const USD_POLICY: Policy = {
    id: POLICY_ID,
    name: 'Test workspace',
    outputCurrency: CONST.CURRENCY.USD,
    role: CONST.POLICY.ROLE.ADMIN,
    type: CONST.POLICY.TYPE.CORPORATE,
    owner: 'admin@example.com',
};

const OPEN_EUR_CORPAY_ACCOUNT: ReimbursementAccount = {
    achData: buildAchData({
        state: CONST.BANK_ACCOUNT.STATE.OPEN,
        currentStep: CONST.BANK_ACCOUNT.STEP.REQUESTOR,
        currency: CONST.CURRENCY.EUR,
        country: 'DE',
        globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY,
    }),
    isLoading: false,
    shouldShowResetModal: false,
};

async function renderPageWithBeta(isEnabled: boolean) {
    jest.mocked(usePermissions).mockReturnValue(
        createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: (beta) => isEnabled && beta === CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY}),
    );
    await act(async () => {
        await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, OPEN_EUR_CORPAY_ACCOUNT);
        await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, USD_POLICY);
        await waitForBatchedUpdatesWithAct();
    });
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <ReimbursementAccountPage
                route={createMock<PageProps['route']>({key: 'reimbursement-account-root', name: SCREENS.REIMBURSEMENT_ACCOUNT_ROOT, params: {policyID: POLICY_ID}})}
                navigation={createMock<PageProps['navigation']>({})}
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('ReimbursementAccountPage with a USD workspace linked to an EUR account', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        global.fetch = getGlobalFetchMock();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('judges the existing account by its own currency when the beta is on', async () => {
        // Given an open EUR Corpay account on a USD workspace and the beta on
        // When the page renders
        await renderPageWithBeta(true);

        // Then the connected account view opens as a non-USD account
        expect(mockConnectedAccount).toHaveBeenCalledWith(expect.objectContaining({isNonUSDWorkspace: true}));
    });

    it('judges the existing account by the workspace currency when the beta is off', async () => {
        // Given an open EUR Corpay account on a USD workspace and the beta off
        // When the page renders
        await renderPageWithBeta(false);

        // Then the page behaves as on main: no connected account view, the setup entry point shows
        expect(mockConnectedAccount).not.toHaveBeenCalled();
        expect(mockEntryPoint).toHaveBeenCalled();
    });
});
