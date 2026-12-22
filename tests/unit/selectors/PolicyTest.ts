import CONST from '@src/CONST';
import type {MergeATSProviderSlug} from '@src/CONST/MERGE_ATS_PROVIDERS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {FullPolicySnapshot, Policy, PolicyReportField} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {
    createPolicyViolationVisibilitySelector,
    isCollectingDepositAccountsSelector,
    createIsInternationalCountrySelector,
    activeAdminPoliciesSelector,
    adminPoliciesConnectedToQBDSelector,
    canEditAnyWorkspaceSettingsSelector,
    createHasAdminPolicyWithXeroConnectionSelector,
    createHasWorkspaceToSubmitToSelector,
    createOwnedPaidPoliciesCountsSelector,
    createTimeSensitiveAdminPoliciesSelector,
    fullPolicySnapshotLastModifiedByPolicyIDSelector,
    hasOnlyPersonalPoliciesSelector,
    hasReusablePoliciesConnectedToSelector,
    reportFieldColumnNamesSelector,
    reusablePoliciesConnectedToSelector,
} from '@selectors/Policy';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';

const OWNER_ACCOUNT_ID = 1;

describe('createOwnedPaidPoliciesCountsSelector', () => {
    it('returns zero counts when there are no policies', () => {
        const selector = createOwnedPaidPoliciesCountsSelector(OWNER_ACCOUNT_ID);
        expect(selector({})).toEqual({total: 0, active: 0});
    });

    it('returns zero counts when policies are undefined', () => {
        const selector = createOwnedPaidPoliciesCountsSelector(OWNER_ACCOUNT_ID);
        expect(selector(undefined)).toEqual({total: 0, active: 0});
    });

    it('returns zero counts when currentUserAccountID is undefined', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.TEAM)},
        };
        const selector = createOwnedPaidPoliciesCountsSelector(undefined);
        expect(selector(policies)).toEqual({total: 0, active: 0});
    });

    it('counts only paid policies owned by the user', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.TEAM), pendingAction: null},
            policy2: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.CORPORATE), pendingAction: null},
            policy3: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.PERSONAL), pendingAction: null},
            policy4: {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), pendingAction: null},
        };
        const selector = createOwnedPaidPoliciesCountsSelector(OWNER_ACCOUNT_ID);
        expect(selector(policies)).toEqual({total: 2, active: 2});
    });

    it('excludes policies pending deletion from active count but includes them in total', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.TEAM), pendingAction: null},
            policy2: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.CORPORATE), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        };
        const selector = createOwnedPaidPoliciesCountsSelector(OWNER_ACCOUNT_ID);
        expect(selector(policies)).toEqual({total: 2, active: 1});
    });

    it('excludes archived policies from both counts', () => {
        // Given an owned paid workspace and an archived owned paid workspace
        const policies: OnyxCollection<Policy> = {
            policy1: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.TEAM), pendingAction: null},
            policy2: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.CORPORATE), pendingAction: null, archivedDate: '2026-09-24 11:29:34.000'},
        };

        // When the counts are selected
        const selector = createOwnedPaidPoliciesCountsSelector(OWNER_ACCOUNT_ID);

        // Then the archived workspace is ignored, so the remaining one is still counted as the user's last paid workspace
        expect(selector(policies)).toEqual({total: 1, active: 1});
    });

    it('excludes archived policies but keeps pending deletion in the total count', () => {
        // Given an active, a pending delete and an archived owned paid workspace
        const policies: OnyxCollection<Policy> = {
            policy1: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.TEAM), pendingAction: null},
            policy2: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.CORPORATE), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            policy3: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.CORPORATE), pendingAction: null, archivedDate: '2026-09-24 11:29:34.000'},
        };

        // When the counts are selected
        const selector = createOwnedPaidPoliciesCountsSelector(OWNER_ACCOUNT_ID);

        // Then only the archived workspace drops out of the total, while the pending delete one is still excluded from the active count
        expect(selector(policies)).toEqual({total: 2, active: 1});
    });

    it('excludes a policy that is being archived optimistically', () => {
        // Given an owned paid workspace and another one mid-archive, which `archivePolicy` marks with `archivedDate` and a pending UPDATE rather than a pending DELETE
        const policies: OnyxCollection<Policy> = {
            policy1: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.TEAM), pendingAction: null},
            policy2: {
                ...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.CORPORATE),
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                archivedDate: '2026-09-24 11:29:34.000',
            },
        };

        // When the counts are selected
        const selector = createOwnedPaidPoliciesCountsSelector(OWNER_ACCOUNT_ID);

        // Then the workspace being archived is already excluded, so the pending UPDATE does not keep it in the counts
        expect(selector(policies)).toEqual({total: 1, active: 1});
    });

    it('returns zero active when all owned paid policies are pending deletion', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.TEAM), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            policy2: {...createRandomPolicy(OWNER_ACCOUNT_ID, CONST.POLICY.TYPE.CORPORATE), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        };
        const selector = createOwnedPaidPoliciesCountsSelector(OWNER_ACCOUNT_ID);
        expect(selector(policies)).toEqual({total: 2, active: 0});
    });
});

const TEST_LOGIN = 'admin@expensify.com';

