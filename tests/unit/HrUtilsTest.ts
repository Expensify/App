import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {
    getConnectedHRProvider,
    getHRApprovalMode,
    getNonRenderableMergeHRGroupIDs,
    getValidMergeHRGroupIDs,
    hasStaleMergeHRGroups,
    isAnyHRConnected,
    isAnyHRReadOnlyWorkflowMode,
    isMergeHRCompleteSetupNeeded,
    shouldShowHRConnectionError,
} from '@libs/merge/HRUtils';

import {getApprovalModeLabel, getHRCards, getHRCardState} from '@pages/workspace/hr/utils';
import type {MergeProviderCardDescriptor} from '@pages/workspace/merge/types';

import CONST from '@src/CONST';
import MERGE_HR_PROVIDERS from '@src/CONST/MERGE_HR_PROVIDERS';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import ROUTES from '@src/ROUTES';
import type {
    ConnectionLastSync,
    ConnectionName,
    Connections,
    GustoConnectionConfig,
    MergeHRConnectionConfig,
    MergeConnectionLastSync,
    PolicyConnectionSyncProgress,
    PolicyConnectionSyncStage,
    ZenefitsConnectionConfig,
} from '@src/types/onyx/Policy';
import type Policy from '@src/types/onyx/Policy';
import type IconAsset from '@src/types/utils/IconAsset';

import createRandomPolicy from '../utils/collections/policies';

jest.mock('@libs/PersonalDetailsUtils', () => ({
    getPersonalDetailByEmail: jest.fn(() => null),
    getDisplayNameOrDefault: jest.fn((_detail: unknown, fallback: string) => fallback),
    temporaryGetDisplayNameOrDefault: jest.fn(({defaultValue}: {defaultValue: string}) => defaultValue),
}));

const GUSTO = CONST.POLICY.CONNECTIONS.NAME.GUSTO;
const ZENEFITS = CONST.POLICY.CONNECTIONS.NAME.ZENEFITS;
const MERGE_HR = CONST.POLICY.CONNECTIONS.NAME.MERGE_HR;

const STUB_ICON: IconAsset = {uri: 'stub'};
const POLICY_ID = 'ABC123';
const SYNC_TIMEOUT = CONST.POLICY.CONNECTIONS.SYNC_STAGE_TIMEOUT_MINUTES;

type GetHRCardsParams = Parameters<typeof getHRCards>[0];

function makePolicy(overrides: Partial<Policy> = {}): Policy {
    return {
        id: POLICY_ID,
        name: 'Test Workspace',
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: 'owner@test.com',
        ownerAccountID: 1,
        outputCurrency: 'USD',
        ...overrides,
    };
}

function makeLastSync(overrides: Partial<ConnectionLastSync> = {}): ConnectionLastSync {
    return {
        isAuthenticationError: false,
        isSuccessful: true,
        source: 'NEWEXPENSIFY',
        ...overrides,
    };
}

function makeGustoConnection({config, lastSync}: {config?: Partial<GustoConnectionConfig>; lastSync?: Partial<ConnectionLastSync>} = {}): Connections[typeof GUSTO] {
    return {
        config: {finalApprover: null, approvalMode: null, ...config},
        lastSync: makeLastSync(lastSync),
    };
}

function makeZenefitsConnection({config, lastSync}: {config?: Partial<ZenefitsConnectionConfig>; lastSync?: Partial<ConnectionLastSync>} = {}): Connections[typeof ZENEFITS] {
    return {
        config: {finalApprover: null, approvalMode: null, isConfigured: false, ...config},
        lastSync: makeLastSync(lastSync),
    };
}

function makeMergeHRConnection({
    config,
    data,
    lastSync,
}: {
    config?: Partial<MergeHRConnectionConfig>;
    data?: Connections[typeof MERGE_HR]['data'];
    lastSync?: Partial<MergeConnectionLastSync>;
} = {}): Connections[typeof MERGE_HR] {
    return {
        config: {integration: 'workday', approvalMode: null, finalApprover: null, groups: null, ...config},
        data,
        lastSync: {
            ...makeLastSync(lastSync),
            syncStatus: lastSync?.syncStatus,
            syncType: lastSync?.syncType,
            manualSyncTimestamps: lastSync?.manualSyncTimestamps,
        },
    };
}

function makeSyncProgress(connectionName: ConnectionName, stage: PolicyConnectionSyncStage, minutesAgo = 1): PolicyConnectionSyncProgress {
    const timestamp = new Date(Date.now() - minutesAgo * 60 * 1000).toISOString();
    return {
        stageInProgress: stage,
        connectionName,
        timestamp,
    };
}

const stubGetLocalDateFromDatetime: LocaleContextProps['getLocalDateFromDatetime'] = (datetime) => (datetime ? new Date(datetime) : new Date(0));
function stubTranslate<TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>): string;
function stubTranslate(path: TranslationPaths): string {
    return path;
}
const stubFormatPhoneNumber: LocaleContextProps['formatPhoneNumber'] = (phoneNumber) => phoneNumber;

function getRow(card: MergeProviderCardDescriptor | undefined, field: string) {
    return card?.configRows?.find((row) => row.field === field);
}

