import {render} from '@testing-library/react-native';

import ConnectToOdooFlow from '@components/ConnectToOdooFlow';

import Navigation from '@libs/Navigation/Navigation';

import ROUTES from '@src/ROUTES';

import React from 'react';

let mockHasReusablePolicies = false;

jest.mock('@hooks/useHasReusablePoliciesConnectedTo', () => () => mockHasReusablePolicies);
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));

const POLICY_ID = 'policy-1';

describe('ConnectToOdooFlow', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockHasReusablePolicies = false;
    });

    it('opens the setup page when the admin has no other Odoo connection', () => {
        // Given an admin without another workspace connected to Odoo
        // When the Odoo connect flow starts
        render(<ConnectToOdooFlow policyID={POLICY_ID} />);

        // Then the setup page opens, since there is no connection to copy
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_ODOO_SETUP.getRoute(POLICY_ID));
    });

    it('offers the existing Odoo connections when the admin has one to copy', () => {
        // Given an admin with another workspace connected to Odoo
        mockHasReusablePolicies = true;

        // When the Odoo connect flow starts
        render(<ConnectToOdooFlow policyID={POLICY_ID} />);

        // Then the existing connections page opens first, so the admin can reuse that connection instead of entering a new API key
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_ODOO_EXISTING_CONNECTIONS.getRoute(POLICY_ID));
    });
});