function buildSelectorPolicy(id: number, overrides: Partial<Policy>): Policy {
    return {
        ...createRandomPolicy(id, CONST.POLICY.TYPE.TEAM),
        pendingAction: undefined,
        ...overrides,
    };
}

function buildNetSuitePolicy(id: number, overrides: Partial<Policy> = {}): Policy {
    return buildSelectorPolicy(id, {
        role: CONST.POLICY.ROLE.ADMIN,
        connections: createMock<Policy['connections']>({
            netsuite: {
                verified: true,
                lastSync: {
                    isSuccessful: true,
                },
            },
        }),
        ...overrides,
    });
}

function buildSageIntacctPolicy(id: number, overrides: Partial<Policy> = {}): Policy {
    return buildSelectorPolicy(id, {
        role: CONST.POLICY.ROLE.ADMIN,
        connections: createMock<Policy['connections']>({
            intacct: {
                lastSync: {
                    isConnected: true,
                    isSuccessful: true,
                },
            },
        }),
        ...overrides,
    });
}

describe('activeAdminPoliciesSelector', () => {
    it('returns only policies where the user is admin', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {name: 'Admin Policy', role: CONST.POLICY.ROLE.ADMIN}),
            policy2: buildSelectorPolicy(2, {name: 'User Policy', role: CONST.POLICY.ROLE.USER}),
        };

        const result = activeAdminPoliciesSelector(policies, TEST_LOGIN);
        expect(result).toHaveLength(1);
        expect(result.at(0)?.name).toBe('Admin Policy');
    });

    it('excludes personal policies', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {name: 'Personal Policy', role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.PERSONAL}),
            policy2: buildSelectorPolicy(2, {name: 'Team Policy', role: CONST.POLICY.ROLE.ADMIN}),
        };

        const result = activeAdminPoliciesSelector(policies, TEST_LOGIN);
        expect(result).toHaveLength(1);
        expect(result.at(0)?.name).toBe('Team Policy');
    });

    it('excludes policies with pendingAction DELETE', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {name: 'Active Policy', role: CONST.POLICY.ROLE.ADMIN}),
            policy2: buildSelectorPolicy(2, {name: 'Deleted Policy', role: CONST.POLICY.ROLE.ADMIN, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
        };

        const result = activeAdminPoliciesSelector(policies, TEST_LOGIN);
        expect(result).toHaveLength(1);
        expect(result.at(0)?.name).toBe('Active Policy');
    });

    it('returns empty array for empty collection', () => {
        expect(activeAdminPoliciesSelector({}, TEST_LOGIN)).toEqual([]);
    });

    it('excludes policies where user has no role', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {name: 'No Role Policy', role: undefined}),
        };

        const result = activeAdminPoliciesSelector(policies, TEST_LOGIN);
        expect(result).toHaveLength(0);
    });
});

describe('createHasAdminPolicyWithXeroConnectionSelector', () => {
    const xeroConnections = createMock<Policy['connections']>({xero: {lastSync: {isSuccessful: true}}});

    it('returns true when an administered workspace has a Xero connection', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {role: CONST.POLICY.ROLE.ADMIN, connections: xeroConnections}),
        };

        expect(createHasAdminPolicyWithXeroConnectionSelector(TEST_LOGIN)(policies)).toBe(true);
    });

    it('returns false when the Xero-connected workspace is not administered by the user', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {role: CONST.POLICY.ROLE.USER, connections: xeroConnections}),
        };

        expect(createHasAdminPolicyWithXeroConnectionSelector(TEST_LOGIN)(policies)).toBe(false);
    });

    it('returns false when no workspace has a Xero connection', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {role: CONST.POLICY.ROLE.ADMIN, connections: undefined}),
        };

        expect(createHasAdminPolicyWithXeroConnectionSelector(TEST_LOGIN)(policies)).toBe(false);
    });
});