function makeGetHRCardsParams(overrides: Partial<GetHRCardsParams> = {}): GetHRCardsParams {
    return {
        policy: makePolicy(),
        connectionSyncProgress: undefined,
        getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
        translate: stubTranslate,
        formatPhoneNumber: stubFormatPhoneNumber,
        policyID: POLICY_ID,
        gustoIcon: STUB_ICON,
        trinetIcon: STUB_ICON,
        policyEmployeePersonalDetails: {},
        ...overrides,
    };
}

describe('HRUtils', () => {
    describe('getConnectedHRProvider', () => {
        it('returns null for no connections', () => {
            const policy = createRandomPolicy(0);
            delete policy.connections;
            expect(getConnectedHRProvider(policy)).toBeNull();
        });

        it('returns Gusto when only Gusto is connected', () => {
            const policy = makePolicy({
                connections: {[GUSTO]: makeGustoConnection()},
            });
            const provider = getConnectedHRProvider(policy);
            expect(provider?.connectionName).toBe(CONST.POLICY.CONNECTIONS.NAME.GUSTO);
        });

        it('prefers Gusto when both Gusto and Zenefits are connected', () => {
            const policy = makePolicy({
                connections: {
                    [GUSTO]: makeGustoConnection(),
                    [ZENEFITS]: makeZenefitsConnection({config: {isConfigured: true}}),
                },
            });
            const provider = getConnectedHRProvider(policy);
            expect(provider?.connectionName).toBe(CONST.POLICY.CONNECTIONS.NAME.GUSTO);
        });

        it('returns Merge HR with displayName from integration slug', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'workday'}})},
            });
            const provider = getConnectedHRProvider(policy);
            expect(provider?.connectionName).toBe(CONST.POLICY.CONNECTIONS.NAME.MERGE_HR);
            expect(provider?.displayName).toBe('Workday');
            expect(provider?.mergeSlug).toBe('workday');
        });
    });

    describe('isAnyHRConnected', () => {
        it('returns false for empty connections', () => {
            const policy = makePolicy({connections: {}});
            expect(isAnyHRConnected(policy)).toBe(false);
        });

        it('returns true for Gusto', () => {
            const policy = makePolicy({
                connections: {[GUSTO]: makeGustoConnection()},
            });
            expect(isAnyHRConnected(policy)).toBe(true);
        });

        it('returns true for Zenefits', () => {
            const policy = makePolicy({
                connections: {[ZENEFITS]: makeZenefitsConnection({config: {isConfigured: true}})},
            });
            expect(isAnyHRConnected(policy)).toBe(true);
        });

        it('returns true for Merge HR', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'workday'}})},
            });
            expect(isAnyHRConnected(policy)).toBe(true);
        });
    });

    describe('isAnyHRReadOnlyWorkflowMode', () => {
        it('returns false with no HR connections', () => {
            const policy = makePolicy({connections: {}});
            expect(isAnyHRReadOnlyWorkflowMode(policy)).toBe(false);
        });

        it('returns false with custom mode for Gusto', () => {
            const policy = makePolicy({
                connections: {[GUSTO]: makeGustoConnection({config: {approvalMode: CONST.GUSTO.APPROVAL_MODE.CUSTOM}})},
            });
            expect(isAnyHRReadOnlyWorkflowMode(policy)).toBe(false);
        });

        it('returns true with basic mode for Gusto', () => {
            const policy = makePolicy({
                connections: {[GUSTO]: makeGustoConnection({config: {approvalMode: CONST.GUSTO.APPROVAL_MODE.BASIC}})},
            });
            expect(isAnyHRReadOnlyWorkflowMode(policy)).toBe(true);
        });

        it('returns true with manager mode for Zenefits', () => {
            const policy = makePolicy({
                connections: {[ZENEFITS]: makeZenefitsConnection({config: {approvalMode: CONST.ZENEFITS.APPROVAL_MODE.MANAGER}})},
            });
            expect(isAnyHRReadOnlyWorkflowMode(policy)).toBe(true);
        });

        it('returns true with basic mode for Merge HR', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC, integration: 'workday'}})},
            });
            expect(isAnyHRReadOnlyWorkflowMode(policy)).toBe(true);
        });
    });

    describe('getHRApprovalMode', () => {
        it('returns null for no connection', () => {
            const policy = makePolicy({connections: {}});
            expect(getHRApprovalMode(policy, undefined)).toBeNull();
        });

        it('returns correct mode for Gusto', () => {
            const policy = makePolicy({
                connections: {[GUSTO]: makeGustoConnection({config: {approvalMode: CONST.GUSTO.APPROVAL_MODE.CUSTOM}})},
            });
            expect(getHRApprovalMode(policy, CONST.POLICY.CONNECTIONS.NAME.GUSTO)).toBe(CONST.GUSTO.APPROVAL_MODE.CUSTOM);
        });

        it('returns correct mode for Zenefits', () => {
            const policy = makePolicy({
                connections: {[ZENEFITS]: makeZenefitsConnection({config: {approvalMode: CONST.ZENEFITS.APPROVAL_MODE.MANAGER}})},
            });
            expect(getHRApprovalMode(policy, CONST.POLICY.CONNECTIONS.NAME.ZENEFITS)).toBe(CONST.ZENEFITS.APPROVAL_MODE.MANAGER);
        });

        it('returns correct mode for Merge HR', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC, integration: 'workday'}})},
            });
            expect(getHRApprovalMode(policy, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR)).toBe(CONST.MERGE.APPROVAL_MODE.BASIC);
        });

        it('returns null for unknown connection name', () => {
            const policy = makePolicy({connections: {}});
            expect(getHRApprovalMode(policy, CONST.POLICY.CONNECTIONS.NAME.GUSTO)).toBeNull();
        });
    });

    describe('isMergeHRCompleteSetupNeeded', () => {
        it('returns false when not connected', () => {
            expect(isMergeHRCompleteSetupNeeded(makePolicy())).toBe(false);
        });

        it('returns false when initial sync is still in progress', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {integration: 'workday'},
                        data: {},
                        lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.SYNCING, syncType: CONST.MERGE.SYNC_TYPE.INITIAL},
                    }),
                },
            });
            expect(isMergeHRCompleteSetupNeeded(policy)).toBe(false);
        });

        it('returns false when sync is done but no groups were returned', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({config: {integration: 'workday'}, data: {}, lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE}}),
                },
            });
            expect(isMergeHRCompleteSetupNeeded(policy)).toBe(false);
        });

        it('returns false when setup is already complete', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {integration: 'workday', groups: ['g1']},
                        data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}]},
                        lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                    }),
                },
            });
            expect(isMergeHRCompleteSetupNeeded(policy)).toBe(false);
        });

        it('returns true when sync is done, groups are available, and admin has not chosen groups yet', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {integration: 'workday'},
                        data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}]},
                        lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                    }),
                },
            });
            expect(isMergeHRCompleteSetupNeeded(policy)).toBe(true);
        });
    });

    describe('hasStaleMergeHRGroups', () => {
        it('returns false when not connected', () => {
            expect(hasStaleMergeHRGroups(makePolicy())).toBe(false);
        });

        it('returns false when the admin has not chosen groups yet', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}]}}),
                },
            });
            expect(hasStaleMergeHRGroups(policy)).toBe(false);
        });

        it('returns false when the cache has never synced', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({config: {groups: ['g1']}, data: {}}),
                },
            });
            expect(hasStaleMergeHRGroups(policy)).toBe(false);
        });

        it('returns true when a synced cache legitimately has zero groups', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({config: {groups: ['g1']}, data: {allGroupIDs: []}}),
                },
            });
            expect(hasStaleMergeHRGroups(policy)).toBe(true);
        });

        it('returns false when every selected group still exists', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {groups: ['g1', 'g2']},
                        data: {allGroupIDs: ['g1', 'g2']},
                    }),
                },
            });
            expect(hasStaleMergeHRGroups(policy)).toBe(false);
        });

        it('returns true when a selected group is missing from the cached list', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {groups: ['g1', 'g-deleted']},
                        data: {allGroupIDs: ['g1']},
                    }),
                },
            });
            expect(hasStaleMergeHRGroups(policy)).toBe(true);
        });

        it('returns false when a selected group still exists but lost its display name/type', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {groups: ['g1']},
                        data: {groups: [], allGroupIDs: ['g1']},
                    }),
                },
            });
            expect(hasStaleMergeHRGroups(policy)).toBe(false);
        });
    });

    describe('getValidMergeHRGroupIDs', () => {
        it('returns an empty list when the admin has not chosen groups yet', () => {
            expect(getValidMergeHRGroupIDs(makePolicy())).toEqual([]);
        });

        it('keeps the selection intact when every selected group is still in the cached list', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {groups: ['g1', 'g2']},
                        data: {
                            groups: [
                                {id: 'g1', name: 'Eng', type: 'Department'},
                                {id: 'g2', name: 'Sales', type: 'Department'},
                            ],
                        },
                    }),
                },
            });
            expect(getValidMergeHRGroupIDs(policy)).toEqual(['g1', 'g2']);
        });

        it('drops a selected group the cached list no longer has', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {groups: ['g1', 'g-deleted']},
                        data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}], allGroupIDs: ['g1']},
                    }),
                },
            });
            expect(getValidMergeHRGroupIDs(policy)).toEqual(['g1']);
        });

        it('keeps a selected group that still exists upstream even when it has no renderable row', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {groups: ['g1', 'g2']},
                        data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}], allGroupIDs: ['g1', 'g2']},
                    }),
                },
            });
            expect(getValidMergeHRGroupIDs(policy)).toEqual(['g1', 'g2']);
        });

        it('leaves the selection alone when the cache has never synced', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {groups: ['g1', 'g2']}, data: {}})},
            });
            expect(getValidMergeHRGroupIDs(policy)).toEqual(['g1', 'g2']);
        });

        it('drops the whole selection when a synced cache legitimately has zero groups and allGroupIDs has not synced', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {groups: ['g1', 'g2']}, data: {groups: []}})},
            });
            expect(getValidMergeHRGroupIDs(policy)).toEqual([]);
        });
    });

    describe('getNonRenderableMergeHRGroupIDs', () => {
        it('returns an empty list when the admin has not chosen groups yet', () => {
            expect(getNonRenderableMergeHRGroupIDs(makePolicy())).toEqual([]);
        });

        it('returns an empty list when every selected group has a renderable row', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {groups: ['g1']},
                        data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}], allGroupIDs: ['g1']},
                    }),
                },
            });
            expect(getNonRenderableMergeHRGroupIDs(policy)).toEqual([]);
        });

        it('keeps a selected group that still exists upstream but has no renderable row', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {groups: ['g1', 'g2']},
                        data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}], allGroupIDs: ['g1', 'g2']},
                    }),
                },
            });
            expect(getNonRenderableMergeHRGroupIDs(policy)).toEqual(['g2']);
        });

        it('drops a selected group that no longer exists anywhere upstream', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {groups: ['g1', 'g-deleted']},
                        data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}], allGroupIDs: ['g1']},
                    }),
                },
            });
            expect(getNonRenderableMergeHRGroupIDs(policy)).toEqual([]);
        });

        it('falls back to data.groups for validity when allGroupIDs has not synced yet', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {groups: ['g1', 'g-deleted']},
                        data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}]},
                    }),
                },
            });
            expect(getNonRenderableMergeHRGroupIDs(policy)).toEqual([]);
        });

        it('leaves the selection alone when the cache has never synced', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {groups: ['g1', 'g2']}, data: {}})},
            });
            expect(getNonRenderableMergeHRGroupIDs(policy)).toEqual([]);
        });
    });

    describe('shouldShowHRConnectionError', () => {
        it('returns false when user is not an admin', () => {
            const policy = makePolicy({
                connections: {gusto: makeGustoConnection({lastSync: {isSuccessful: false, errorDate: new Date().toISOString()}})},
            });
            expect(shouldShowHRConnectionError(policy, false, false)).toBe(false);
        });

        it('returns false for undefined policy', () => {
            expect(shouldShowHRConnectionError(undefined, false, true)).toBe(false);
        });

        it('returns false when no HR provider is connected', () => {
            expect(shouldShowHRConnectionError(makePolicy(), false, true)).toBe(false);
        });

        it('returns true when Merge HR has an authentication error', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'workday'}, lastSync: {isAuthenticationError: true}})},
            });
            expect(shouldShowHRConnectionError(policy, false, true)).toBe(true);
        });

        it('returns true when Merge HR sync status is FAILED', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'workday'}, lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.FAILED}})},
            });
            expect(shouldShowHRConnectionError(policy, false, true)).toBe(true);
        });

        it('returns false when the Merge HR failure came from its own settings and they are now valid', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {integration: 'workday', groups: ['g1']},
                        data: {allGroupIDs: ['g1']},
                        lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.FAILED, isConfigurationError: true},
                    }),
                },
            });
            expect(shouldShowHRConnectionError(policy, false, true)).toBe(false);
        });

        it('returns true when the Merge HR settings failure is still unresolved', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {integration: 'workday', groups: ['g-deleted']},
                        data: {allGroupIDs: ['g1']},
                        lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.FAILED, isConfigurationError: true},
                    }),
                },
            });
            expect(shouldShowHRConnectionError(policy, false, true)).toBe(true);
        });

        it('returns false when Merge HR sync status is DONE', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'workday'}, lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE}})},
            });
            expect(shouldShowHRConnectionError(policy, false, true)).toBe(false);
        });

        it('returns false when Merge HR sync status is SYNCING', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'workday'}, lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.SYNCING}})},
            });
            expect(shouldShowHRConnectionError(policy, false, true)).toBe(false);
        });

        it('returns true when Gusto sync has failed with an error date', () => {
            const policy = makePolicy({
                connections: {gusto: makeGustoConnection({lastSync: {isSuccessful: false, errorDate: new Date().toISOString()}})},
            });
            expect(shouldShowHRConnectionError(policy, false, true)).toBe(true);
        });

        it('returns false when Gusto sync is in progress', () => {
            const policy = makePolicy({
                connections: {gusto: makeGustoConnection({lastSync: {isSuccessful: false, errorDate: new Date().toISOString()}})},
            });
            expect(shouldShowHRConnectionError(policy, true, true)).toBe(false);
        });

        it('returns false for Gusto when last sync was successful', () => {
            const policy = makePolicy({
                connections: {gusto: makeGustoConnection({lastSync: {isSuccessful: true}})},
            });
            expect(shouldShowHRConnectionError(policy, false, true)).toBe(false);
        });

        it('returns true when Zenefits sync has failed with an error date', () => {
            const policy = makePolicy({
                connections: {zenefits: makeZenefitsConnection({lastSync: {isSuccessful: false, errorDate: new Date().toISOString()}})},
            });
            expect(shouldShowHRConnectionError(policy, false, true)).toBe(true);
        });

        it('returns false when Zenefits sync is in progress', () => {
            const policy = makePolicy({
                connections: {zenefits: makeZenefitsConnection({lastSync: {isSuccessful: false, errorDate: new Date().toISOString()}})},
            });
            expect(shouldShowHRConnectionError(policy, true, true)).toBe(false);
        });
    });
});

