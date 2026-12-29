import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {updateXeroCanCreateVendors} from '@libs/actions/connections/Xero';
import {createPolicyVendor, isOptimisticVendorID} from '@libs/actions/Policy/Vendor';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {translate} from '@libs/Localize';
import {canCreatePolicyVendor, findVendorByName, getVendorCreationIntegrationName} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyVendors, Transaction} from '@src/types/onyx';
import type {Connections} from '@src/types/onyx/Policy';

import createRandomPolicy from '../utils/collections/policies';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';

type APIWrite = typeof API.write;

describe('Policy vendor creation', () => {
    let writeSpy: jest.SpyInstance<ReturnType<APIWrite>, Parameters<APIWrite>>;

    beforeEach(() => {
        writeSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
    });

    afterEach(() => {
        writeSpy.mockRestore();
    });

    describe('canCreatePolicyVendor', () => {
        it('returns true only for workspace admins with QBO card export and canCreateVendors enabled', () => {
            // Given a workspace connected to QBO exporting company cards as credit card with canCreateVendors enabled
            const basePolicy = createRandomPolicy(1);
            const adminPolicy: Policy = {
                ...basePolicy,
                id: 'policy1',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: {
                    quickbooksOnline: createMock<Connections['quickbooksOnline']>({
                        config: {
                            nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                            canCreateVendors: true,
                        },
                    }),
                },
            };

            // When checking if an admin can create a vendor
            // Then it returns true
            expect(canCreatePolicyVendor(adminPolicy)).toBe(true);

            // Given the same workspace with canCreateVendors turned off
            const disabledPolicy: Policy = {
                ...adminPolicy,
                connections: {
                    quickbooksOnline: createMock<Connections['quickbooksOnline']>({
                        config: {
                            nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                            canCreateVendors: false,
                        },
                    }),
                },
            };

            // Then it returns false
            expect(canCreatePolicyVendor(disabledPolicy)).toBe(false);

            // Given a non-admin member on an enabled workspace
            const memberPolicy: Policy = {
                ...adminPolicy,
                role: CONST.POLICY.ROLE.USER,
            };

            // Then it returns false
            expect(canCreatePolicyVendor(memberPolicy)).toBe(false);
        });

        it('supports configured Xero workspaces when canCreateVendors is enabled', () => {
            // Given a workspace connected to Xero with isConfigured and canCreateVendors enabled
            const basePolicy = createRandomPolicy(3);
            const xeroAdminPolicy: Policy = {
                ...basePolicy,
                id: 'policy3',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: {
                    xero: createMock<Connections['xero']>({
                        config: {
                            isConfigured: true,
                            canCreateVendors: true,
                        },
                    }),
                },
            };

            // When checking if an admin can create a vendor and resolving the integration name
            // Then creation is allowed and returns Xero
            expect(canCreatePolicyVendor(xeroAdminPolicy)).toBe(true);
            const mockTranslate: LocaleContextProps['translate'] = (path, ...parameters) => translate(CONST.LOCALES.EN, path, ...parameters);
            expect(getVendorCreationIntegrationName(xeroAdminPolicy, mockTranslate)).toBe(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.xero);

            // Given the Xero toggle is turned off
            const disabledXeroPolicy: Policy = {
                ...xeroAdminPolicy,
                connections: {
                    xero: createMock<Connections['xero']>({
                        config: {
                            isConfigured: true,
                            canCreateVendors: false,
                        },
                    }),
                },
            };

            // Then creation is not allowed
            expect(canCreatePolicyVendor(disabledXeroPolicy)).toBe(false);
        });

        it('writes UpdateXeroCanCreateVendors when toggling Xero vendor creation', () => {
            // Given a Xero policy ID
            // When the admin enables Create Xero vendors
            updateXeroCanCreateVendors('policy3', true, false);

            // Then API.write is called with UpdateXeroCanCreateVendors and settingValue "true"
            expect(writeSpy).toHaveBeenCalledTimes(1);
            const [command, params, onyxData] = writeSpy.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.UPDATE_XERO_CAN_CREATE_VENDORS);
            expect(params).toEqual({
                policyID: 'policy3',
                settingValue: 'true',
                idempotencyKey: CONST.XERO_CONFIG.CAN_CREATE_VENDORS,
            });
            expect(Array.isArray(onyxData?.optimisticData)).toBe(true);
            expect(Array.isArray(onyxData?.successData)).toBe(true);
            expect(Array.isArray(onyxData?.failureData)).toBe(true);
        });
    });

    describe('findVendorByName', () => {
        it('matches enabled and disabled vendors ignoring case and surrounding whitespace', () => {
            // Given a vendor collection containing enabled and disabled vendors
            const vendors: PolicyVendors = {
                v1: {externalID: 'v1', name: 'Test Courier', enabled: true, origin: CONST.POLICY.CONNECTIONS.NAME.QBO},
                v2: {externalID: 'v2', name: 'Acme Supply', enabled: false, origin: CONST.POLICY.CONNECTIONS.NAME.QBO},
            };

            // When searching with different casing and extra whitespace
            // Then both enabled and disabled vendors are found
            expect(findVendorByName(vendors, '  test courier  ')?.externalID).toBe('v1');
            expect(findVendorByName(vendors, 'ACME SUPPLY')?.externalID).toBe('v2');
            expect(findVendorByName(vendors, 'Missing Vendor')).toBeUndefined();
            expect(findVendorByName(vendors, '   ')).toBeUndefined();
        });
    });

    describe('createPolicyVendor', () => {
        it('writes optimistic vendor and transaction assignment for saved expenses and restores previous vendor on failure', () => {
            // Given an existing expense with a previous vendor
            const previousVendor = {externalID: 'old-1', name: 'Old Vendor', wasManuallySet: true};
            const baseTransaction = createRandomTransaction(1);
            const transaction: Transaction = {
                ...baseTransaction,
                transactionID: 'txn-1',
                comment: {
                    ...baseTransaction.comment,
                    vendor: previousVendor,
                },
            };

            // When creating a new vendor from the expense picker
            createPolicyVendor({
                policyID: 'policy1',
                vendorName: '  New Vendor  ',
                failureMessage: 'Failed to create vendor',
                transactionID: 'txn-1',
                transaction,
            });

            // Then API.write is called with trimmed vendorName, transactionID, and failure rollback to previousVendor
            expect(writeSpy).toHaveBeenCalledTimes(1);
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.CREATE_POLICY_VENDOR,
                expect.objectContaining({
                    policyID: 'policy1',
                    vendorName: 'New Vendor',
                    transactionID: 'txn-1',
                }),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.POLICY_VENDORS}policy1`,
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}txn-1`,
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}txn-1`,
                            value: expect.objectContaining({
                                comment: {
                                    vendor: previousVendor,
                                },
                            }),
                        }),
                    ]),
                }),
            );
            expect(isOptimisticVendorID('optimistic_vendor_123')).toBe(true);
            expect(isOptimisticVendorID('123')).toBe(false);
        });

        it('updates TRANSACTION_DRAFT without sending transactionID when creating a vendor for a draft expense', () => {
            // Given a draft expense in the CREATE flow
            // When creating a new vendor for the draft
            createPolicyVendor({
                policyID: 'policy1',
                vendorName: 'Draft Vendor',
                failureMessage: 'Failed to create vendor',
                transactionID: 'draft-1',
                isDraft: true,
            });

            // Then transactionID is omitted from the API params and TRANSACTION_DRAFT is updated optimistically
            expect(writeSpy).toHaveBeenCalledTimes(1);
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.CREATE_POLICY_VENDOR,
                {
                    policyID: 'policy1',
                    vendorName: 'Draft Vendor',
                },
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}draft-1`,
                        }),
                    ]),
                }),
            );
        });
    });
});
