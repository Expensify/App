import {render} from '@testing-library/react-native';

import ConnectToCountFlow from '@components/ConnectToCountFlow';

import {getCountSetupLink} from '@libs/actions/connections/Count';
import Navigation from '@libs/Navigation/Navigation';

import type {StartAccountingOAuthParams} from '@pages/workspace/accounting/useStartAccountingOAuth/types';

import ROUTES from '@src/ROUTES';

import React from 'react';

const POLICY_ID = '123';

const mockStartCountOAuth = jest.fn();
let mockStartOAuthParams: StartAccountingOAuthParams | undefined;
let mockHasReusablePolicies = false;
let mockIsConnectedToCount = false;

// Runs the flow's selector on a policy built from the test's state, so the tests cover the value the flow actually reads
jest.mock('@hooks/useOnyx', () => (key: string, options?: {selector?: (policy: unknown) => unknown}) => {
    const policy = {id: '123', connections: mockIsConnectedToCount ? {count: {}} : undefined};
    return [options?.selector ? options.selector(policy) : policy];
});
jest.mock('@hooks/useHasReusablePoliciesConnectedTo', () => () => mockHasReusablePolicies);
// Keeps the setup link and route the flow hands the shared sign-in starter, so the tests can check it starts the COUNT sign-in
jest.mock('@pages/workspace/accounting/useStartAccountingOAuth', () => (params: StartAccountingOAuthParams) => {
    mockStartOAuthParams = params;
    return mockStartCountOAuth;
});
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));

const mockedNavigate = jest.mocked(Navigation.navigate);

function renderInStrictMode() {
    return render(
        <React.StrictMode>
            <ConnectToCountFlow policyID={POLICY_ID} />
        </React.StrictMode>,
    );
}

describe('ConnectToCountFlow', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockHasReusablePolicies = false;
        mockIsConnectedToCount = false;
        mockStartOAuthParams = undefined;
    });

    it('should open the COUNT sign-in once when Strict Mode replays the mount effect', () => {
        // Given a workspace with no other COUNT connection to copy, so the flow goes straight to the sign-in
        // When the flow mounts under Strict Mode, which runs mount effects twice in development
        renderInStrictMode();

        // Then the sign-in opens once, because a second run would open a second browser tab
        expect(mockStartCountOAuth).toHaveBeenCalledTimes(1);
        expect(mockStartCountOAuth).toHaveBeenCalledWith(POLICY_ID);
    });

    it('should start the COUNT sign-in rather than the one of another integration', () => {
        // Given a workspace with no other COUNT connection to copy
        // When the flow mounts
        renderInStrictMode();

        // Then it hands the shared sign-in starter the COUNT setup link and route, because the starter only opens what it is given
        expect(mockStartOAuthParams?.getSetupLink).toBe(getCountSetupLink);
        expect(mockStartOAuthParams?.getOAuthRoute(POLICY_ID)).toBe(ROUTES.POLICY_ACCOUNTING_COUNT_OAUTH.getRoute(POLICY_ID));
    });

    it('should navigate to the existing connections once when another workspace is connected to COUNT', () => {
        // Given an admin who has another workspace connected to COUNT
        mockHasReusablePolicies = true;

        // When the flow mounts under Strict Mode
        renderInStrictMode();

        // Then the existing connections page opens once instead of being pushed twice, and the sign-in waits for the admin's choice
        expect(mockedNavigate).toHaveBeenCalledTimes(1);
        expect(mockedNavigate).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_COUNT_EXISTING_CONNECTIONS.getRoute(POLICY_ID));
        expect(mockStartCountOAuth).not.toHaveBeenCalled();
    });

    it('should go straight to the sign-in when the workspace is already connected to COUNT', () => {
        // Given a workspace already connected to COUNT, whose admin also has another COUNT workspace
        mockIsConnectedToCount = true;
        mockHasReusablePolicies = true;

        // When Reconnect starts the flow
        renderInStrictMode();

        // Then the sign-in opens for the current connection instead of offering to copy another workspace's connection
        expect(mockedNavigate).not.toHaveBeenCalled();
        expect(mockStartCountOAuth).toHaveBeenCalledWith(POLICY_ID);
    });

    it('should run again for the next Connect press', () => {
        // Given a flow that already opened the sign-in and was unmounted
        const {unmount} = renderInStrictMode();
        unmount();

        // When the admin presses Connect again, which mounts a new flow
        renderInStrictMode();

        // Then the sign-in opens again, because the guard belongs to one flow and not to the whole app
        expect(mockStartCountOAuth).toHaveBeenCalledTimes(2);
    });
});
