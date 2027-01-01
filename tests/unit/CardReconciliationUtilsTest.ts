import {
    canChangeReconciliationLiabilityAccount,
    didLastReconciliationSyncFail,
    getConnectionLiabilityAccountsForReconciliation,
    getWaitingSettlementsCount,
    isLiabilityAccountPickerConnection,
} from '@libs/CardReconciliationUtils';

import CONST from '@src/CONST';
import type {Connections} from '@src/types/onyx/Policy';

import createMock from '../utils/createMock';

describe('CardReconciliationUtils', () => {
    describe('isLiabilityAccountPickerConnection', () => {
        it('returns true only for QuickBooks Online, Xero, and NetSuite', () => {
            // Given connection names supported and unsupported by the liability account picker
            // When checking each connection name
            // Then only QBO, Xero, and NetSuite are enabled
            expect(isLiabilityAccountPickerConnection(CONST.POLICY.CONNECTIONS.NAME.QBO)).toBe(true);
            expect(isLiabilityAccountPickerConnection(CONST.POLICY.CONNECTIONS.NAME.XERO)).toBe(true);
            expect(isLiabilityAccountPickerConnection(CONST.POLICY.CONNECTIONS.NAME.NETSUITE)).toBe(true);
            expect(isLiabilityAccountPickerConnection(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT)).toBe(false);
            expect(isLiabilityAccountPickerConnection(undefined)).toBe(false);
        });
    });

    describe('getConnectionLiabilityAccountsForReconciliation', () => {
        it('returns only USD credit card accounts for QuickBooks Online', () => {
            // Given QuickBooks Online credit card accounts in USD and GBP
            const connections = createMock<Connections>({
                quickbooksOnline: {
                    data: {
                        creditCards: [
                            {id: '1', name: '2105 Expensify Card', currency: 'USD'},
                            {id: '2', name: 'UK Credit Card', currency: 'GBP'},
                            {id: '3', name: 'Default Currency Card', currency: ''},
                        ],
                    },
                },
            });

            // When resolving eligible liability accounts
            const accounts = getConnectionLiabilityAccountsForReconciliation(connections, CONST.POLICY.CONNECTIONS.NAME.QBO);

            // Then only USD or currency-unspecified credit card accounts are returned
            expect(accounts).toEqual([
                {id: '1', name: '2105 Expensify Card'},
                {id: '3', name: 'Default Currency Card'},
            ]);
        });

        it('returns only USD bank accounts for Xero', () => {
            // Given Xero bank accounts in USD and EUR
            const connections = createMock<Connections>({
                xero: {
                    data: {
                        bankAccounts: [
                            {id: 'x1', name: 'USD Checking', currency: 'USD'},
                            {id: 'x2', name: 'EUR Checking', currency: 'EUR'},
                        ],
                    },
                },
            });

            // When resolving eligible liability accounts
            const accounts = getConnectionLiabilityAccountsForReconciliation(connections, CONST.POLICY.CONNECTIONS.NAME.XERO);

            // Then only USD bank accounts are returned
            expect(accounts).toEqual([{id: 'x1', name: 'USD Checking'}]);
        });

        it('returns only credit card and other current liability USD accounts for NetSuite', () => {
            // Given NetSuite payable accounts across bank, credit card, other current liability, and non-USD currencies
            const connections = createMock<Connections>({
                netsuite: {
                    options: {
                        data: {
                            payableList: [
                                {id: 'n1', name: 'Corporate Card', type: CONST.NETSUITE_ACCOUNT_TYPE.CREDIT_CARD},
                                {id: 'n2', name: 'Card Liability', type: CONST.NETSUITE_ACCOUNT_TYPE.OTHER_CURRENT_LIABILITY, currency: 'USD'},
                                {id: 'n3', name: 'CAD Liability', type: CONST.NETSUITE_ACCOUNT_TYPE.OTHER_CURRENT_LIABILITY, currency: 'CAD'},
                                {id: 'n4', name: 'Operating Bank', type: CONST.NETSUITE_ACCOUNT_TYPE.BANK},
                            ],
                        },
                    },
                },
            });

            // When resolving eligible liability accounts
            const accounts = getConnectionLiabilityAccountsForReconciliation(connections, CONST.POLICY.CONNECTIONS.NAME.NETSUITE);

            // Then only USD credit card and other current liability accounts are returned
            expect(accounts).toEqual([
                {id: 'n1', name: 'Corporate Card'},
                {id: 'n2', name: 'Card Liability'},
            ]);
        });
    });

    describe('waiting settlements and sync failure guards', () => {
        it('blocks account changes while settlements wait and last sync succeeded', () => {
            // Given a QBO connection with 3 waiting card settlements and a healthy last sync
            const connections = createMock<Connections>({
                quickbooksOnline: {
                    data: {
                        pendingSettlementCounts: {card: 3},
                    },
                    lastSync: {
                        isSuccessful: true,
                    },
                },
            });

            // When checking waiting count and change eligibility
            // Then the change is blocked until Sync now posts the waiting settlements
            expect(getWaitingSettlementsCount(connections, CONST.POLICY.CONNECTIONS.NAME.QBO)).toBe(3);
            expect(didLastReconciliationSyncFail(connections, CONST.POLICY.CONNECTIONS.NAME.QBO)).toBe(false);
            expect(canChangeReconciliationLiabilityAccount(connections, CONST.POLICY.CONNECTIONS.NAME.QBO)).toBe(false);
        });

        it('allows account changes when waiting settlements exist but last sync failed', () => {
            // Given a Xero connection with waiting settlements and a failed last sync
            const connections = createMock<Connections>({
                xero: {
                    data: {
                        pendingSettlementCount: 2,
                    },
                    lastSync: {
                        isSuccessful: false,
                        errorMessage: 'Account is inactive',
                    },
                },
            });

            // When checking change eligibility
            // Then the admin is allowed to change the account so they are not stuck on an inactive account
            expect(getWaitingSettlementsCount(connections, CONST.POLICY.CONNECTIONS.NAME.XERO)).toBe(2);
            expect(didLastReconciliationSyncFail(connections, CONST.POLICY.CONNECTIONS.NAME.XERO)).toBe(true);
            expect(canChangeReconciliationLiabilityAccount(connections, CONST.POLICY.CONNECTIONS.NAME.XERO)).toBe(true);
        });

        it('allows account changes when no settlements are waiting', () => {
            // Given a NetSuite connection with zero waiting settlements
            const connections = createMock<Connections>({
                netsuite: {
                    data: {
                        pendingSettlementCounts: {card: 0},
                    },
                    lastSync: {
                        isSuccessful: true,
                    },
                },
            });

            // When checking change eligibility
            // Then the change is allowed
            expect(getWaitingSettlementsCount(connections, CONST.POLICY.CONNECTIONS.NAME.NETSUITE)).toBe(0);
            expect(canChangeReconciliationLiabilityAccount(connections, CONST.POLICY.CONNECTIONS.NAME.NETSUITE)).toBe(true);
        });
    });
});