describe('createTimeSensitiveAdminPoliciesSelector', () => {
    const brokenXero = createMock<Policy['connections']>({xero: {lastSync: {isSuccessful: false, errorDate: '2026-08-01'}}});

    it('narrows each administered workspace to the fields the widgets read', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {id: 'policy1', role: CONST.POLICY.ROLE.ADMIN, connections: undefined}),
        };

        expect(Object.keys(createTimeSensitiveAdminPoliciesSelector(TEST_LOGIN, undefined)(policies).policies.at(0) ?? {}).sort()).toEqual(['achAccount', 'id', 'name', 'policyAccountID']);
    });

    it('reports the connection in an error state', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {id: 'policy1', name: 'Broken Xero', role: CONST.POLICY.ROLE.ADMIN, connections: brokenXero}),
        };

        expect(createTimeSensitiveAdminPoliciesSelector(TEST_LOGIN, undefined)(policies).brokenConnections).toEqual([
            {policyID: 'policy1', policyName: 'Broken Xero', connectionName: CONST.POLICY.CONNECTIONS.NAME.XERO, integrationName: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.xero},
        ]);
    });

    it.each([
        {config: {integration: 'greenhouse' as const}, integrationName: 'Greenhouse'},
        {config: {integration: 'ashby' as const}, integrationName: 'Ashby'},
        {config: undefined, integrationName: 'Merge ATS'},
        {config: {}, integrationName: 'Merge ATS'},
        // Simulate a server slug that is not yet included in the client's provider list
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This fixture deliberately exercises an unknown slug outside the client type.
        {config: {integration: 'unknown-provider' as MergeATSProviderSlug}, integrationName: 'Merge ATS'},
    ])('names a broken Merge ATS connection $integrationName with config $config', ({config, integrationName}) => {
        // Given a failed ATS connection whose provider may be known, absent, or unrecognized
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {
                id: 'policy1',
                name: 'Broken ATS',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: createMock<Policy['connections']>({
                    [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: {lastSync: {isSuccessful: false, errorDate: '2026-08-01'}, config},
                }),
            }),
        };

        // When Home selects the broken connections
        const result = createTimeSensitiveAdminPoliciesSelector(TEST_LOGIN, undefined)(policies);

        // Then the card receives the provider name or the generic fallback
        expect(result.brokenConnections).toEqual([{policyID: 'policy1', policyName: 'Broken ATS', connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, integrationName}]);
    });

    it('preserves the provider name for a broken Merge HR connection', () => {
        // Given a failed HR connection with a recognized provider
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {
                id: 'policy1',
                name: 'Broken HR',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: createMock<Policy['connections']>({
                    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {lastSync: {isSuccessful: false, errorDate: '2026-08-01'}, config: {integration: 'bamboohr'}},
                }),
            }),
        };

        // When Home selects the broken connections
        const result = createTimeSensitiveAdminPoliciesSelector(TEST_LOGIN, undefined)(policies);

        // Then adding ATS support does not replace the existing HR provider name
        expect(result.brokenConnections).toEqual([{policyID: 'policy1', policyName: 'Broken HR', connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, integrationName: 'BambooHR'}]);
    });

    it.each([CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR])('hides the failed %s connection only while its retry is syncing', (connectionName) => {
        // Given a failed Merge connection with no accounting sync progress
        const policy = buildSelectorPolicy(1, {
            id: 'policy1',
            role: CONST.POLICY.ROLE.ADMIN,
            connections: createMock<Policy['connections']>({
                [connectionName]: {lastSync: {isSuccessful: false, errorDate: '2026-08-01', syncStatus: CONST.MERGE.SYNC_STATUS.FAILED}},
            }),
        });
        const selector = createTimeSensitiveAdminPoliciesSelector(TEST_LOGIN, undefined);

        // When the failed connection begins syncing, preserving its previous error
        const syncingPolicy = {
            ...policy,
            connections: {
                ...policy.connections,
                [connectionName]: {...policy.connections?.[connectionName], lastSync: {...policy.connections?.[connectionName]?.lastSync, syncStatus: CONST.MERGE.SYNC_STATUS.SYNCING}},
            },
        };

        // Then only the running retry hides the card; a subsequent failure restores it
        expect(selector({policy1: policy}).brokenConnections).toEqual([expect.objectContaining({connectionName})]);
        expect(selector({policy1: syncingPolicy}).brokenConnections).toEqual([]);
        expect(selector({policy1: policy}).brokenConnections).toEqual([expect.objectContaining({connectionName})]);
    });

    it.each([CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, CONST.POLICY.CONNECTIONS.NAME.XERO])(
        'keeps the failed %s connection visible while QBO syncs',
        (connectionName) => {
            // Given two connections on the same workspace, only one of which is syncing
            const policies: OnyxCollection<Policy> = {
                policy1: buildSelectorPolicy(1, {
                    id: 'policy1',
                    role: CONST.POLICY.ROLE.ADMIN,
                    connections: createMock<Policy['connections']>({
                        [connectionName]: {lastSync: {isSuccessful: false, errorDate: '2026-08-01', syncStatus: CONST.MERGE.SYNC_STATUS.FAILED}},
                        quickbooksOnline: {data: {}},
                    }),
                }),
            };
            const connectionSyncProgress = {
                [`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}policy1`]: {
                    stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.STARTING_IMPORT_QBO,
                    connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
                    timestamp: new Date().toISOString(),
                },
            };

            // When Home selects broken connections during the QBO sync
            const result = createTimeSensitiveAdminPoliciesSelector(TEST_LOGIN, connectionSyncProgress)(policies);

            // Then an unrelated sync cannot hide the failed connection
            expect(result.brokenConnections).toEqual([expect.objectContaining({connectionName})]);
        },
    );

    it('does not attribute the QBO initial sync fallback to completed Xero progress', () => {
        // Given a QBO initial sync and a failed Xero connection whose progress has completed
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {
                id: 'policy1',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: createMock<Policy['connections']>({
                    ...brokenXero,
                    quickbooksOnline: {config: {credentials: {}}, lastSync: {isSuccessful: false, errorDate: '2026-08-01'}},
                }),
            }),
        };
        const connectionSyncProgress = {
            [`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}policy1`]: {
                stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.JOB_DONE,
                connectionName: CONST.POLICY.CONNECTIONS.NAME.XERO,
                timestamp: new Date().toISOString(),
            },
        };

        // When Home evaluates which connection still needs attention
        const result = createTimeSensitiveAdminPoliciesSelector(TEST_LOGIN, connectionSyncProgress)(policies);

        // Then QBO retains its initial sync suppression without hiding Xero's error
        expect(result.brokenConnections).toEqual([expect.objectContaining({connectionName: CONST.POLICY.CONNECTIONS.NAME.XERO})]);
    });

    it('suppresses the error while a sync for that connection is in progress', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {id: 'policy1', name: 'Broken Xero', role: CONST.POLICY.ROLE.ADMIN, connections: brokenXero}),
        };
        const connectionSyncProgress = {
            [`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}policy1`]: {
                stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.XERO_SYNC_STEP,
                connectionName: CONST.POLICY.CONNECTIONS.NAME.XERO,
                timestamp: new Date().toISOString(),
            },
        };

        const result = createTimeSensitiveAdminPoliciesSelector(TEST_LOGIN, connectionSyncProgress)(policies);
        expect(result.brokenConnections).toEqual([]);
        expect(result.policies).toHaveLength(1);
    });

    it('ignores workspaces the user does not administer', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {id: 'policy1', role: CONST.POLICY.ROLE.USER, connections: brokenXero}),
        };

        expect(createTimeSensitiveAdminPoliciesSelector(TEST_LOGIN, undefined)(policies)).toEqual({policies: [], brokenConnections: []});
    });
});