describe('getHRCardState', () => {
    describe('Gusto', () => {
        it('returns disconnected when policy has no gusto connection', () => {
            const state = getHRCardState({
                policy: makePolicy(),
                connectionName: GUSTO,
                connectionSyncProgress: undefined,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
            });
            expect(state.isConnected).toBe(false);
            expect(state.isSyncInProgress).toBe(false);
            expect(state.hasError).toBe(false);
        });

        it('returns connected when policy has a gusto connection', () => {
            const policy = makePolicy({connections: {[GUSTO]: makeGustoConnection()}});
            const state = getHRCardState({
                policy,
                connectionName: GUSTO,
                connectionSyncProgress: undefined,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
            });
            expect(state.isConnected).toBe(true);
        });

        it('detects sync in progress', () => {
            const policy = makePolicy({connections: {[GUSTO]: makeGustoConnection()}});
            const syncProgress = makeSyncProgress(GUSTO, CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.GUSTO_SYNC_TITLE);
            const state = getHRCardState({
                policy,
                connectionName: GUSTO,
                connectionSyncProgress: syncProgress,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
            });
            expect(state.isSyncInProgress).toBe(true);
            expect(state.syncStageInProgress).toBe(CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.GUSTO_SYNC_TITLE);
        });

        it('detects sync error with backend message', () => {
            const policy = makePolicy({
                connections: {
                    [GUSTO]: makeGustoConnection({lastSync: {isSuccessful: false, errorDate: new Date().toISOString(), errorMessage: 'Token expired'}}),
                },
            });
            const state = getHRCardState({
                policy,
                connectionName: GUSTO,
                connectionSyncProgress: undefined,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
            });
            expect(state.hasError).toBe(true);
            expect(state.lastSyncErrorMessage).toBe('Token expired');
        });

        it('returns undefined lastSyncErrorMessage when no error', () => {
            const policy = makePolicy({
                connections: {[GUSTO]: makeGustoConnection({lastSync: {isSuccessful: true}})},
            });
            const state = getHRCardState({
                policy,
                connectionName: GUSTO,
                connectionSyncProgress: undefined,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
            });
            expect(state.hasError).toBe(false);
            expect(state.lastSyncErrorMessage).toBeUndefined();
        });

        it('does not report sync in progress when stage is JOB_DONE and connection exists', () => {
            const policy = makePolicy({connections: {[GUSTO]: makeGustoConnection()}});
            const syncProgress = makeSyncProgress(GUSTO, CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.JOB_DONE);
            const state = getHRCardState({
                policy,
                connectionName: GUSTO,
                connectionSyncProgress: syncProgress,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
            });
            expect(state.isSyncInProgress).toBe(false);
        });

        it('does not report sync in progress when timestamp is stale', () => {
            const policy = makePolicy({connections: {[GUSTO]: makeGustoConnection()}});
            const syncProgress = makeSyncProgress(GUSTO, CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.GUSTO_SYNC_TITLE, SYNC_TIMEOUT + 5);
            const state = getHRCardState({
                policy,
                connectionName: GUSTO,
                connectionSyncProgress: syncProgress,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
            });
            expect(state.isSyncInProgress).toBe(false);
        });
    });

    describe('Zenefits', () => {
        it('returns connected when policy has a zenefits connection', () => {
            const policy = makePolicy({connections: {[ZENEFITS]: makeZenefitsConnection()}});
            const state = getHRCardState({
                policy,
                connectionName: ZENEFITS,
                connectionSyncProgress: undefined,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
            });
            expect(state.isConnected).toBe(true);
        });
    });

    describe('Merge HR', () => {
        it('returns connected only for the matching slug', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'bamboohr'}})},
            });

            const bamboo = getHRCardState({
                policy,
                connectionName: MERGE_HR,
                connectionSyncProgress: undefined,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
                mergeSlug: 'bamboohr',
            });
            expect(bamboo.isConnected).toBe(true);

            const workday = getHRCardState({
                policy,
                connectionName: MERGE_HR,
                connectionSyncProgress: undefined,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
                mergeSlug: 'workday',
            });
            expect(workday.isConnected).toBe(false);
        });

        it('returns connected for any slug when mergeSlug is not provided', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'bamboohr'}})},
            });
            const state = getHRCardState({
                policy,
                connectionName: MERGE_HR,
                connectionSyncProgress: undefined,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
            });
            expect(state.isConnected).toBe(true);
        });

        it('detects sync in progress from lastSync.syncStatus', () => {
            const policy = makePolicy({
                connections: {
                    [MERGE_HR]: makeMergeHRConnection({
                        config: {integration: 'bamboohr'},
                        lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.SYNCING, syncType: CONST.MERGE.SYNC_TYPE.INITIAL},
                    }),
                },
            });
            const state = getHRCardState({
                policy,
                connectionName: MERGE_HR,
                connectionSyncProgress: undefined,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
                mergeSlug: 'bamboohr',
            });
            expect(state.isSyncInProgress).toBe(true);
            expect(state.isInitialSyncInProgress).toBe(true);
            expect(state.syncStageInProgress).toBeUndefined();
        });

        it('ignores sync progress for a different connection', () => {
            const policy = makePolicy({
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'bamboohr'}})},
            });
            const syncProgress = makeSyncProgress(GUSTO, CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.GUSTO_SYNC_TITLE);
            const state = getHRCardState({
                policy,
                connectionName: MERGE_HR,
                connectionSyncProgress: syncProgress,
                getLocalDateFromDatetime: stubGetLocalDateFromDatetime,
                mergeSlug: 'bamboohr',
            });
            expect(state.isSyncInProgress).toBe(false);
            expect(state.syncStageInProgress).toBeUndefined();
        });
    });
});

