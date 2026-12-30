import {render, screen} from '@testing-library/react-native';

import type TextComponent from '@components/Text';

import ConnectionIdentifiers from '@pages/workspace/connections/ConnectionIdentifiers';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {ConnectionName} from '@src/types/onyx/Policy';

import React from 'react';
import {Platform} from 'react-native';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';

jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string, params?: {label: string; value: string}) => (params ? `${params.label}: ${params.value}` : key),
}));

// Show each line's pending action as text, since offline greying only applies while the device is offline
jest.mock('@components/OfflineWithFeedback', () => {
    const {default: MockText} = jest.requireActual<{default: typeof TextComponent}>('@components/Text');
    return {
        __esModule: true,
        default: ({children, pendingAction}: {children: React.ReactNode; pendingAction?: string}) => (
            <>
                {children}
                {!!pendingAction && <MockText>{`pending:${pendingAction}`}</MockText>}
            </>
        ),
    };
});

const policy = createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE);

function renderIdentifiers(connectionName: ConnectionName, connections: Record<string, unknown>) {
    render(
        <ConnectionIdentifiers
            policy={{...policy, connections: createMock<Policy['connections']>(connections)}}
            connectionName={connectionName}
        />,
    );
}

describe('ConnectionIdentifiers', () => {
    beforeEach(() => {
        jest.replaceProperty(Platform, 'OS', 'android');
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it.each([
        [
            CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
            {intacct: {config: {credentials: {companyID: ' company-1 ', userID: 'sync-user', password: 'secret'}}}},
            ['common.companyID: company-1', 'common.userID: sync-user'],
            'secret',
        ],
        [
            CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
            {netsuite: {accountID: 'account-1', tokenSecret: 'secret'}},
            ['workspace.netsuite.tokenInput.formSteps.enterCredentials.formInputs.netSuiteAccountID: account-1'],
            'secret',
        ],
        [CONST.POLICY.CONNECTIONS.NAME.QBO, {quickbooksOnline: {config: {realmId: 'realm-1'}}}, ['common.companyID: realm-1'], undefined],
        [CONST.POLICY.CONNECTIONS.NAME.QBD, {quickbooksDesktop: {config: {credentials: {companyFileName: 'company.qbw'}}}}, ['workspace.qbd.companyFile: company.qbw'], undefined],
        [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL, {businessCentral: {config: {credentials: {environmentName: 'Production'}}}}, ['common.environmentName: Production'], undefined],
        [
            CONST.POLICY.CONNECTIONS.NAME.CERTINIA,
            {financialforce: {config: {credentials: {enterpriseUrl: 'https://example.salesforce.com'}}}},
            ['workspace.certinia.salesforceInstanceURL: https://example.salesforce.com'],
            undefined,
        ],
    ] as const)('shows only the non-secret identifiers of %s', (connectionName, connections, lines, secret) => {
        // Given a connection whose payload holds identifiers next to secrets
        // When the panel renders its identifiers
        renderIdentifiers(connectionName, connections);

        // Then each identifier shows as a trimmed "Label: value" line and secrets never show
        for (const line of lines) {
            expect(screen.getByText(line)).toBeOnTheScreen();
            expect(screen.getByText(line).props.accessibilityLabel).toBe('');
        }
        if (secret) {
            expect(screen.queryByText(secret, {exact: false})).not.toBeOnTheScreen();
        }
    });

    it('shows nothing for an integration without identifiers', () => {
        // Given a Xero connection, which has no identifier to show
        // When the panel renders its identifiers
        renderIdentifiers(CONST.POLICY.CONNECTIONS.NAME.XERO, {xero: {config: {}}});

        // Then nothing renders
        expect(screen.toJSON()).toBeNull();
    });

    it.each([undefined, null, '', '   '])('shows nothing when every identifier is blank (%s)', (value) => {
        // Given Intacct credentials without usable values, as sent to roles without accounting access
        // When the panel renders its identifiers
        renderIdentifiers(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, {intacct: {config: {credentials: {companyID: value, userID: value}}}});

        // Then no empty footer renders
        expect(screen.toJSON()).toBeNull();
    });

    it('shows the filled identifier when the other one is blank', () => {
        // Given Intacct credentials with a company ID but no user ID
        // When the panel renders its identifiers
        renderIdentifiers(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, {intacct: {config: {credentials: {companyID: 'company-1', userID: ' '}}}});

        // Then only the company ID line shows
        expect(screen.getByText('common.companyID: company-1')).toBeOnTheScreen();
        expect(screen.queryByText('common.userID', {exact: false})).not.toBeOnTheScreen();
    });

    it('keeps equal company and user IDs as two lines', () => {
        // Given two different Intacct fields with the same value
        // When the panel renders its identifiers
        renderIdentifiers(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, {intacct: {config: {credentials: {companyID: 'admin', userID: 'admin'}}}});

        // Then both lines show, since they describe different fields
        expect(screen.getByText('common.companyID: admin')).toBeOnTheScreen();
        expect(screen.getByText('common.userID: admin')).toBeOnTheScreen();
    });

    it('keeps identifier labels masked when an optional value appears and disappears', () => {
        // Given a mounted Intacct footer with a company ID and no user ID
        const renderPanel = (userID: string) => (
            <ConnectionIdentifiers
                policy={{...policy, connections: createMock<Policy['connections']>({intacct: {config: {credentials: {companyID: 'company-1', userID}}}})}}
                connectionName={CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT}
            />
        );
        const {rerender} = render(renderPanel(''));

        // When a user ID arrives without unmounting the footer
        rerender(renderPanel('sync-user'));

        // Then its text is visible but its Android accessibility label contains no identifier
        expect(screen.getByText('common.userID: sync-user').props.accessibilityLabel).toBe('');

        // When the optional value is cleared again
        rerender(renderPanel(''));

        // Then the user ID disappears and the remaining company ID stays masked
        expect(screen.queryByText('common.userID', {exact: false})).not.toBeOnTheScreen();
        expect(screen.getByText('common.companyID: company-1').props.accessibilityLabel).toBe('');
    });

    it('marks an unsaved QBO company change as pending', () => {
        // Given an offline company change that has not saved yet
        // When the panel renders its identifiers
        renderIdentifiers(CONST.POLICY.CONNECTIONS.NAME.QBO, {
            quickbooksOnline: {config: {realmId: 'new-company', pendingFields: {realmId: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}},
        });

        // Then the new company ID shows with its pending action, instead of as an already-saved value
        expect(screen.getByText('common.companyID: new-company')).toBeOnTheScreen();
        expect(screen.getByText(`pending:${CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}`)).toBeOnTheScreen();
    });
});