describe('adminPoliciesConnectedToQBDSelector', () => {
    it('returns admin policies with QBD connections', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {name: 'QBD Policy', role: CONST.POLICY.ROLE.ADMIN, connections: createMock<Policy['connections']>({quickbooksDesktop: {}})}),
            policy2: buildSelectorPolicy(2, {name: 'No Connection', role: CONST.POLICY.ROLE.ADMIN}),
        };

        const result = adminPoliciesConnectedToQBDSelector(policies);
        expect(result).toHaveLength(1);
        expect(result.at(0)?.name).toBe('QBD Policy');
    });

    it('excludes non-admin policies with QBD connections', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {name: 'User QBD', role: CONST.POLICY.ROLE.USER, connections: createMock<Policy['connections']>({quickbooksDesktop: {}})}),
        };

        expect(adminPoliciesConnectedToQBDSelector(policies)).toHaveLength(0);
    });

    it('returns empty array for empty collection', () => {
        expect(adminPoliciesConnectedToQBDSelector({})).toEqual([]);
    });

    it('returns empty array for undefined collection', () => {
        expect(adminPoliciesConnectedToQBDSelector(undefined)).toEqual([]);
    });
});

describe('reusablePoliciesConnectedToSelector for QBD', () => {
    it('includes healthy QBD admin workspaces from other policies', () => {
        const currentPolicyID = '1';
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {
                name: 'Current Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: createMock<Policy['connections']>({
                    quickbooksDesktop: {
                        lastSync: {
                            isConnected: true,
                            isSuccessful: true,
                        },
                    },
                }),
            }),
            policy2: buildSelectorPolicy(2, {
                name: 'Healthy Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: createMock<Policy['connections']>({
                    quickbooksDesktop: {
                        lastSync: {
                            isConnected: true,
                            isSuccessful: true,
                        },
                    },
                }),
            }),
        };

        const result = reusablePoliciesConnectedToSelector(policies, CONST.POLICY.CONNECTIONS.NAME.QBD, currentPolicyID);

        expect(result).toHaveLength(1);
        expect(result.at(0)?.name).toBe('Healthy Workspace');
    });

    it('excludes the current workspace from reusable QBD connections', () => {
        const currentPolicyID = '1';
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {
                name: 'Current Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: createMock<Policy['connections']>({
                    quickbooksDesktop: {
                        lastSync: {
                            isConnected: true,
                            isSuccessful: true,
                        },
                    },
                }),
            }),
        };

        expect(reusablePoliciesConnectedToSelector(policies, CONST.POLICY.CONNECTIONS.NAME.QBD, currentPolicyID)).toEqual([]);
    });

    it('excludes workspaces that have not completed a successful QBD sync yet', () => {
        const currentPolicyID = '1';
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {
                name: 'Current Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
            }),
            policy2: buildSelectorPolicy(2, {
                name: 'Unsynced Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: createMock<Policy['connections']>({quickbooksDesktop: {}}),
            }),
        };

        expect(reusablePoliciesConnectedToSelector(policies, CONST.POLICY.CONNECTIONS.NAME.QBD, currentPolicyID)).toEqual([]);
    });

    it('excludes workspaces with a QBD sync error', () => {
        const currentPolicyID = '1';
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {name: 'Current Workspace', role: CONST.POLICY.ROLE.ADMIN}),
            policy2: buildSelectorPolicy(2, {
                name: 'Errored Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: createMock<Policy['connections']>({
                    quickbooksDesktop: {
                        lastSync: {
                            errorDate: new Date().toISOString(),
                            errorMessage: 'Data sync did not complete',
                            isSuccessful: false,
                        },
                    },
                }),
            }),
        };

        const result = reusablePoliciesConnectedToSelector(policies, CONST.POLICY.CONNECTIONS.NAME.QBD, currentPolicyID);

        expect(result).toEqual([]);
    });

    it('excludes workspaces with a QBD sync error even while a retry is in progress', () => {
        const currentPolicyID = '1';
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {name: 'Current Workspace', role: CONST.POLICY.ROLE.ADMIN}),
            policy2: buildSelectorPolicy(2, {
                name: 'Retrying Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                connections: createMock<Policy['connections']>({
                    quickbooksDesktop: {
                        lastSync: {
                            errorDate: new Date().toISOString(),
                            errorMessage: 'Data sync did not complete',
                            isSuccessful: false,
                        },
                    },
                }),
            }),
        };

        expect(reusablePoliciesConnectedToSelector(policies, CONST.POLICY.CONNECTIONS.NAME.QBD, currentPolicyID)).toEqual([]);
    });
});