describe('getApprovalModeLabel', () => {
    it('returns notSet key when no approval mode is configured', () => {
        const policy = makePolicy();
        expect(getApprovalModeLabel(policy, GUSTO, stubTranslate)).toBe('workspace.merge.notSet');
    });

    it('returns basic label for Gusto basic approval mode', () => {
        const policy = makePolicy({
            connections: {[GUSTO]: makeGustoConnection({config: {approvalMode: CONST.GUSTO.APPROVAL_MODE.BASIC}})},
        });
        expect(getApprovalModeLabel(policy, GUSTO, stubTranslate)).toBe('workspace.merge.approvalModes.basic');
    });

    it('returns manager label for Gusto manager approval mode', () => {
        const policy = makePolicy({
            connections: {[GUSTO]: makeGustoConnection({config: {approvalMode: CONST.GUSTO.APPROVAL_MODE.MANAGER}})},
        });
        expect(getApprovalModeLabel(policy, GUSTO, stubTranslate)).toBe('workspace.merge.approvalModes.manager');
    });

    it('returns custom label for Gusto custom approval mode', () => {
        const policy = makePolicy({
            connections: {[GUSTO]: makeGustoConnection({config: {approvalMode: CONST.GUSTO.APPROVAL_MODE.CUSTOM}})},
        });
        expect(getApprovalModeLabel(policy, GUSTO, stubTranslate)).toBe('workspace.merge.approvalModes.custom');
    });

    it('returns basic label for Merge HR basic approval mode', () => {
        const policy = makePolicy({
            connections: {[MERGE_HR]: makeMergeHRConnection({config: {approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC}})},
        });
        expect(getApprovalModeLabel(policy, MERGE_HR, stubTranslate)).toBe('workspace.merge.approvalModes.basic');
    });

    it('returns notSet for unknown approval mode', () => {
        const policy = makePolicy({
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- intentionally unexpected approval mode value
            connections: {[GUSTO]: makeGustoConnection({config: {approvalMode: 'UNKNOWN_MODE' as GustoConnectionConfig['approvalMode']}})},
        });
        expect(getApprovalModeLabel(policy, GUSTO, stubTranslate)).toBe('workspace.merge.notSet');
    });

    it('returns notSet when policy is null', () => {
        expect(getApprovalModeLabel(undefined, GUSTO, stubTranslate)).toBe('workspace.merge.notSet');
    });
});

