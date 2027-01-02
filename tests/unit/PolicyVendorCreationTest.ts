import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {updateBusinessCentralCanCreateVendors} from '@libs/actions/connections/BusinessCentral';
import {updateNetSuiteCanCreateVendors} from '@libs/actions/connections/NetSuiteCommands';
import {createPolicyVendor, isOptimisticVendorID} from '@libs/actions/Policy/Vendor';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {translate} from '@libs/Localize';
import {canCreatePolicyVendor, findVendorByName, getVendorCreationIntegrationName} from '@libs/PolicyUtils';
import reconcileFailureDataWithServerErrors from '@libs/reconcileFailureDataWithServerErrors';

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

        it('returns true for workspace admins with Sage Intacct Credit Card export and canCreateVendors enabled', () => {
            // Given a workspace connected to Sage Intacct exporting company cards as Credit Card Charge with canCreateVendors enabled
            const basePolicy = createRandomPolicy(2);
            const intacctAdminPolicy: Policy = {
                ...basePolicy,
                id: 'policy2',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: {
                    intacct: createMock<Connections['intacct']>({
                        config: {
                            canCreateVendors: true,
                            export: {
                                nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE,
                            },
                        },
                    }),
                },
            };

            // When checking vendor creation eligibility and integration name
            // Then creation is allowed and resolves Sage Intacct as the display name
            expect(canCreatePolicyVendor(intacctAdminPolicy)).toBe(true);
            const mockTranslate: LocaleContextProps['translate'] = (path, ...parameters) => translate(CONST.LOCALES.EN, path, ...parameters);
            expect(getVendorCreationIntegrationName(intacctAdminPolicy, mockTranslate)).toBe(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.intacct);

            // Given Sage Intacct with Vendor Bill export mode instead of Credit Card Charge
            const vendorBillPolicy: Policy = {
                ...intacctAdminPolicy,
                connections: {
                    intacct: createMock<Connections['intacct']>({
                        config: {
                            canCreateVendors: true,
                            export: {
                                nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL,
                            },
                        },
                    }),
                },
            };

            // Then creation is blocked
            expect(canCreatePolicyVendor(vendorBillPolicy)).toBe(false);

            // Given a dual-connected workspace where QBO is active with canCreateVendors disabled and Intacct has it enabled
            const dualConnectedPolicy: Policy = {
                ...intacctAdminPolicy,
                connections: {
                    ...intacctAdminPolicy.connections,
                    quickbooksOnline: createMock<Connections['quickbooksOnline']>({
                        config: {
                            nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD,
                            canCreateVendors: false,
                        },
                    }),
                },
            };

            // Then creation stays blocked because the active QBO integration has creation disabled
            expect(canCreatePolicyVendor(dualConnectedPolicy)).toBe(false);
        });
        it('supports NetSuite OAuth2 credit card workspaces when canCreateVendors is enabled', () => {
            // Given a workspace connected to NetSuite over OAuth2 exporting company cards as credit card charge with canCreateVendors enabled
            const basePolicy = createRandomPolicy(2);
            const netsuiteAdminPolicy: Policy = {
                ...basePolicy,
                id: 'policy2',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: {
                    netsuite: createMock<Connections['netsuite']>({
                        verified: true,
                        config: {
                            authType: CONST.NETSUITE_CONFIG.AUTH_TYPE.OAUTH2,
                        },
                        options: {
                            config: {
                                nonreimbursableExpensesExportDestination: CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE,
                                canCreateVendors: true,
                            },
                        },
                    }),
                },
            };

            // When checking if an admin can create a vendor and resolving the integration name
            // Then creation is allowed and returns NetSuite
            expect(canCreatePolicyVendor(netsuiteAdminPolicy)).toBe(true);
            const mockTranslate: LocaleContextProps['translate'] = (path, ...parameters) => translate(CONST.LOCALES.EN, path, ...parameters);
            expect(getVendorCreationIntegrationName(netsuiteAdminPolicy, mockTranslate)).toBe(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite);

            // Given the NetSuite toggle is turned off
            const disabledNetSuitePolicy: Policy = {
                ...netsuiteAdminPolicy,
                connections: {
                    netsuite: createMock<Connections['netsuite']>({
                        verified: true,
                        config: {
                            authType: CONST.NETSUITE_CONFIG.AUTH_TYPE.OAUTH2,
                        },
                        options: {
                            config: {
                                nonreimbursableExpensesExportDestination: CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE,
                                canCreateVendors: false,
                            },
                        },
                    }),
                },
            };

            // Then creation is not allowed
            expect(canCreatePolicyVendor(disabledNetSuitePolicy)).toBe(false);
        });

        it('returns true for configured Business Central admins only when canCreateVendors is enabled', () => {
            // Given a configured Business Central workspace with canCreateVendors enabled
            const basePolicy = createRandomPolicy(3);
            const businessCentralAdminPolicy: Policy = {
                ...basePolicy,
                id: 'policy3',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: {
                    businessCentral: createMock<Connections['businessCentral']>({
                        config: {
                            isConfigured: true,
                            canCreateVendors: true,
                        },
                    }),
                },
            };

            // When checking if an admin can create a vendor and resolving the integration name
            // Then creation is allowed and returns Dynamics 365 Business Central
            expect(canCreatePolicyVendor(businessCentralAdminPolicy)).toBe(true);
            const mockTranslate: LocaleContextProps['translate'] = (path, ...parameters) => translate(CONST.LOCALES.EN, path, ...parameters);
            expect(getVendorCreationIntegrationName(businessCentralAdminPolicy, mockTranslate)).toBe(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.businessCentral);

            // Given the Business Central toggle is turned off
            const disabledBusinessCentralPolicy: Policy = {
                ...businessCentralAdminPolicy,
                connections: {
                    businessCentral: createMock<Connections['businessCentral']>({
                        config: {
                            isConfigured: true,
                            canCreateVendors: false,
                        },
                    }),
                },
            };

            // Then creation is not allowed
            expect(canCreatePolicyVendor(disabledBusinessCentralPolicy)).toBe(false);

            // Given the Business Central connection is not configured
            const unconfiguredBusinessCentralPolicy: Policy = {
                ...businessCentralAdminPolicy,
                connections: {
                    businessCentral: createMock<Connections['businessCentral']>({
                        config: {
                            isConfigured: false,
                            canCreateVendors: true,
                        },
                    }),
                },
            };

            // Then creation is not allowed
            expect(canCreatePolicyVendor(unconfiguredBusinessCentralPolicy)).toBe(false);
        });

        it('writes UpdateBusinessCentralCanCreateVendors with optimistic, success, and failure Onyx payloads', () => {
            // Given a Business Central policy ID
            // When the admin enables Create Dynamics 365 Business Central vendors
            updateBusinessCentralCanCreateVendors('policy3', true, false);

            // Then API.write is called with UpdateBusinessCentralCanCreateVendors and the expected optimistic/success/failure payloads
            expect(writeSpy).toHaveBeenCalledTimes(1);
            const [command, params, onyxData] = writeSpy.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.UPDATE_BUSINESS_CENTRAL_CAN_CREATE_VENDORS);
            expect(params).toEqual({policyID: 'policy3', enabled: true});

            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}policy3`;
            expect(onyxData?.optimisticData).toMatchObject([
                {
                    key: policyKey,
                    value: {
                        connections: {
                            businessCentral: {
                                config: {
                                    canCreateVendors: true,
                                    pendingFields: {canCreateVendors: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                    errorFields: {canCreateVendors: null},
                                },
                            },
                        },
                    },
                },
            ]);
            expect(onyxData?.successData).toMatchObject([
                {
                    key: policyKey,
                    value: {
                        connections: {
                            businessCentral: {
                                config: {
                                    pendingFields: {canCreateVendors: null},
                                },
                            },
                        },
                    },
                },
            ]);
            expect(onyxData?.failureData).toMatchObject([
                {
                    key: policyKey,
                    value: {
                        connections: {
                            businessCentral: {
                                config: {
                                    canCreateVendors: false,
                                    pendingFields: {canCreateVendors: null},
                                },
                            },
                        },
                    },
                },
            ]);
        });

        it('writes UpdateNetSuiteCanCreateVendors with optimistic, success, and failure Onyx payloads', () => {
            // Given a NetSuite policy ID
            // When the admin enables Create NetSuite vendors
            updateNetSuiteCanCreateVendors('policy2', true);

            // Then API.write is called with UpdateNetSuiteCanCreateVendors and the expected optimistic/success/failure payloads
            expect(writeSpy).toHaveBeenCalledTimes(1);
            const [command, params, onyxData] = writeSpy.mock.calls.at(0) ?? [];
            expect(command).toBe(WRITE_COMMANDS.UPDATE_NETSUITE_CAN_CREATE_VENDORS);
            expect(params).toEqual({policyID: 'policy2', enabled: true});

            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}policy2`;
            expect(onyxData?.optimisticData).toMatchObject([
                {
                    key: policyKey,
                    value: {
                        connections: {
                            netsuite: {
                                options: {
                                    config: {
                                        canCreateVendors: true,
                                        pendingFields: {canCreateVendors: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                        errorFields: {canCreateVendors: null},
                                    },
                                },
                            },
                        },
                    },
                },
            ]);
            expect(onyxData?.successData).toMatchObject([
                {
                    key: policyKey,
                    value: {
                        connections: {
                            netsuite: {
                                options: {
                                    config: {
                                        pendingFields: {canCreateVendors: null},
                                        errorFields: {canCreateVendors: null},
                                    },
                                },
                            },
                        },
                    },
                },
            ]);
            expect(onyxData?.failureData).toMatchObject([
                {
                    key: policyKey,
                    value: {
                        connections: {
                            netsuite: {
                                options: {
                                    config: {
                                        canCreateVendors: false,
                                        pendingFields: {canCreateVendors: null},
                                    },
                                },
                            },
                        },
                    },
                },
            ]);
            expect(JSON.stringify(onyxData?.failureData)).toContain('"errorFields":{"canCreateVendors":{');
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

        it('sets optimistic vendor origin to intacct for Sage Intacct policies', () => {
            // Given a workspace connected to Sage Intacct with Credit Card Charge export
            const basePolicy = createRandomPolicy(3);
            const intacctPolicy: Policy = {
                ...basePolicy,
                id: 'policy-intacct',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: {
                    intacct: createMock<Connections['intacct']>({
                        config: {
                            canCreateVendors: true,
                            export: {
                                nonReimbursable: CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE,
                            },
                        },
                    }),
                },
            };

            // When creating a new vendor on that workspace
            createPolicyVendor({
                policyID: 'policy-intacct',
                vendorName: 'Test Courier',
                failureMessage: 'Failed to create vendor',
                policy: intacctPolicy,
            });

            // Then the optimistic vendor entry uses intacct as its origin
            const onyxData = writeSpy.mock.calls.at(0)?.[2];
            const vendorUpdate = onyxData?.optimisticData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.POLICY_VENDORS}policy-intacct`);
            const optimisticVendors = vendorUpdate?.value && typeof vendorUpdate.value === 'object' ? Object.values(vendorUpdate.value) : [];
            expect(optimisticVendors).toContainEqual(
                expect.objectContaining({
                    name: 'Test Courier',
                    origin: CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
                }),
            );
        });

        it('replaces generic failureData messages with the API rejection message on CreatePolicyVendor failure', () => {
            // Given a CreatePolicyVendor request with both a policyVendors failure row and a transaction Vendor error field
            const transaction = createRandomTransaction(2);
            createPolicyVendor({
                policyID: 'policy-intacct',
                vendorName: 'Acme Supply',
                failureMessage: 'We could not create "Acme Supply" in Sage Intacct.',
                transactionID: transaction.transactionID,
                transaction,
            });
            const failureData = writeSpy.mock.calls.at(0)?.[2]?.failureData ?? [];
            const serverRejection = 'We couldn\'t create "Acme Supply" in Sage Intacct: Turn on automatic vendor numbering in Sage Intacct to create vendors from Expensify.';

            // When reconciling failureData with a server rejection message
            const reconciledWithServerMessage = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.CREATE_POLICY_VENDOR, failureData, undefined, serverRejection);

            // Then both the optimistic vendor row and the transaction Vendor error field show the server rejection message
            const serialized = JSON.stringify(reconciledWithServerMessage);
            expect(serialized).toContain(JSON.stringify(serverRejection));
            expect(serialized).not.toContain(JSON.stringify('We could not create "Acme Supply" in Sage Intacct.'));

            // When reconciling failureData with no server message
            const reconciledWithoutServerMessage = reconcileFailureDataWithServerErrors(WRITE_COMMANDS.CREATE_POLICY_VENDOR, failureData, undefined, '   ');

            // Then the localized generic fallback message is preserved
            expect(reconciledWithoutServerMessage).toEqual(failureData);
        });
    });
});