describe('hasReusablePoliciesConnectedToSelector for QBD', () => {
    it('returns false when no other eligible reusable QBD workspaces exist', () => {
        const currentPolicyID = '1';
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {
                role: CONST.POLICY.ROLE.ADMIN,
                connections: createMock<Policy['connections']>({
                    quickbooksDesktop: {
                        lastSync: {
                            isConnected: true,
                            isSuccessful: true,
                        },
                    },
                }),
            }),
        };

        expect(hasReusablePoliciesConnectedToSelector(policies, CONST.POLICY.CONNECTIONS.NAME.QBD, currentPolicyID)).toBe(false);
    });
});

describe('reusablePoliciesConnectedToSelector', () => {
    it('returns reusable policies for the requested accounting connection', () => {
        const currentPolicyID = '1';
        const policies: OnyxCollection<Policy> = {
            policy1: buildNetSuitePolicy(1, {name: 'Current Workspace'}),
            policy2: buildNetSuitePolicy(2, {name: 'Healthy NetSuite Workspace'}),
            policy3: buildSageIntacctPolicy(3, {name: 'Healthy Sage Intacct Workspace'}),
        };

        expect(reusablePoliciesConnectedToSelector(policies, CONST.POLICY.CONNECTIONS.NAME.NETSUITE, currentPolicyID).map((policy) => policy.name)).toEqual(['Healthy NetSuite Workspace']);
        expect(hasReusablePoliciesConnectedToSelector(policies, CONST.POLICY.CONNECTIONS.NAME.NETSUITE, currentPolicyID)).toBe(true);
    });
});

describe('reusablePoliciesConnectedToSelector for NetSuite', () => {
    it('includes only healthy NetSuite admin workspaces from other policies', () => {
        const currentPolicyID = '1';
        const policies: OnyxCollection<Policy> = {
            policy1: buildNetSuitePolicy(1, {name: 'Current Workspace'}),
            policy2: buildNetSuitePolicy(2, {name: 'Healthy Workspace'}),
            policy3: buildNetSuitePolicy(3, {
                name: 'Broken Workspace',
                connections: createMock<Policy['connections']>({
                    netsuite: {
                        verified: true,
                        lastSync: {
                            errorDate: new Date().toISOString(),
                            isSuccessful: false,
                        },
                    },
                }),
            }),
            policy4: buildNetSuitePolicy(4, {
                name: 'Unverified Workspace',
                connections: createMock<Policy['connections']>({
                    netsuite: {
                        verified: false,
                    },
                }),
            }),
        };

        expect(reusablePoliciesConnectedToSelector(policies, CONST.POLICY.CONNECTIONS.NAME.NETSUITE, currentPolicyID).map((policy) => policy.name)).toEqual(['Healthy Workspace']);
    });
});

describe('reusablePoliciesConnectedToSelector for Sage Intacct', () => {
    it('includes only healthy Sage Intacct admin workspaces from other policies', () => {
        const currentPolicyID = '1';
        const policies: OnyxCollection<Policy> = {
            policy1: buildSageIntacctPolicy(1, {name: 'Current Workspace'}),
            policy2: buildSageIntacctPolicy(2, {name: 'Healthy Workspace'}),
            policy3: buildSageIntacctPolicy(3, {
                name: 'Broken Workspace',
                connections: createMock<Policy['connections']>({
                    intacct: {
                        lastSync: {
                            errorDate: new Date().toISOString(),
                            isConnected: false,
                            isSuccessful: false,
                        },
                    },
                }),
            }),
            policy4: buildSageIntacctPolicy(4, {
                name: 'Unverified Workspace',
                connections: createMock<Policy['connections']>({
                    intacct: {},
                }),
            }),
        };

        expect(reusablePoliciesConnectedToSelector(policies, CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, currentPolicyID).map((policy) => policy.name)).toEqual(['Healthy Workspace']);
    });
});

