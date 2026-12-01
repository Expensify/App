import {fireEvent, render, screen} from '@testing-library/react-native';

import Text from '@components/Text';

import Navigation from '@libs/Navigation/Navigation';

import {AccountingContextProvider, useAccountingActions} from '@pages/workspace/accounting/AccountingContext';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import React from 'react';

import createRandomPolicy from '../../../../utils/collections/policies';

jest.mock('@hooks/useCardFeeds', () => () => [undefined]);
jest.mock('@hooks/useCardsLists', () => () => [undefined]);
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: jest.fn(), closeModalByID: jest.fn()}));
jest.mock('@hooks/useHasReusablePoliciesConnectedTo', () => () => false);
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useOnyx', () => () => [false]);
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn()}}));
jest.mock('@navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn()}}));
jest.mock('@userActions/Policy/Policy', () => ({enablePolicyFeatureForConnection: jest.fn()}));

/** Stands in for the Sage Accounting card's Connect button */
function ConnectButton() {
    const {startIntegrationFlow} = useAccountingActions();
    return (
        <Text
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.CARD}
            onPress={() => startIntegrationFlow({name: CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING})}
        >
            Connect
        </Text>
    );
}

function connectSageAccounting(policy: Policy) {
    render(
        <AccountingContextProvider policy={policy}>
            <ConnectButton />
        </AccountingContextProvider>,
    );
    fireEvent.press(screen.getByText('Connect'));
}

function createPolicy(type: typeof CONST.POLICY.TYPE.TEAM | typeof CONST.POLICY.TYPE.CORPORATE): Policy {
    return {...createRandomPolicy(1, type), id: 'policy-1', role: CONST.POLICY.ROLE.ADMIN, areConnectionsEnabled: true};
}

describe('Connecting Sage Accounting', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it.each([
        {plan: 'Collect', type: CONST.POLICY.TYPE.TEAM},
        {plan: 'Control', type: CONST.POLICY.TYPE.CORPORATE},
    ] as const)('starts the Sage sign-in right away on a $plan workspace', ({type}) => {
        // Given a workspace on a paid plan, since Sage Accounting is a Collect feature and doesn't need the Control upgrade
        const policy = createPolicy(type);

        // When the admin connects Sage Accounting
        connectSageAccounting(policy);

        // Then there is no upgrade step, and the Sage sign-in opens. Jest resolves the native files, so it opens in the in-app sign-in screen.
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_SAGE_ACCOUNTING_OAUTH.getRoute(policy.id));
    });
});
