import {createPolicyVendor, isOptimisticVendorID} from '@libs/actions/Policy/Vendor';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {canCreatePolicyVendor, findVendorByName} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyVendors, Transaction} from '@src/types/onyx';

jest.mock('@libs/API', () => ({
    write: jest.fn(),
    read: jest.fn(),
}));

const writeMock = API.write as jest.Mock;

describe('Policy vendor creation', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('canCreatePolicyVendor', () => {
        it('returns true only for workspace admins with QBO card export and canCreateVendors enabled', () => {
            // Given a workspace connected to QBO exporting company cards as credit card with canCreateVendors enabled
            const adminPolicy = {
                id: 'policy1',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: {
                    quickbooksOnline: {
                        config: {
                            nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                            canCreateVendors: true,
                        },
                    },
                },
            } as unknown as Policy;

            // When checking if an admin can create a vendor
            // Then it returns true
            expect(canCreatePolicyVendor(adminPolicy)).toBe(true);

            // Given the same workspace with canCreateVendors turned off
            const disabledPolicy = {
                ...adminPolicy,
                connections: {
                    quickbooksOnline: {
                        config: {
                            nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                            canCreateVendors: false,
                        },
                    },
                },
            } as unknown as Policy;

            // Then it returns false
            expect(canCreatePolicyVendor(disabledPolicy)).toBe(false);

            // Given a non-admin member on an enabled workspace
            const memberPolicy = {
                ...adminPolicy,
                role: CONST.POLICY.ROLE.USER,
            } as unknown as Policy;

            // Then it returns false
            expect(canCreatePolicyVendor(memberPolicy)).toBe(false);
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
            const transaction = {
                transactionID: 'txn-1',
                comment: {vendor: previousVendor},
            } as unknown as Transaction;

            // When creating a new vendor from the expense picker
            createPolicyVendor({
                policyID: 'policy1',
                vendorName: '  New Vendor  ',
                failureMessage: 'Failed to create vendor',
                transactionID: 'txn-1',
                transaction,
            });

            // Then API.write is called with trimmed vendorName and transactionID
            expect(writeMock).toHaveBeenCalledTimes(1);
            const [command, params, onyxData] = writeMock.mock.calls[0] as [
                string,
                Record<string, unknown>,
                {optimisticData: Array<{key: string; value: Record<string, unknown>}>; failureData: Array<{key: string; value: Record<string, unknown>}>},
            ];
            expect(command).toBe(WRITE_COMMANDS.CREATE_POLICY_VENDOR);
            expect(params.policyID).toBe('policy1');
            expect(params.vendorName).toBe('New Vendor');
            expect(params.transactionID).toBe('txn-1');

            const optimisticPolicyVendorsUpdate = onyxData.optimisticData.find((update) => update.key === `${ONYXKEYS.COLLECTION.POLICY_VENDORS}policy1`);
            const optimisticVendorID = Object.keys(optimisticPolicyVendorsUpdate?.value ?? {})[0];
            expect(isOptimisticVendorID(optimisticVendorID)).toBe(true);

            const failureTransactionUpdate = onyxData.failureData.find((update) => update.key === `${ONYXKEYS.COLLECTION.TRANSACTION}txn-1`);
            expect((failureTransactionUpdate?.value.comment as {vendor: unknown})?.vendor).toEqual(previousVendor);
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
            expect(writeMock).toHaveBeenCalledTimes(1);
            const [, params, onyxData] = writeMock.mock.calls[0] as [string, Record<string, unknown>, {optimisticData: Array<{key: string}>}];
            expect(params.transactionID).toBeUndefined();
            expect(onyxData.optimisticData.some((update) => update.key === `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}draft-1`)).toBe(true);
        });
    });
});