describe('canEditAnyWorkspaceSettingsSelector', () => {
    it('returns false when the user is admin only on a personal policy', () => {
        // Given the user administers a personal policy and is only a member of a group workspace
        const policies: OnyxCollection<Policy> = {
            personalPolicy: buildSelectorPolicy(1, {role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.PERSONAL}),
            teamPolicy: buildSelectorPolicy(2, {role: CONST.POLICY.ROLE.USER}),
        };

        // When checking whether the user can edit any workspace's settings
        const result = canEditAnyWorkspaceSettingsSelector(policies, TEST_LOGIN);

        // Then the personal policy is ignored, so there is no workspace the upgrade page could act on
        expect(result).toBe(false);
    });

    it('returns true when the user is admin on a group workspace', () => {
        // Given the user administers a Collect workspace
        const policies: OnyxCollection<Policy> = {
            teamPolicy: buildSelectorPolicy(1, {role: CONST.POLICY.ROLE.ADMIN}),
        };

        // When checking whether the user can edit any workspace's settings
        const result = canEditAnyWorkspaceSettingsSelector(policies, TEST_LOGIN);

        // Then the user has an upgradeable workspace to manage
        expect(result).toBe(true);
    });

    it('returns true when the user is an editor on a Submit workspace', () => {
        // Given the user is an editor, not an admin, on a Submit workspace
        const policies: OnyxCollection<Policy> = {
            submitPolicy: buildSelectorPolicy(1, {role: CONST.POLICY.ROLE.EDITOR, type: CONST.POLICY.TYPE.SUBMIT}),
        };

        // When checking whether the user can edit any workspace's settings
        const result = canEditAnyWorkspaceSettingsSelector(policies, TEST_LOGIN);

        // Then editors on Submit workspaces still pass, since they can edit its settings
        expect(result).toBe(true);
    });
});

describe('hasOnlyPersonalPoliciesSelector', () => {
    it('returns true when only personal or deleted policies exist', () => {
        const policies: OnyxCollection<Policy> = {
            personalPolicy: buildSelectorPolicy(1, {type: CONST.POLICY.TYPE.PERSONAL}),
            deletedTeamPolicy: buildSelectorPolicy(2, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
        };

        expect(hasOnlyPersonalPoliciesSelector(policies)).toBe(true);
    });

    it('returns false when at least one active non-personal policy exists', () => {
        const policies: OnyxCollection<Policy> = {
            personalPolicy: buildSelectorPolicy(1, {type: CONST.POLICY.TYPE.PERSONAL}),
            teamPolicy: buildSelectorPolicy(2, {type: CONST.POLICY.TYPE.TEAM}),
        };

        expect(hasOnlyPersonalPoliciesSelector(policies)).toBe(false);
    });
});

describe('createHasWorkspaceToSubmitToSelector', () => {
    const USER_LOGIN = 'user@test.com';

    it('returns false when there are no policies', () => {
        expect(createHasWorkspaceToSubmitToSelector(USER_LOGIN)({})).toBe(false);
    });

    it('returns false when policies are undefined', () => {
        expect(createHasWorkspaceToSubmitToSelector(USER_LOGIN)(undefined)).toBe(false);
    });

    it('returns true when there is an active paid group policy the user has a role in', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.ADMIN}),
        };

        expect(createHasWorkspaceToSubmitToSelector(USER_LOGIN)(policies)).toBe(true);
    });

    it('returns false when the only policy is personal (not a paid group)', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {type: CONST.POLICY.TYPE.PERSONAL, role: CONST.POLICY.ROLE.ADMIN}),
        };

        expect(createHasWorkspaceToSubmitToSelector(USER_LOGIN)(policies)).toBe(false);
    });

    it('returns false when the only paid group policy is pending deletion', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.ADMIN, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
        };

        expect(createHasWorkspaceToSubmitToSelector(USER_LOGIN)(policies)).toBe(false);
    });

    it('returns false when the user has no role in the paid group policy', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {type: CONST.POLICY.TYPE.TEAM, role: undefined, employeeList: {}}),
        };

        expect(createHasWorkspaceToSubmitToSelector(USER_LOGIN)(policies)).toBe(false);
    });

    it("resolves the user's access from the policy employeeList when no global role is set", () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {
                type: CONST.POLICY.TYPE.TEAM,
                role: undefined,
                employeeList: {[USER_LOGIN]: {email: USER_LOGIN, role: CONST.POLICY.ROLE.USER, submitsTo: ''}},
            }),
        };

        expect(createHasWorkspaceToSubmitToSelector(USER_LOGIN)(policies)).toBe(true);
        expect(createHasWorkspaceToSubmitToSelector('other@test.com')(policies)).toBe(false);
    });

    it('returns false when login is undefined and policies rely on the employeeList', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {
                type: CONST.POLICY.TYPE.TEAM,
                role: undefined,
                employeeList: {[USER_LOGIN]: {email: USER_LOGIN, role: CONST.POLICY.ROLE.USER, submitsTo: ''}},
            }),
        };

        expect(createHasWorkspaceToSubmitToSelector(undefined)(policies)).toBe(false);
    });

    it('returns true for a Submit (submit2026) workspace', () => {
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {type: CONST.POLICY.TYPE.SUBMIT, role: CONST.POLICY.ROLE.USER}),
        };

        expect(createHasWorkspaceToSubmitToSelector(USER_LOGIN)(policies)).toBe(true);
    });
});

describe('isCollectingDepositAccountsSelector', () => {
    it('returns true when any workspace collects deposit accounts', () => {
        // Given one workspace that collects deposit accounts and one that does not
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {isCollectDepositAccountsEnabled: false}),
            policy2: buildSelectorPolicy(2, {isCollectDepositAccountsEnabled: true}),
        };

        // When checking whether the collect flow applies to the user
        // Then it does, because the collecting workspace still wants the employee's details
        expect(isCollectingDepositAccountsSelector(policies)).toBe(true);
    });

    it('returns false when no workspace collects deposit accounts', () => {
        // Given only workspaces that do not collect deposit accounts
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {isCollectDepositAccountsEnabled: false}),
            policy2: buildSelectorPolicy(2, {}),
        };

        // When checking whether the collect flow applies to the user
        // Then it is not offered, because nobody is asking the employee for their details
        expect(isCollectingDepositAccountsSelector(policies)).toBe(false);
    });

    it('returns false when the only collecting workspace is pending deletion', () => {
        // Given a collecting workspace that is on its way out
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {isCollectDepositAccountsEnabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
        };

        // When checking whether the collect flow applies to the user
        // Then it is not offered, because that workspace will never reimburse anyone
        expect(isCollectingDepositAccountsSelector(policies)).toBe(false);
    });
});