describe('getHRCards', () => {
    it('returns Gusto and Zenefits cards first, followed by the Merge HR provider cards', () => {
        const cards = getHRCards(makeGetHRCardsParams());
        expect(cards).toHaveLength(2 + Object.keys(MERGE_HR_PROVIDERS).length);
        expect(cards?.at(0)?.key).toBe('gusto');
        expect(cards?.at(0)?.connectionName).toBe(GUSTO);
        expect(cards?.at(1)?.key).toBe('zenefits');
        expect(cards?.at(1)?.connectionName).toBe(ZENEFITS);
    });

    it('returns all Merge HR provider cards', () => {
        const cards = getHRCards(makeGetHRCardsParams());

        const mergeKeys = Object.keys(MERGE_HR_PROVIDERS);
        for (const slug of mergeKeys) {
            expect(cards.find((c) => c.key === `merge_${slug}`)).toBeDefined();
        }
    });

    it('sets correct routes for a connected Gusto card', () => {
        const policy = makePolicy({connections: {[GUSTO]: makeGustoConnection()}});
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        expect(getRow(cards?.at(0), 'approvalMode')?.route).toBe(ROUTES.WORKSPACE_HR_GUSTO_APPROVAL_MODE.getRoute(POLICY_ID));
        expect(getRow(cards?.at(0), 'finalApprover')?.route).toBe(ROUTES.WORKSPACE_HR_GUSTO_FINAL_APPROVER.getRoute(POLICY_ID));
    });

    it('sets correct routes for a connected Zenefits card', () => {
        const policy = makePolicy({connections: {[ZENEFITS]: makeZenefitsConnection()}});
        const cards = getHRCards(makeGetHRCardsParams({policy}));
        const zenefits = cards.find((c) => c.key === 'zenefits');

        expect(getRow(zenefits, 'approvalMode')?.route).toBe(ROUTES.WORKSPACE_HR_ZENEFITS_APPROVAL_MODE.getRoute(POLICY_ID));
        expect(getRow(zenefits, 'finalApprover')?.route).toBe(ROUTES.WORKSPACE_HR_ZENEFITS_FINAL_APPROVER.getRoute(POLICY_ID));
    });

    it('sets correct routes for a connected Merge HR card', () => {
        const policy = makePolicy({
            connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'bamboohr'}})},
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));
        const bamboo = cards.find((c) => c.key === 'merge_bamboohr');

        expect(getRow(bamboo, 'approvalMode')?.route).toBe(ROUTES.WORKSPACE_HR_MERGE_APPROVAL_MODE.getRoute(POLICY_ID));
        expect(getRow(bamboo, 'finalApprover')?.route).toBe(ROUTES.WORKSPACE_HR_MERGE_FINAL_APPROVER.getRoute(POLICY_ID));
    });

    it('hides the final approver in custom approval, where the connection sets no approvers', () => {
        const cases = [
            {key: 'gusto', connections: {[GUSTO]: makeGustoConnection({config: {approvalMode: CONST.GUSTO.APPROVAL_MODE.CUSTOM, finalApprover: 'admin@test.com'}})}},
            {key: 'zenefits', connections: {[ZENEFITS]: makeZenefitsConnection({config: {approvalMode: CONST.ZENEFITS.APPROVAL_MODE.CUSTOM, finalApprover: 'admin@test.com'}})}},
            {
                key: 'merge_bamboohr',
                connections: {[MERGE_HR]: makeMergeHRConnection({config: {integration: 'bamboohr', approvalMode: CONST.MERGE.APPROVAL_MODE.CUSTOM, finalApprover: 'admin@test.com'}})},
            },
        ];

        for (const {key, connections} of cases) {
            const cards = getHRCards(makeGetHRCardsParams({policy: makePolicy({connections})}));
            const card = cards.find((c) => c.key === key);
            expect(getRow(card, 'approvalMode')).toBeDefined();
            expect(getRow(card, 'finalApprover')).toBeUndefined();
        }
    });

    it('returns the connected Zenefits card even when the Zenefits beta is disabled', () => {
        const policy = makePolicy({
            connections: {
                [ZENEFITS]: makeZenefitsConnection({config: {approvalMode: CONST.ZENEFITS.APPROVAL_MODE.BASIC, finalApprover: 'admin@test.com'}, lastSync: {isSuccessful: true}}),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));
        const zenefits = cards.find((c) => c.key === 'zenefits');

        expect(zenefits?.isConnected).toBe(true);
    });

    it('marks the connected Gusto card as connected with config', () => {
        const policy = makePolicy({
            connections: {
                [GUSTO]: makeGustoConnection({config: {approvalMode: CONST.GUSTO.APPROVAL_MODE.BASIC, finalApprover: 'admin@test.com'}, lastSync: {isSuccessful: true}}),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        expect(cards?.at(0)?.isConnected).toBe(true);
        expect(getRow(cards?.at(0), 'approvalMode')?.title).toBe('workspace.merge.approvalModes.basic');
    });

    it('marks only the matching Merge slug as connected', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({config: {integration: 'bamboohr', approvalMode: CONST.MERGE.APPROVAL_MODE.MANAGER}}),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        const bamboo = cards.find((c) => c.key === 'merge_bamboohr');
        const workday = cards.find((c) => c.key === 'merge_workday');
        const hibob = cards.find((c) => c.key === 'merge_hibob');

        expect(bamboo?.isConnected).toBe(true);
        expect(getRow(bamboo, 'approvalMode')?.title).toBe('workspace.merge.approvalModes.manager');

        expect(workday?.isConnected).toBe(false);

        expect(hibob?.isConnected).toBe(false);
    });

    it('connected Merge card gets lastSyncErrorMessage when sync has failed', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({config: {integration: 'bamboohr'}, lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.FAILED, errorMessage: 'Auth failed'}}),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        const bamboo = cards.find((c) => c.key === 'merge_bamboohr');
        expect(bamboo?.hasError).toBe(true);
        expect(bamboo?.lastSyncErrorMessage).toBe('Auth failed');
    });

    it('keeps the generic sync error off the Merge card when the failure came from its own settings', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({
                    config: {integration: 'bamboohr', groups: ['g1']},
                    data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}], allGroupIDs: ['g1']},
                    lastSync: {
                        syncStatus: CONST.MERGE.SYNC_STATUS.FAILED,
                        errorMessage: 'None of the selected groups exist in your HR system anymore.',
                        isConfigurationError: true,
                    },
                }),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        const bamboo = cards.find((c) => c.key === 'merge_bamboohr');
        expect(bamboo?.hasError).toBe(false);
        expect(bamboo?.lastSyncErrorMessage).toBeUndefined();
        expect(bamboo?.staleGroupsRoute).toBeUndefined();
    });

    it('points the connected Merge card at the group selector when a selected group no longer exists', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({
                    config: {integration: 'bamboohr', groups: ['g1', 'g-deleted']},
                    data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}], allGroupIDs: ['g1']},
                    lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                }),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        const bamboo = cards.find((c) => c.key === 'merge_bamboohr');
        expect(bamboo?.staleGroupsRoute).toBe(ROUTES.WORKSPACE_HR_MERGE_GROUPS.getRoute(POLICY_ID));
        expect(getRow(bamboo, 'groups')?.hasInvalidValue).toBe(true);
    });

    it('leaves the connected Merge card alone when every selected group still exists', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({
                    config: {integration: 'bamboohr', groups: ['g1']},
                    data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}]},
                    lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                }),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        const bamboo = cards.find((c) => c.key === 'merge_bamboohr');
        expect(bamboo?.staleGroupsRoute).toBeUndefined();
        expect(getRow(bamboo, 'groups')?.hasInvalidValue).toBe(false);
    });

    it('disconnected Merge cards do not inherit error state from the connection', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({config: {integration: 'bamboohr'}, lastSync: {isSuccessful: false, errorDate: new Date().toISOString(), errorMessage: 'Auth failed'}}),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        const workday = cards.find((c) => c.key === 'merge_workday');
        expect(workday?.isConnected).toBe(false);
        expect(workday?.hasError).toBe(false);
        expect(workday?.lastSyncErrorMessage).toBeUndefined();
    });

    it('connected Merge card detects sync in progress from lastSync.syncStatus', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({
                    config: {integration: 'bamboohr'},
                    lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.SYNCING, syncType: CONST.MERGE.SYNC_TYPE.INITIAL},
                }),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy, connectionSyncProgress: undefined}));

        const bamboo = cards.find((c) => c.key === 'merge_bamboohr');
        expect(bamboo?.isSyncInProgress).toBe(true);
        expect(bamboo?.isInitialSyncInProgress).toBe(true);
        expect(bamboo?.syncStageInProgress).toBeUndefined();
    });

    it('uses provider icons from params for static providers', () => {
        const gustoIcon: IconAsset = {uri: 'gusto'};
        const trinetIcon: IconAsset = {uri: 'zenefits'};
        const cards = getHRCards(makeGetHRCardsParams({gustoIcon, trinetIcon}));

        expect(cards?.at(0)?.icon).toBe(gustoIcon);
        expect(cards?.at(1)?.icon).toBe(trinetIcon);
    });

    it('uses provider iconUrl for Merge cards', () => {
        const cards = getHRCards(makeGetHRCardsParams());
        const mergeCards = cards.filter((c) => c.key.startsWith('merge_'));

        expect(mergeCards.length).toBeGreaterThan(0);
        for (const card of mergeCards) {
            const providerEntry = Object.entries(MERGE_HR_PROVIDERS).find(([slug]) => `merge_${slug}` === card.key);
            expect(providerEntry).toBeDefined();
            expect(card.icon).toBe(providerEntry?.[1].iconUrl);
        }
    });

    it('maps each config row to its own pending action and errors', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({
                    config: {
                        integration: 'bamboohr',
                        groups: ['g1'],
                        pendingFields: {groups: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                        errorFields: {approvalMode: {error: 'Something went wrong'}},
                    },
                    data: {groups: [{id: 'g1', name: 'Test group', type: 'Department'}]},
                }),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));
        const bamboo = cards.find((c) => c.key === 'merge_bamboohr');

        expect(getRow(bamboo, 'groups')?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
        expect(getRow(bamboo, 'approvalMode')?.errors).toEqual({error: 'Something went wrong'});
        expect(getRow(bamboo, 'finalApprover')?.errors).toBeUndefined();
    });

    it('connected Merge card does not expose completeSetupRoute while initial sync is in progress (no groups in data yet)', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({
                    config: {integration: 'bamboohr', groups: null},
                    data: {},
                    lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.SYNCING, syncType: CONST.MERGE.SYNC_TYPE.INITIAL},
                }),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        const bambooCard = cards.find((c) => c.key === 'merge_bamboohr');
        expect(bambooCard?.isConnected).toBe(true);
        expect(bambooCard?.completeSetupRoute).toBeUndefined();
    });

    it('connected Merge card needing setup exposes completeSetupRoute and no groups summary', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({
                    config: {integration: 'bamboohr', groups: null},
                    data: {groups: [{id: 'g1', name: 'Test group', type: 'Department'}]},
                    lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                }),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        const bambooCard = cards.find((c) => c.key === 'merge_bamboohr');
        expect(bambooCard?.completeSetupRoute).toBe(ROUTES.WORKSPACE_HR_MERGE_GROUPS.getRoute(POLICY_ID));
        expect(getRow(bambooCard, 'groups')?.route).toBe(ROUTES.WORKSPACE_HR_MERGE_GROUPS.getRoute(POLICY_ID));
        expect(getRow(bambooCard, 'groups')?.title).toBeUndefined();
    });

    it('connected Merge card keeps no setup link and no config rows while its copy is unconfirmed', () => {
        // Given a copied connection the server has not confirmed yet
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({
                    config: {integration: 'bamboohr', groups: null, pendingFields: {integration: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}},
                    data: {groups: [{id: 'g1', name: 'Test group', type: 'Department'}]},
                    lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                }),
            },
        });

        // When the cards are built
        const bambooCard = getHRCards(makeGetHRCardsParams({policy})).find((c) => c.key === 'merge_bamboohr');

        // Then the card is busy and offers no way into setup, so no setup write can be queued behind a copy that may still fail
        expect(bambooCard?.isConnected).toBe(true);
        expect(bambooCard?.isSyncInProgress).toBe(true);
        expect(bambooCard?.completeSetupRoute).toBeUndefined();
        expect(bambooCard?.configRows).toEqual([]);
    });

    it('connected Merge card with chosen groups summarizes the selected names and drops completeSetupRoute', () => {
        const policy = makePolicy({
            connections: {
                [MERGE_HR]: makeMergeHRConnection({config: {integration: 'bamboohr', groups: ['g1', 'missing']}, data: {groups: [{id: 'g1', name: 'Test group', type: 'Department'}]}}),
            },
        });
        const cards = getHRCards(makeGetHRCardsParams({policy}));

        const bambooCard = cards.find((c) => c.key === 'merge_bamboohr');
        expect(getRow(bambooCard, 'groups')?.title).toBe('Test group');
        expect(bambooCard?.completeSetupRoute).toBeUndefined();
    });
});
