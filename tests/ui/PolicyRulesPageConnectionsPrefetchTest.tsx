import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type * as PolicyRules from '@libs/actions/Policy/Rules';
import type * as PolicyConnections from '@libs/actions/PolicyConnections';

import PolicyRulesPageRevamp from '@pages/workspace/rules/PolicyRulesPageRevamp';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import type * as ReactIs from 'react-is';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import {buildPersonalDetails} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

/** The Rules page offers the QuickBooks Online import only from the connection data, which only the active workspace has at start */

const POLICY_ID = 'rules-connections-prefetch-policy';
const USER_EMAIL = 'admin@example.com';
const USER_ACCOUNT_ID = 42;

const mockOpenPolicyAccountingPage = jest.fn<void, [string]>();

jest.mock('@react-navigation/native', () => {
    // jest.requireActual returns `any` for the untyped React Navigation module
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');

    // Spreading the untyped requireActual result is intentional for this navigation mock
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useIsFocused: () => true,
        useFocusEffect: jest.fn(),
        usePreventRemove: jest.fn(),
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    setNavigationActionToMicrotaskQueue: (cb: () => void) => cb(),
}));

// A member is turned away with the not-found page, whose own dependencies this test doesn't set up
jest.mock('@pages/ErrorPage/NotFoundPage', () => () => null);

jest.mock('@libs/actions/Policy/Rules', () => ({
    ...jest.requireActual<typeof PolicyRules>('@libs/actions/Policy/Rules'),
    openPolicyRulesPage: jest.fn(),
}));

jest.mock('@libs/actions/PolicyConnections', () => ({
    ...jest.requireActual<typeof PolicyConnections>('@libs/actions/PolicyConnections'),
    openPolicyAccountingPage: (policyID: string) => mockOpenPolicyAccountingPage(policyID),
}));

jest.mock('@components/RenderHTML', () => {
    const ReactMock = jest.requireActual<typeof React>('react');

    const {isValidElementType} = jest.requireActual<typeof ReactIs>('react-is');
    const reactNativeActual: unknown = jest.requireActual('react-native');
    if (typeof reactNativeActual !== 'object' || reactNativeActual === null || !('Text' in reactNativeActual) || !isValidElementType(reactNativeActual.Text)) {
        throw new Error('Expected react-native to expose a valid Text element type');
    }
    const {Text} = reactNativeActual;

    return ({html}: {html: string}) => ReactMock.createElement(Text, null, html.replaceAll(/<[^>]*>/g, ''));
});

/** A workspace with connections turned on whose connection data this session hasn't loaded, as when it isn't the active workspace */
function buildPolicy(): Policy {
    return {
        ...createRandomPolicy(1),
        id: POLICY_ID,
        name: 'Test Workspace',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: USER_EMAIL,
        outputCurrency: 'USD',
        areRulesEnabled: true,
        areConnectionsEnabled: true,
        connections: undefined,
        pendingAction: null,
        errors: {},
        errorFields: {},
        employeeList: {[USER_EMAIL]: {email: USER_EMAIL, role: CONST.POLICY.ROLE.ADMIN}},
    };
}

const rulesRoute: React.ComponentProps<typeof PolicyRulesPageRevamp>['route'] = {
    key: 'rules-route',
    name: SCREENS.WORKSPACE.RULES,
    params: {policyID: POLICY_ID},
};

describe('PolicyRulesPageRevamp connection data', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('fetches the connection data of a workspace whose data this session never loaded', async () => {
        // Given a workspace with connections turned on whose connection data hasn't been fetched, as when Rules is opened from Search
        await act(async () => {
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy());
            await setPersonalDetailsList({[USER_ACCOUNT_ID]: buildPersonalDetails(USER_EMAIL, USER_ACCOUNT_ID, 'Admin')});
            await Onyx.merge(ONYXKEYS.SESSION, {email: USER_EMAIL, accountID: USER_ACCOUNT_ID});
            await waitForBatchedUpdatesWithAct();
        });

        // When the Rules page opens
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                {/* @ts-expect-error - navigation prop is not used by the page in tests */}
                <PolicyRulesPageRevamp route={rulesRoute} />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then it fetches the connection data, without which the QuickBooks Online import option can't be offered
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
    });

    it("doesn't fetch the connection data when the loaded data shows another accounting provider", async () => {
        // Given a workspace whose loaded connection data is Xero's, as for the active workspace, though the saved flag says it was never fetched
        await act(async () => {
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {connections: {[CONST.POLICY.CONNECTIONS.NAME.XERO]: {config: {isConfigured: true}}}});
            await setPersonalDetailsList({[USER_ACCOUNT_ID]: buildPersonalDetails(USER_EMAIL, USER_ACCOUNT_ID, 'Admin')});
            await Onyx.merge(ONYXKEYS.SESSION, {email: USER_EMAIL, accountID: USER_ACCOUNT_ID});
            await waitForBatchedUpdatesWithAct();
        });

        // When the Rules page opens
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                {/* @ts-expect-error - navigation prop is not used by the page in tests */}
                <PolicyRulesPageRevamp route={rulesRoute} />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then nothing is sent, since the read only serves the QuickBooks Online import option, which a Xero workspace can't offer
        expect(mockOpenPolicyAccountingPage).not.toHaveBeenCalled();
    });

    it('fetches the connection data when the loaded data only shows an HR connection', async () => {
        // Given a workspace whose loaded connection data holds only Gusto, which shares the connections object with the accounting provider
        await act(async () => {
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy());
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {connections: {[CONST.POLICY.CONNECTIONS.NAME.GUSTO]: {config: {}}}});
            await setPersonalDetailsList({[USER_ACCOUNT_ID]: buildPersonalDetails(USER_EMAIL, USER_ACCOUNT_ID, 'Admin')});
            await Onyx.merge(ONYXKEYS.SESSION, {email: USER_EMAIL, accountID: USER_ACCOUNT_ID});
            await waitForBatchedUpdatesWithAct();
        });

        // When the Rules page opens
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                {/* @ts-expect-error - navigation prop is not used by the page in tests */}
                <PolicyRulesPageRevamp route={rulesRoute} />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then it still fetches the connection data, since an HR connection doesn't tell whether the accounting provider is QuickBooks Online
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
    });

    it("doesn't fetch the connection data for a member who can't read it", async () => {
        // Given a regular member of a workspace whose connection data hasn't been fetched, whose read of it Auth would reject
        await act(async () => {
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
            await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                ...buildPolicy(),
                owner: 'owner@example.com',
                role: CONST.POLICY.ROLE.USER,
                employeeList: {[USER_EMAIL]: {email: USER_EMAIL, role: CONST.POLICY.ROLE.USER}},
            });
            await setPersonalDetailsList({[USER_ACCOUNT_ID]: buildPersonalDetails(USER_EMAIL, USER_ACCOUNT_ID, 'Member')});
            await Onyx.merge(ONYXKEYS.SESSION, {email: USER_EMAIL, accountID: USER_ACCOUNT_ID});
            await waitForBatchedUpdatesWithAct();
        });

        // When the member opens the Rules page
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                {/* @ts-expect-error - navigation prop is not used by the page in tests */}
                <PolicyRulesPageRevamp route={rulesRoute} />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then nothing is sent, since Auth would reject a member's read, and the page's hooks run before its access check turns the member away
        expect(mockOpenPolicyAccountingPage).not.toHaveBeenCalled();
    });
});