describe('createIsInternationalCountrySelector', () => {
    const collectingGB: OnyxCollection<Policy> = {
        policy1: buildSelectorPolicy(1, {isCollectDepositAccountsEnabled: true, reimbursement: {countries: {GB: {}}}}),
    };

    it('returns false when every collecting workspace banks in that country', () => {
        // Given a collecting workspace with a GB bank account
        // When the employee adds a GB account
        // Then local details are collected, because the employer can pay them domestically
        expect(createIsInternationalCountrySelector('GB')(collectingGB)).toBe(false);
    });

    it('returns true when no collecting workspace banks in that country', () => {
        // Given a collecting workspace that only banks in GB
        // When the employee adds a DE account
        // Then wire details are collected, because the money has to arrive from abroad
        expect(createIsInternationalCountrySelector('DE')(collectingGB)).toBe(true);
    });

    it('returns true when only some collecting workspaces bank in that country', () => {
        // Given one collecting workspace banking in GB and another banking in the US
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {isCollectDepositAccountsEnabled: true, reimbursement: {countries: {GB: {}}}}),
            policy2: buildSelectorPolicy(2, {isCollectDepositAccountsEnabled: true, reimbursement: {countries: {US: {}}}}),
        };

        // When the employee adds a GB account
        // Then wire details are collected, because the one account has to work for the US workspace too
        expect(createIsInternationalCountrySelector('GB')(policies)).toBe(true);
    });

    it('ignores a workspace that is pending deletion', () => {
        // Given a collecting workspace banking in GB and an archived one banking in the US
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {isCollectDepositAccountsEnabled: true, reimbursement: {countries: {GB: {}}}}),
            policy2: buildSelectorPolicy(2, {
                isCollectDepositAccountsEnabled: true,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                reimbursement: {countries: {US: {}}},
            }),
        };

        // When the employee adds a GB account
        // Then local details are collected, because the archived workspace will never pay them
        expect(createIsInternationalCountrySelector('GB')(policies)).toBe(false);
    });

    it('ignores a workspace that does not collect deposit accounts', () => {
        // Given a collecting workspace banking in GB and a non-collecting one banking in the US
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {isCollectDepositAccountsEnabled: true, reimbursement: {countries: {GB: {}}}}),
            policy2: buildSelectorPolicy(2, {isCollectDepositAccountsEnabled: false, reimbursement: {countries: {US: {}}}}),
        };

        // When the employee adds a GB account
        // Then local details are collected, because that workspace says nothing about how they are paid
        expect(createIsInternationalCountrySelector('GB')(policies)).toBe(false);
    });

    it('returns true for a collecting workspace that banks nowhere', () => {
        // Given a collecting workspace with no bank account country yet
        const policies: OnyxCollection<Policy> = {
            policy1: buildSelectorPolicy(1, {isCollectDepositAccountsEnabled: true}),
        };

        // When the employee adds a GB account
        // Then wire details are collected, because that workspace cannot pay anyone domestically
        expect(createIsInternationalCountrySelector('GB')(policies)).toBe(true);
    });
});

describe('fullPolicySnapshotLastModifiedByPolicyIDSelector', () => {
    it('maps each policyID to the lastModified of its full policy snapshot', () => {
        // Given full policy snapshots for two policies and a snapshot without a lastModified
        const snapshots: OnyxCollection<FullPolicySnapshot> = {
            [`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}policy1`]: {lastModified: 123},
            [`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}policy2`]: {lastModified: 456},
            [`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}policy3`]: {},
        };

        // When the snapshots are mapped by policy
        // Then each policyID comes from its key, and the snapshot without a lastModified is left out so it is never sent to OpenReport
        expect(fullPolicySnapshotLastModifiedByPolicyIDSelector(snapshots)).toEqual({policy1: 123, policy2: 456});
    });
});

describe('createPolicyViolationVisibilitySelector', () => {
    const currentUserEmail = 'me@test.com';
    const otherEmail = 'other@test.com';

    it('should keep only the fields violation visibility reads and the current user membership', () => {
        // Given a policy with several members and fields violation visibility doesn't read
        const policy = createMock<Policy>({
            id: 'P1',
            name: 'Workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.CORPORATE,
            owner: otherEmail,
            outputCurrency: CONST.CURRENCY.USD,
            autoReporting: true,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            isAttendeeTrackingEnabled: true,
            autoCategorizeNewExpenses: false,
            employeeList: {[currentUserEmail]: {email: currentUserEmail}, [otherEmail]: {email: otherEmail}},
            lastModified: '2026-01-01',
        });

        // When the row builds the policy for violation visibility
        const violationPolicy = createPolicyViolationVisibilitySelector(currentUserEmail)(policy);

        // Then adding or editing another member can't re-render the row, while the role, workflow and membership the violation check reads stay
        expect(violationPolicy).toEqual({
            id: 'P1',
            name: 'Workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            type: CONST.POLICY.TYPE.CORPORATE,
            owner: otherEmail,
            outputCurrency: CONST.CURRENCY.USD,
            autoReporting: true,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            isAttendeeTrackingEnabled: true,
            autoCategorizeNewExpenses: false,
            employeeList: {[currentUserEmail]: {email: currentUserEmail}},
        });
    });

    it('should drop the employee list when the current user is not a member', () => {
        // Given a policy whose employee list doesn't include the current user
        const policy = createMock<Policy>({id: 'P1', employeeList: {[otherEmail]: {email: otherEmail}}});

        // When the row builds the policy for violation visibility
        // Then the row sees no membership, matching the full policy's answer for the current user
        expect(createPolicyViolationVisibilitySelector(currentUserEmail)(policy)?.employeeList).toBeUndefined();
    });

    it('should return undefined when the policy is not loaded', () => {
        // Given a report whose policy is not in Onyx
        // When the row builds the policy for violation visibility
        // Then it gets undefined, like the full policy read would
        expect(createPolicyViolationVisibilitySelector(currentUserEmail)(undefined)).toBeUndefined();
    });
});

describe('reportFieldColumnNamesSelector', () => {
    it.each([
        {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: {save: 'Creation failed'}, shouldInclude: false},
        {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: undefined, shouldInclude: true},
        {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: {save: 'Update failed'}, shouldInclude: true},
    ])('includes pending field columns only when creation has not failed: $pendingAction / $shouldInclude', ({pendingAction, errors, shouldInclude}) => {
        // Given a field that is pending offline, failed creation, or an existing field with a failed update
        const field = createMock<PolicyReportField>({fieldID: 'field_id_PROJECT', name: 'Project', type: CONST.REPORT_FIELD_TYPES.TEXT});
        const policies: OnyxCollection<Policy> = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: createMock<Policy>({id: '1', fieldList: {[field.fieldID]: {...field, pendingAction, errors}}}),
        };

        // When main's report-field column selector reads retained optimistic fields
        const columns = reportFieldColumnNamesSelector(policies);

        // Then failed additions stay excluded while offline and correctable existing fields remain available
        expect(columns).toEqual(shouldInclude ? {[`${CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}project`]: 'Project'} : {});
    });

    it('names one column per report field name, leaving out formula fields', () => {
        // Given two workspaces that both have a field named "AFE Code", one with a formula field as well
        const afeCode = createMock<PolicyReportField>({fieldID: 'field_id_AFE_CODE', name: 'AFE Code', type: CONST.REPORT_FIELD_TYPES.TEXT, defaultValue: ''});
        const title = createMock<PolicyReportField>({fieldID: 'text_title', name: 'Title', type: CONST.REPORT_FIELD_TYPES.FORMULA});
        const policies: OnyxCollection<Policy> = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: createMock<Policy>({id: '1', fieldList: {[afeCode.fieldID]: afeCode, [title.fieldID]: title}}),
            [`${ONYXKEYS.COLLECTION.POLICY}2`]: createMock<Policy>({id: '2', fieldList: {[afeCode.fieldID]: {...afeCode, defaultValue: 'None'}}}),
        };

        // When the report field columns are named
        const reportFieldColumnNames = reportFieldColumnNamesSelector(policies);

        // Then both workspaces' field shares one column, keyed the way its filter is, and the formula field gets no column since search can't read it
        expect(reportFieldColumnNames).toEqual({[`${CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}afe-code`]: 'AFE Code'});
    });

    it('leaves out invoice fields', () => {
        // Given a workspace with an expense field, a field with no target, and an invoice field
        const costCenter = createMock<PolicyReportField>({
            fieldID: 'field_id_COST_CENTER',
            name: 'Cost center',
            type: CONST.REPORT_FIELD_TYPES.TEXT,
            target: CONST.REPORT_FIELD_TARGETS.EXPENSE,
        });
        const projectCode = createMock<PolicyReportField>({fieldID: 'field_id_PROJECT_CODE', name: 'Project code', type: CONST.REPORT_FIELD_TYPES.TEXT});
        const poNumber = createMock<PolicyReportField>({fieldID: 'field_id_PO_NUMBER', name: 'PO number', type: CONST.REPORT_FIELD_TYPES.TEXT, target: CONST.REPORT_FIELD_TARGETS.INVOICE});
        const policies: OnyxCollection<Policy> = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: createMock<Policy>({
                id: '1',
                fieldList: {[costCenter.fieldID]: costCenter, [projectCode.fieldID]: projectCode, [poNumber.fieldID]: poNumber},
            }),
        };

        // When the report field columns are named
        const reportFieldColumnNames = reportFieldColumnNamesSelector(policies);

        // Then only the fields that apply to expense reports get a column, since the columns only show on expense reports
        expect(reportFieldColumnNames).toEqual({
            [`${CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}cost-center`]: 'Cost center',
            [`${CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}project-code`]: 'Project code',
        });
    });
});
