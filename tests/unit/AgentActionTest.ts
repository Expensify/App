import {registerAgentAccountIDMapping, setHeldAgentRecords} from '@libs/AgentAccountIDMapping';
import {write} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import Navigation from '@libs/Navigation/Navigation';
import {isRecord} from '@libs/ObjectUtils';

import {clearAgentAvatarUpdateError, clearAgentUpdateError, createAgent, createCompanyAgent, deleteAgent, updateAgentAvatar, updateAgentName, updateAgentPrompt} from '@userActions/Agent';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type {AnyOnyxUpdate, AnyRequest} from '@src/types/onyx/Request';

import type HybridAppModuleType from '@expensify/react-native-hybrid-app/src/types';
import type {OnyxCollection, OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';

jest.mock('@libs/API');

// The queued requests decide whether an instructions save has to carry its prompt to win over an earlier queued one.
const mockGetAllPersistedRequests = jest.fn<AnyRequest[], []>(() => []);
jest.mock('@userActions/PersistedRequests', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/PersistedRequests'),
    getAllIncludingOngoing: () => mockGetAllPersistedRequests(),
}));

// Whether this tab holds an agent's personal details decides whether a save may write the personal details list.
const mockGetPersonalDetail = jest.fn<{accountID: number; login?: string} | undefined, [number | undefined]>(() => undefined);
jest.mock('@libs/PersonalDetailsStore', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/PersonalDetailsStore'),
    getPersonalDetail: (accountID: number | undefined) => mockGetPersonalDetail(accountID),
}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));

// API initializes Log, which imports this unavailable native module in the Jest environment.
jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {
        isHybridApp: jest.fn<ReturnType<HybridAppModuleType['isHybridApp']>, Parameters<HybridAppModuleType['isHybridApp']>>(() => false),
    },
}));

const mockWrite = jest.mocked(write);
const mockGoBack = jest.mocked(Navigation.goBack);
const mockUpdate = jest.spyOn(Onyx, 'update');

type CapturedUpdate = Omit<AnyOnyxUpdate<OnyxKey>, 'value'> & {value?: unknown};
type WriteOptions = {optimisticData: CapturedUpdate[]; successData: CapturedUpdate[]; failureData: CapturedUpdate[]};

function getWriteOptions(callIndex = 0): WriteOptions {
    const options = mockWrite.mock.calls.at(callIndex)?.at(2);
    if (!options || typeof options !== 'object' || !('optimisticData' in options)) {
        throw new Error('write was not called with optimistic options');
    }

    const {optimisticData, successData, failureData} = options;
    if (optimisticData !== undefined && !Array.isArray(optimisticData)) {
        throw new Error('optimisticData was not an update collection');
    }
    if (successData !== undefined && !Array.isArray(successData)) {
        throw new Error('successData was not an update collection');
    }
    if (failureData !== undefined && !Array.isArray(failureData)) {
        throw new Error('failureData was not an update collection');
    }

    return {
        optimisticData: optimisticData ?? [],
        successData: successData ?? [],
        failureData: failureData ?? [],
    };
}

function findUpdate(updates: CapturedUpdate[], key: OnyxKey): CapturedUpdate | undefined {
    return updates.find((update) => update.key === key);
}

function requireRecord(value: unknown, message: string): Record<string, unknown> {
    if (!isRecord(value)) {
        throw new Error(message);
    }
    return value;
}

function getUpdateRecord(updates: CapturedUpdate[], key: OnyxKey): Record<string, unknown> {
    return requireRecord(findUpdate(updates, key)?.value, `No object update for ${key}`);
}

function getPersonalDetailValue(updates: CapturedUpdate[], accountID: number): unknown {
    return getUpdateRecord(updates, ONYXKEYS.COLLECTION.PERSONAL_DETAILS)[`${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${accountID}`];
}

function getPersonalDetailEntry(updates: CapturedUpdate[], accountID: number): Record<string, unknown> {
    return requireRecord(getPersonalDetailValue(updates, accountID), `No personal detail entry for ${accountID}`);
}

function getOptimisticPersonalDetails(): Record<string, unknown> {
    const personalDetailUpdate = mockUpdate.mock.calls.flatMap(([updates]) => updates).find((update) => update.key === ONYXKEYS.COLLECTION.PERSONAL_DETAILS);
    return requireRecord(personalDetailUpdate?.value, 'No optimistic personal detail update');
}

function getOptimisticAccountID(): number {
    return Number(Object.keys(getOptimisticPersonalDetails()).at(0)?.slice(ONYXKEYS.COLLECTION.PERSONAL_DETAILS.length));
}

function getOptimisticPersonalDetailEntry(accountID: number): Record<string, unknown> {
    return requireRecord(getOptimisticPersonalDetails()[`${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${accountID}`], `No optimistic personal detail entry for ${accountID}`);
}

const OWNER_ACCOUNT_ID = 999;
const OWNER_LOGIN = 'owner@test.com';

describe('createAgent', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUpdate.mockResolvedValue(undefined);
    });

    it('calls write with CREATE_AGENT command and provided params', () => {
        createAgent('My Agent', 'Reject gambling expenses.', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_AGENT, expect.objectContaining({firstName: 'My Agent', prompt: 'Reject gambling expenses.'}), expect.any(Object));
    });

    it('passes undefined firstName through unchanged', () => {
        createAgent(undefined, 'Some prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_AGENT, expect.objectContaining({firstName: undefined, prompt: 'Some prompt'}), expect.any(Object));
    });

    it('optimistic personal detail entry has a positive account ID from generateReportID', () => {
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const accountID = getOptimisticAccountID();

        expect(Number(accountID)).toBeGreaterThan(0);
    });

    it('optimistic personal detail entry stores displayName and marks entry as optimistic', () => {
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const accountID = getOptimisticAccountID();

        expect(getOptimisticPersonalDetailEntry(accountID)).toMatchObject({
            displayName: 'Bot',
            isOptimisticPersonalDetail: true,
        });
    });

    it('optimistic personal detail entry stores undefined displayName when firstName is undefined', () => {
        createAgent(undefined, 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const accountID = getOptimisticAccountID();

        expect(getOptimisticPersonalDetailEntry(accountID)).toMatchObject({
            displayName: undefined,
            isOptimisticPersonalDetail: true,
        });
    });

    it('uses the optimistic account ID for the prompt entry and records the personal owner', () => {
        // Given a personal agent whose ownership is known before the server responds.
        // When the owner creates the agent.
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const {optimisticData} = getWriteOptions();
        const accountID = getOptimisticAccountID();
        const promptUpdate = findUpdate(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${accountID}`);

        // Then the optimistic row joins to the personal detail and the owner can see it immediately.
        expect(promptUpdate?.value).toEqual({
            prompt: 'My prompt',
            ownerAccountID: OWNER_ACCOUNT_ID,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            fallbackDisplayName: 'Bot',
        });
    });

    it('passes customExpensifyAvatarID to write params when provided', () => {
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN, 'bot-avatar--blue');

        expect(mockWrite).toHaveBeenCalledWith(
            WRITE_COMMANDS.CREATE_AGENT,
            expect.objectContaining({firstName: 'Bot', prompt: 'My prompt', customExpensifyAvatarID: 'bot-avatar--blue'}),
            expect.any(Object),
        );
    });

    it('passes file to write params when provided', () => {
        const mockFile = createMock<File>({uri: 'file://photo.jpg', name: 'photo.jpg'});
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN, undefined, mockFile, 'file://photo.jpg');

        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_AGENT, expect.objectContaining({firstName: 'Bot', prompt: 'My prompt', file: mockFile}), expect.any(Object));
    });

    it('uploads file in the CREATE_AGENT call itself — no separate UPDATE_AGENT_AVATAR write', () => {
        const mockFile = createMock<File>({uri: 'file://photo.jpg', name: 'photo.jpg'});
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN, undefined, mockFile, 'file://photo.jpg');

        expect(mockWrite).toHaveBeenCalledTimes(1);
        expect(mockWrite).not.toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_AGENT_AVATAR, expect.anything(), expect.anything());
    });

    it('includes resolved avatar URI in optimistic and failure personal detail data for a preset ID', () => {
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN, 'bot-avatar--blue');

        const {failureData} = getWriteOptions();
        const accountID = getOptimisticAccountID();

        const optimisticEntry = getOptimisticPersonalDetailEntry(accountID);
        expect(optimisticEntry.avatar).toBeTruthy();
        expect(optimisticEntry.avatarThumbnail).toBeTruthy();

        const failureEntry = getPersonalDetailEntry(failureData, accountID);
        expect(failureEntry.avatar).toBeTruthy();
        expect(failureEntry.avatarThumbnail).toBeTruthy();
    });

    it('includes optimisticAvatarURI in optimistic and failure personal detail data for a custom file URI', () => {
        const fileURI = 'file://local-photo.jpg';
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN, undefined, undefined, fileURI);

        const {failureData} = getWriteOptions();
        const accountID = getOptimisticAccountID();

        const optimisticEntry = getOptimisticPersonalDetailEntry(accountID);
        expect(optimisticEntry.avatar).toBe(fileURI);
        expect(optimisticEntry.avatarThumbnail).toBe(fileURI);

        const failureEntry = getPersonalDetailEntry(failureData, accountID);
        expect(failureEntry.avatar).toBe(fileURI);
        expect(failureEntry.avatarThumbnail).toBe(fileURI);
    });

    it('does not include avatar fields in optimistic data when no avatar args are given', () => {
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const accountID = getOptimisticAccountID();

        const entry = getOptimisticPersonalDetailEntry(accountID);
        expect(entry.avatar).toBeUndefined();
        expect(entry.avatarThumbnail).toBeUndefined();
    });

    it('forwards policyID in the write params when provided', () => {
        const policy = {
            ...createRandomPolicy(0),
            id: 'POLICY_42',
        };
        createCompanyAgent(OWNER_ACCOUNT_ID, OWNER_LOGIN, 'My prompt', policy, CONST.POLICY.ROLE.ADMIN, 'Bot');
        expect(mockWrite).toHaveBeenCalledWith(
            WRITE_COMMANDS.CREATE_COMPANY_AGENT,
            expect.objectContaining({firstName: 'Bot', prompt: 'My prompt', policyID: 'POLICY_42'}),
            expect.any(Object),
        );
    });

    it('does not assign the creator as owner while a company agent is pending', () => {
        // Given a workspace whose owner account has not loaded.
        const policy = {...createRandomPolicy(0), policyAccountID: undefined};

        // When the current user creates a company agent from that workspace.
        const {optimisticAccountID} = createCompanyAgent(OWNER_ACCOUNT_ID, OWNER_LOGIN, 'My prompt', policy, CONST.POLICY.ROLE.ADMIN, 'Bot');

        // Then the pending company agent does not qualify as a personal agent.
        const {optimisticData} = getWriteOptions();
        const update = getUpdateRecord(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`);
        expect(update.ownerAccountID).toBeUndefined();
    });

    it('returns the optimistic accountID and avatarURI so callers can chain follow-up navigation', () => {
        const result = createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN, 'bot-avatar--blue');

        expect(result.optimisticAccountID).toEqual(expect.any(Number));
        expect(result.optimisticAccountID).toBeGreaterThan(0);
        expect(result.avatarURI).toBeTruthy();
    });

    it('returns an optimisticReportID for the owner<->agent DM so the caller can navigate immediately', () => {
        const result = createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        expect(result.optimisticReportID).toEqual(expect.any(String));
        expect(result.optimisticReportID).toBeTruthy();
    });

    it('passes the optimistic reportID through to CreateAgent so the DM is created under that exact ID', () => {
        const result = createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_AGENT, expect.objectContaining({optimisticReportID: result.optimisticReportID}), expect.any(Object));
    });

    it('passes createdReportActionID through to CreateAgent matching the key of the optimistic CREATED action, so the DM created action reconciles onto it instead of a duplicate', () => {
        const result = createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const {optimisticData} = getWriteOptions();
        const actionsValue: unknown = optimisticData.find((u) => u.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${result.optimisticReportID}`)?.value;
        if (!actionsValue || typeof actionsValue !== 'object') {
            throw new Error('No reportActions update in optimisticData');
        }
        const createdActionID = Object.keys(actionsValue).at(0);

        expect(createdActionID).toBeTruthy();
        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_AGENT, expect.objectContaining({createdReportActionID: createdActionID}), expect.any(Object));
    });

    it('optimistic data writes the owner<->agent DM report with both participants and a pending createChat field', () => {
        const result = createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const {optimisticData} = getWriteOptions();
        const accountID = getOptimisticAccountID();
        const reportUpdate = optimisticData.find((u) => u.key === `${ONYXKEYS.COLLECTION.REPORT}${result.optimisticReportID}`);

        expect(reportUpdate?.onyxMethod).toBe('set');
        expect(reportUpdate?.value).toHaveProperty(['participants', String(OWNER_ACCOUNT_ID)]);
        expect(reportUpdate?.value).toHaveProperty(['participants', String(accountID)]);
        expect(reportUpdate?.value).toMatchObject({pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}});
    });

    it('optimistic data marks the DM report as optimistic and adds a created action', () => {
        const result = createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const {optimisticData} = getWriteOptions();
        const metadataUpdate = optimisticData.find((u) => u.key === `${ONYXKEYS.COLLECTION.REPORT_METADATA}${result.optimisticReportID}`);
        const actionsUpdate = optimisticData.find((u) => u.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${result.optimisticReportID}`);

        expect(metadataUpdate?.value).toMatchObject({isOptimisticReport: true});
        expect(actionsUpdate?.onyxMethod).toBe('set');
        expect(actionsUpdate?.value).toBeTruthy();
    });

    it('success data clears the pending createChat field and optimistic report flag', () => {
        const result = createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const {successData} = getWriteOptions();
        const reportUpdate = successData.find((u) => u.key === `${ONYXKEYS.COLLECTION.REPORT}${result.optimisticReportID}`);
        const metadataUpdate = successData.find((u) => u.key === `${ONYXKEYS.COLLECTION.REPORT_METADATA}${result.optimisticReportID}`);

        expect(reportUpdate?.value).toMatchObject({pendingFields: {createChat: null}});
        expect(metadataUpdate?.value).toMatchObject({isOptimisticReport: false});
    });

    it('failure data rolls back the optimistic DM report, its actions, and its metadata', () => {
        const result = createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const {failureData} = getWriteOptions();
        const reportUpdate = failureData.find((u) => u.key === `${ONYXKEYS.COLLECTION.REPORT}${result.optimisticReportID}`);
        const actionsUpdate = failureData.find((u) => u.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${result.optimisticReportID}`);
        const metadataUpdate = failureData.find((u) => u.key === `${ONYXKEYS.COLLECTION.REPORT_METADATA}${result.optimisticReportID}`);

        expect(reportUpdate?.value).toBeNull();
        expect(actionsUpdate?.value).toBeNull();
        expect(metadataUpdate?.value).toBeNull();
    });

    it('does not touch the policy when no policyID is provided', () => {
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const {optimisticData, successData, failureData} = getWriteOptions();
        const allKeys: string[] = [...optimisticData, ...successData, ...failureData].map((u) => String(u.key));

        expect(allKeys.some((k) => k.startsWith(ONYXKEYS.COLLECTION.POLICY))).toBe(false);
    });

    it('omits login on the optimistic personal detail entry — the real email is server-assigned', () => {
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN, undefined, undefined, undefined);

        const accountID = getOptimisticAccountID();
        const entry = getOptimisticPersonalDetailEntry(accountID);

        expect(entry.login).toBeUndefined();
    });

    it('does not merge ADD_AGENT_FORM (navigation handles UX after submit)', () => {
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const {optimisticData, successData, failureData} = getWriteOptions();

        expect(optimisticData.some((u) => u.key === ONYXKEYS.FORMS.ADD_AGENT_FORM)).toBe(false);
        expect(successData.some((u) => u.key === ONYXKEYS.FORMS.ADD_AGENT_FORM)).toBe(false);
        expect(failureData.some((u) => u.key === ONYXKEYS.FORMS.ADD_AGENT_FORM)).toBe(false);
    });

    it('stores the name and avatar on the temporary agent record for screens to fall back to', () => {
        // Given a new agent, whose temporary personal details can be removed in a tab before it learns the real accountID
        // When it is created with a name and a preset avatar
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN, 'bot-avatar--blue');

        // Then its temporary record carries both, so screens and lists never show it blank
        const {optimisticData} = getWriteOptions();
        const temporaryAgent = getUpdateRecord(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${getOptimisticAccountID()}`);
        expect(temporaryAgent.fallbackDisplayName).toBe('Bot');
        expect(typeof temporaryAgent.fallbackAvatar).toBe('string');
    });

    it('success data removes the temporary personal detail and leaves the temporary agent record', () => {
        // Given a new agent whose temporary personal detail must leave the personal details list without a separate
        // cleanup write, because every write of that list saves it whole and could drop another tab's newer entries
        // When createAgent builds the CreateAgent request, whose success data is applied together with the response
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        // Then its success data removes the temporary personal detail, so it normally leaves in the same write that brings
        // in the real agent's details, while the temporary agent record stays for replaceOptimisticAgentWithActualAgent to
        // remove once a tab can show the real agent
        const {successData} = getWriteOptions();
        const accountID = getOptimisticAccountID();

        expect(getPersonalDetailValue(successData, accountID)).toBeNull();
        expect(findUpdate(successData, `${ONYXKEYS.COLLECTION.AGENT}${accountID}`)).toBeUndefined();
    });

    it('passes the optimistic accountID through to the server so it can echo a real-ID mapping', () => {
        const result = createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_AGENT, expect.objectContaining({optimisticAccountID: String(result.optimisticAccountID)}), expect.any(Object));
    });

    it('failure data  merges errors onto the prompt entry', () => {
        createAgent('Bot', 'My prompt', OWNER_ACCOUNT_ID, OWNER_LOGIN);

        const {failureData} = getWriteOptions();
        const accountID = getOptimisticAccountID();

        expect(getPersonalDetailEntry(failureData, accountID)).toMatchObject({
            accountID,
            displayName: 'Bot',
            isOptimisticPersonalDetail: true,
        });
        const promptValue = getUpdateRecord(failureData, `${ONYXKEYS.COLLECTION.AGENT}${accountID}`);
        expect(promptValue.errors).toBeTruthy();
    });
});

const TEST_ACCOUNT_ID = 42;

describe('updateAgentName', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(() => {
        // A test may mark a real agent's record as held in this tab; the next one starts without it.
        setHeldAgentRecords({});
    });

    it('calls write with UPDATE_AGENT_NAME command and correct params', () => {
        updateAgentName(TEST_ACCOUNT_ID, 'New Name', 'Old Name');

        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_AGENT_NAME, {agentAccountID: TEST_ACCOUNT_ID, firstName: 'New Name'}, expect.any(Object));
    });

    it('optimistic data updates displayName in personal details for the given accountID', () => {
        updateAgentName(TEST_ACCOUNT_ID, 'New Name', 'Old Name');

        const {optimisticData} = getWriteOptions();
        expect(getPersonalDetailEntry(optimisticData, TEST_ACCOUNT_ID)).toMatchObject({displayName: 'New Name'});
    });

    it('optimistic data sets pendingAction UPDATE and errors null on the prompt key', () => {
        updateAgentName(TEST_ACCOUNT_ID, 'New Name', 'Old Name');

        const {optimisticData} = getWriteOptions();
        const promptUpdate = findUpdate(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`);

        expect(promptUpdate?.value).toMatchObject({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: null});
    });

    it('success data sets pendingAction null on the prompt key', () => {
        updateAgentName(TEST_ACCOUNT_ID, 'New Name', 'Old Name');

        const {successData} = getWriteOptions();
        expect(getUpdateRecord(successData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`).pendingAction).toBeNull();
    });

    it('failure data reverts displayName to originalFirstName in personal details', () => {
        updateAgentName(TEST_ACCOUNT_ID, 'New Name', 'Old Name');

        const {failureData} = getWriteOptions();
        expect(getPersonalDetailEntry(failureData, TEST_ACCOUNT_ID)).toMatchObject({displayName: 'Old Name'});
    });

    it('failure data sets nameErrors (truthy) and pendingAction null on the prompt key', () => {
        updateAgentName(TEST_ACCOUNT_ID, 'New Name', 'Old Name');

        const {failureData} = getWriteOptions();
        const promptValue = getUpdateRecord(failureData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`);

        expect(promptValue.nameErrors).toBeTruthy();
        expect(promptValue.pendingAction).toBeNull();
    });

    it("sends the name but skips the optimistic personal details write while this tab does not hold the real agent's details", () => {
        // Given a tab that already resolves the real accountID from another tab's mapping, but whose personal details list
        // does not hold the real agent yet. A write of that list now would save this tab's whole copy, without the real
        // agent's login, in every tab.
        const optimisticAccountID = 6029384715602938;
        const realAccountID = 8203947561820394;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);

        // When the name is saved from a screen that still shows the temporary agent
        updateAgentName(optimisticAccountID, 'New Name', 'Old Name');

        // Then the request still renames the real agent, nothing is written optimistically and there is nothing to revert,
        // while the result is still applied by the tab that runs the request queue
        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_AGENT_NAME, {agentAccountID: realAccountID, firstName: 'New Name'}, expect.any(Object));
        const {optimisticData, successData, failureData} = getWriteOptions();
        expect(optimisticData).toHaveLength(0);
        expect(findUpdate(failureData, ONYXKEYS.COLLECTION.PERSONAL_DETAILS)).toBeUndefined();
        expect(findUpdate(successData, `${ONYXKEYS.COLLECTION.AGENT}${realAccountID}`)?.value).toMatchObject({pendingAction: null});
        expect(findUpdate(failureData, `${ONYXKEYS.COLLECTION.AGENT}${realAccountID}`)?.value).toMatchObject({pendingAction: null});
    });

    it("writes the real agent's new name optimistically once this tab holds its details", () => {
        // Given a tab that resolves the real accountID and already holds the real agent's details from the server, but not
        // its record yet, so only its personal details list is up to date
        const optimisticAccountID = 6029384715602939;
        const realAccountID = 8203947561820395;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);
        mockGetPersonalDetail.mockImplementationOnce((accountID) => (accountID === realAccountID ? {accountID: realAccountID, login: 'agent@expensify.ai'} : undefined));

        // When the name is saved from a screen that still shows the temporary agent
        updateAgentName(optimisticAccountID, 'New Name', 'Old Name');

        // Then the real agent's name is written optimistically, as for any other agent, but its record is not
        const {optimisticData} = getWriteOptions();
        expect(getPersonalDetailEntry(optimisticData, realAccountID)).toMatchObject({displayName: 'New Name'});
        expect(findUpdate(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${realAccountID}`)).toBeUndefined();
    });

    it("marks the real agent's record optimistically once this tab holds it", () => {
        // Given a tab that resolves the real accountID and already holds the real agent's record, but not its details
        const optimisticAccountID = 6029384715602941;
        const realAccountID = 8203947561820397;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);
        setHeldAgentRecords({[`${ONYXKEYS.COLLECTION.AGENT}${realAccountID}`]: {prompt: 'Book my flights'}});

        // When the name is saved from a screen that still shows the temporary agent
        updateAgentName(optimisticAccountID, 'New Name', 'Old Name');

        // Then the record is marked as updating, while the personal details list is still left alone
        const {optimisticData} = getWriteOptions();
        expect(findUpdate(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${realAccountID}`)?.value).toMatchObject({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE});
        expect(findUpdate(optimisticData, ONYXKEYS.COLLECTION.PERSONAL_DETAILS)).toBeUndefined();
    });

    it("checks what this tab holds also when the caller already passes a new agent's real accountID", () => {
        // Given a screen that moved to a new agent's real accountID while this tab doesn't hold its record or details yet
        const optimisticAccountID = 6029384715602944;
        const realAccountID = 8203947561820400;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);

        // When the name is saved with the real accountID
        updateAgentName(realAccountID, 'New Name', 'Old Name');

        // Then nothing is written optimistically into keys this tab doesn't hold
        const {optimisticData} = getWriteOptions();
        expect(optimisticData).toHaveLength(0);
    });

    it("keeps a new agent's fallback name current when its temporary record is renamed", () => {
        // Given a new agent whose temporary record, which carries a fallback name, is held in this tab
        const optimisticAccountID = 6029384715602945;
        setHeldAgentRecords({[`${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`]: {prompt: 'Book my flights', fallbackDisplayName: 'Old Name'}});

        // When it is renamed before the real accountID is known
        updateAgentName(optimisticAccountID, 'New Name', 'Old Name');

        // Then the fallback name follows the new name. The failure data doesn't touch it: a queued request's updates are
        // moved to the real agent's key once its accountID is known, and the fallback only belongs on the temporary record.
        const {optimisticData, failureData} = getWriteOptions();
        expect(getUpdateRecord(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`).fallbackDisplayName).toBe('New Name');
        expect(getUpdateRecord(failureData, `${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`).fallbackDisplayName).toBeUndefined();
    });

    it('no data set touches EDIT_AGENT_NAME_FORM', () => {
        updateAgentName(TEST_ACCOUNT_ID, 'New Name', 'Old Name');

        const {optimisticData, successData, failureData} = getWriteOptions();

        expect(optimisticData.some((u) => u.key === ONYXKEYS.FORMS.EDIT_AGENT_NAME_FORM)).toBe(false);
        expect(successData.some((u) => u.key === ONYXKEYS.FORMS.EDIT_AGENT_NAME_FORM)).toBe(false);
        expect(failureData.some((u) => u.key === ONYXKEYS.FORMS.EDIT_AGENT_NAME_FORM)).toBe(false);
    });
});

describe('updateAgentPrompt', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(() => {
        // A test may mark a real agent's record as held in this tab; the next one starts without it.
        setHeldAgentRecords({});
    });

    it("keeps an existing agent's queued prompt saves from briefly showing an older prompt", () => {
        // Given an agent that is not new, saved twice while both requests are queued
        updateAgentPrompt(TEST_ACCOUNT_ID, 'First prompt', 'Created prompt');
        updateAgentPrompt(TEST_ACCOUNT_ID, 'Second prompt', 'First prompt');

        // When the first save succeeds while the second one is shown optimistically
        const first = getWriteOptions(0);

        // Then its success data leaves the shown prompt alone
        expect(getUpdateRecord(first.successData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`).prompt).toBeUndefined();
    });

    it('treats an agent created in an earlier session like any existing agent once this tab holds it', () => {
        // Given an agent whose mapping was stored when it was created long ago, and whose record this tab holds
        const optimisticAccountID = 6029384715602946;
        const realAccountID = 8203947561820401;
        const realAgentKey = `${ONYXKEYS.COLLECTION.AGENT}${realAccountID}` as const;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);
        setHeldAgentRecords({[realAgentKey]: {prompt: 'Created prompt'}});

        // When its instructions are saved
        updateAgentPrompt(realAccountID, 'New prompt', 'Created prompt');

        // Then the save is shown optimistically, its success data leaves the prompt alone, and a failure reverts it
        const {optimisticData, successData, failureData} = getWriteOptions();
        expect(getUpdateRecord(optimisticData, realAgentKey).prompt).toBe('New prompt');
        expect(getUpdateRecord(successData, realAgentKey).prompt).toBeUndefined();
        expect(getUpdateRecord(failureData, realAgentKey).prompt).toBe('Created prompt');
    });

    it("carries the prompt of a save made on the real accountID while a new agent's earlier save is still queued", () => {
        // Given a new agent saved once on its temporary accountID, whose success data carries that prompt and is still
        // queued, and a screen that has since moved to the real accountID and holds the real record
        const optimisticAccountID = 6029384715602947;
        const realAccountID = 8203947561820402;
        const realAgentKey = `${ONYXKEYS.COLLECTION.AGENT}${realAccountID}` as const;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);
        setHeldAgentRecords({[realAgentKey]: {prompt: 'Created prompt'}});
        mockGetAllPersistedRequests.mockReturnValueOnce([
            {
                command: WRITE_COMMANDS.UPDATE_AGENT_PROMPT,
                data: {agentAccountID: optimisticAccountID},
                successData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`, value: {prompt: 'First prompt', pendingAction: null}}],
            },
        ]);

        // When the instructions are saved again on the real accountID
        updateAgentPrompt(realAccountID, 'Second prompt', 'Created prompt');

        // Then this save carries its prompt too, so it is applied after the queued one and wins, and a failure doesn't
        // revert to the older prompt this screen saw
        const {successData, failureData} = getWriteOptions();
        expect(getUpdateRecord(successData, realAgentKey).prompt).toBe('Second prompt');
        expect(getUpdateRecord(failureData, realAgentKey).prompt).toBeUndefined();
    });

    it('ends on the newest prompt when an earlier save made before the record arrived is still queued', () => {
        // Given a tab that saves the instructions once before it holds the real agent's record and once after it, while
        // both requests are still queued. The queue runs them in order and applies their success data in that order.
        const optimisticAccountID = 6029384715602943;
        const realAccountID = 8203947561820399;
        const realAgentKey = `${ONYXKEYS.COLLECTION.AGENT}${realAccountID}` as const;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);
        updateAgentPrompt(optimisticAccountID, 'First prompt', 'Created prompt');
        setHeldAgentRecords({[realAgentKey]: {prompt: 'Created prompt'}});
        updateAgentPrompt(optimisticAccountID, 'Second prompt', 'First prompt');

        // When the second save is shown optimistically and both requests then succeed, in order
        const first = getWriteOptions(0);
        const second = getWriteOptions(1);
        const record: Record<string, unknown> = {prompt: 'Created prompt'};
        for (const update of [...second.optimisticData, ...first.successData, ...second.successData]) {
            if (update.key === realAgentKey && isRecord(update.value)) {
                Object.assign(record, update.value);
            }
        }

        // Then the record ends on the newest prompt, as the server does
        expect(record.prompt).toBe('Second prompt');
    });

    it("saves the new prompt through the success data while this tab does not hold the real agent's record", () => {
        // Given a tab that already resolves the real accountID from another tab's mapping, but does not hold the real
        // agent's record yet, so an optimistic merge would save a record without its owner
        const optimisticAccountID = 6029384715602942;
        const realAccountID = 8203947561820398;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);

        // When the instructions are saved from a screen that still shows the temporary agent
        updateAgentPrompt(optimisticAccountID, 'New prompt', 'Old prompt');

        // Then nothing is written optimistically, and the tab that runs the request, which holds the record, saves the new
        // prompt on success; a failure has nothing to revert
        const {optimisticData, successData, failureData} = getWriteOptions();
        expect(optimisticData).toHaveLength(0);
        expect(getUpdateRecord(successData, `${ONYXKEYS.COLLECTION.AGENT}${realAccountID}`)).toMatchObject({prompt: 'New prompt', pendingAction: null});
        expect(getUpdateRecord(failureData, `${ONYXKEYS.COLLECTION.AGENT}${realAccountID}`).prompt).toBeUndefined();
    });

    it('calls write with UPDATE_AGENT_PROMPT command and correct params', () => {
        updateAgentPrompt(TEST_ACCOUNT_ID, 'New prompt', 'Old prompt');

        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_AGENT_PROMPT, {agentAccountID: TEST_ACCOUNT_ID, prompt: 'New prompt'}, expect.any(Object));
    });

    it('optimistic data sets prompt, pendingAction UPDATE, and errors null on the prompt key', () => {
        updateAgentPrompt(TEST_ACCOUNT_ID, 'New prompt', 'Old prompt');

        const {optimisticData} = getWriteOptions();
        const promptUpdate = findUpdate(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`);

        expect(promptUpdate?.value).toMatchObject({prompt: 'New prompt', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: null});
    });

    it('success data sets pendingAction null on the prompt key', () => {
        updateAgentPrompt(TEST_ACCOUNT_ID, 'New prompt', 'Old prompt');

        const {successData} = getWriteOptions();
        expect(getUpdateRecord(successData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`).pendingAction).toBeNull();
    });

    it('failure data reverts prompt to originalPrompt on the prompt key', () => {
        updateAgentPrompt(TEST_ACCOUNT_ID, 'New prompt', 'Old prompt');

        const {failureData} = getWriteOptions();
        expect(getUpdateRecord(failureData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`).prompt).toBe('Old prompt');
    });

    it('failure data sets promptErrors (truthy) and pendingAction null on the prompt key', () => {
        updateAgentPrompt(TEST_ACCOUNT_ID, 'New prompt', 'Old prompt');

        const {failureData} = getWriteOptions();
        const promptValue = getUpdateRecord(failureData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`);

        expect(promptValue.promptErrors).toBeTruthy();
        expect(promptValue.pendingAction).toBeNull();
    });

    it('no data set touches EDIT_AGENT_PROMPT_FORM', () => {
        updateAgentPrompt(TEST_ACCOUNT_ID, 'New prompt', 'Old prompt');

        const {optimisticData, successData, failureData} = getWriteOptions();

        expect(optimisticData.some((u) => u.key === ONYXKEYS.FORMS.EDIT_AGENT_PROMPT_FORM)).toBe(false);
        expect(successData.some((u) => u.key === ONYXKEYS.FORMS.EDIT_AGENT_PROMPT_FORM)).toBe(false);
        expect(failureData.some((u) => u.key === ONYXKEYS.FORMS.EDIT_AGENT_PROMPT_FORM)).toBe(false);
    });
});

describe('deleteAgent', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("does not restore the real agent's details on failure when it did not change them", () => {
        // Given a tab that resolves the real accountID but does not hold the real agent's details yet, so the deletion
        // writes no placeholder for them. Restoring them on failure would merge into a list the tab applying the failure may
        // not hold the real agent in, and save it without the agent's login.
        const optimisticAccountID = 4718293056471830;
        const realAccountID = 4031827465903183;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);

        // When the agent is deleted from a screen that still shows the temporary agent
        deleteAgent(optimisticAccountID, undefined, undefined, false);

        // Then neither the optimistic data nor the failure data writes the real agent's personal detail
        const {optimisticData, failureData} = getWriteOptions();
        const writesRealDetail = (updates: CapturedUpdate[]) =>
            updates.some(
                (update) => update.key === ONYXKEYS.COLLECTION.PERSONAL_DETAILS && isRecord(update.value) && `${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${realAccountID}` in update.value,
            );
        expect(writesRealDetail(optimisticData)).toBe(false);
        expect(writesRealDetail(failureData)).toBe(false);
    });

    it('calls write with DELETE_AGENT command and correct params', () => {
        deleteAgent(TEST_ACCOUNT_ID);

        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.DELETE_AGENT, {agentAccountID: TEST_ACCOUNT_ID}, expect.any(Object));
    });

    it('optimistic data merges pendingAction DELETE on the prompt key', () => {
        deleteAgent(TEST_ACCOUNT_ID);

        const {optimisticData} = getWriteOptions();
        const promptUpdate = findUpdate(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`);

        expect(promptUpdate?.onyxMethod).toBe('merge');
        expect(promptUpdate?.value).toMatchObject({pendingAction: 'delete'});
    });

    it('success data sets the prompt key to null', () => {
        deleteAgent(TEST_ACCOUNT_ID);

        const {successData} = getWriteOptions();
        const promptUpdate = findUpdate(successData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`);

        expect(promptUpdate?.onyxMethod).toBe('set');
        expect(promptUpdate?.value).toBeNull();
    });

    it('success data nulls the personal detail entry', () => {
        deleteAgent(TEST_ACCOUNT_ID);

        const {successData} = getWriteOptions();
        expect(getPersonalDetailValue(successData, TEST_ACCOUNT_ID)).toBeNull();
    });

    it('failure data clears the pendingAction and merges errors on the prompt key', () => {
        deleteAgent(TEST_ACCOUNT_ID);

        const {failureData} = getWriteOptions();
        const promptUpdate = findUpdate(failureData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`);

        expect(promptUpdate?.onyxMethod).toBe('merge');
        expect(promptUpdate?.value).toMatchObject({pendingAction: null});
        expect(getUpdateRecord(failureData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`).errors).toBeTruthy();
    });

    it('calls Navigation.goBack after issuing the write', () => {
        deleteAgent(TEST_ACCOUNT_ID);

        expect(mockGoBack).toHaveBeenCalledTimes(1);
    });

    it('also marks the optimistic agent as deleted when its real accountID is already known', () => {
        // Given a CreateAgent response that registered the real accountID while another request kept the queue from
        // draining, so the agents list still shows the optimistic agent
        const optimisticAccountID = 4718293056471829;
        const realAccountID = 9031827465903182;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);

        // When the agent is deleted through the optimistic accountID the list still holds
        deleteAgent(optimisticAccountID, undefined, undefined, false);

        // Then the request targets the real agent and the optimistic agent is hidden until the result is known. Its cleanup
        // waits for the real agent's personal details, which a successful deletion removes, so only the success clears it.
        // A failed deletion leaves it hidden for that cleanup, because the real agent still exists. The real agent's data is
        // not in this tab yet, so nothing is written to it optimistically.
        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.DELETE_AGENT, {agentAccountID: realAccountID}, expect.any(Object));
        const {optimisticData, successData, failureData} = getWriteOptions();
        expect(findUpdate(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${realAccountID}`)).toBeUndefined();
        expect(findUpdate(optimisticData, ONYXKEYS.COLLECTION.PERSONAL_DETAILS)).toBeUndefined();
        expect(findUpdate(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`)?.value).toStrictEqual({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
        expect(findUpdate(successData, `${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`)).toStrictEqual({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`,
            value: null,
        });
        expect(successData.filter((update) => update.key === ONYXKEYS.COLLECTION.PERSONAL_DETAILS).map((update) => update.value)).toContainEqual({
            [`${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${optimisticAccountID}`]: null,
        });
        expect(findUpdate(failureData, `${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`)).toBeUndefined();
        expect(JSON.stringify(failureData)).not.toContain(String(optimisticAccountID));
    });

    it('marks only the given agent when no real accountID is known for it', () => {
        // Given an accountID that has no registered mapping, like any agent that already exists on the server

        // When it is deleted
        deleteAgent(TEST_ACCOUNT_ID, undefined, undefined, false);

        // Then no other agent key is written
        const {optimisticData, successData, failureData} = getWriteOptions();
        const agentKeys = [...optimisticData, ...successData, ...failureData].map((update) => String(update.key)).filter((key) => key.startsWith(ONYXKEYS.COLLECTION.AGENT));
        expect(new Set(agentKeys)).toStrictEqual(new Set([`${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`]));
    });

    describe('cascade to policies containing the agent', () => {
        const AGENT_EMAIL = 'agent@expensifail.com';
        const OTHER_EMAIL = 'submitter@expensifail.com';
        const OWNER_EMAIL = 'owner@expensifail.com';
        const POLICY_ID = 'POLICY1';
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` satisfies OnyxKey;

        const buildPolicies = (): OnyxCollection<Policy> => ({
            [policyKey]: {
                ...createRandomPolicy(1),
                id: POLICY_ID,
                owner: OWNER_EMAIL,
                approver: OWNER_EMAIL,
                employeeList: {
                    [AGENT_EMAIL]: {email: AGENT_EMAIL, submitsTo: AGENT_EMAIL, forwardsTo: OWNER_EMAIL},
                    [OTHER_EMAIL]: {email: OTHER_EMAIL, submitsTo: AGENT_EMAIL},
                },
            },
        });

        it('marks agent employeeList entry as pending DELETE optimistically', () => {
            deleteAgent(TEST_ACCOUNT_ID, AGENT_EMAIL, buildPolicies());

            const {optimisticData} = getWriteOptions();
            const policyValue = getUpdateRecord(optimisticData, policyKey);
            const employeeList = requireRecord(policyValue.employeeList, 'No employee list in optimistic policy update');
            expect(employeeList[AGENT_EMAIL]).toEqual({pendingAction: 'delete'});
        });

        it('leaves other employees and approver chains untouched so the workflow card still renders', () => {
            deleteAgent(TEST_ACCOUNT_ID, AGENT_EMAIL, buildPolicies());

            const {optimisticData} = getWriteOptions();
            const policyValue = getUpdateRecord(optimisticData, policyKey);
            const employeeList = requireRecord(policyValue.employeeList, 'No employee list in optimistic policy update');
            expect(employeeList[OTHER_EMAIL]).toBeUndefined();
            expect(policyValue.approver).toBeUndefined();
            expect(policyValue.rules).toBeUndefined();
        });

        it('nulls the agent employeeList entry on success', () => {
            deleteAgent(TEST_ACCOUNT_ID, AGENT_EMAIL, buildPolicies());

            const {successData} = getWriteOptions();
            const policyValue = getUpdateRecord(successData, policyKey);
            const employeeList = requireRecord(policyValue.employeeList, 'No employee list in successful policy update');
            expect(employeeList[AGENT_EMAIL]).toBeNull();
        });

        it('restores agent pendingAction with errors on failure', () => {
            deleteAgent(TEST_ACCOUNT_ID, AGENT_EMAIL, buildPolicies());

            const {failureData} = getWriteOptions();
            const policyValue = getUpdateRecord(failureData, policyKey);
            const employeeList = requireRecord(policyValue.employeeList, 'No employee list in failed policy update');
            const agentEntry = requireRecord(employeeList[AGENT_EMAIL], 'No agent entry in failed policy update');
            expect(agentEntry.pendingAction).toBe('delete');
            expect(agentEntry.errors).toBeTruthy();
        });

        it('skips policies that do not contain the agent', () => {
            const policies: OnyxCollection<Policy> = {
                [policyKey]: {
                    ...createRandomPolicy(1),
                    id: POLICY_ID,
                    owner: OWNER_EMAIL,
                    approver: OWNER_EMAIL,
                    employeeList: {[OWNER_EMAIL]: {email: OWNER_EMAIL}},
                },
            };
            deleteAgent(TEST_ACCOUNT_ID, AGENT_EMAIL, policies);

            const {optimisticData} = getWriteOptions();
            expect(optimisticData.find((u) => u.key === policyKey)).toBeUndefined();
        });
    });
});

describe('clearAgentUpdateError', () => {
    let mergeSpy: jest.SpyInstance;

    beforeEach(() => {
        jest.clearAllMocks();
        mergeSpy = jest.spyOn(Onyx, 'merge').mockResolvedValue(undefined);
    });

    afterEach(() => {
        mergeSpy.mockRestore();
    });

    it('calls Onyx.merge on the correct prompt key with errors null', () => {
        clearAgentUpdateError(TEST_ACCOUNT_ID);

        expect(mergeSpy).toHaveBeenCalledWith(`${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`, {avatarErrors: null, errors: null, nameErrors: null, promptErrors: null});
    });
});

describe('updateAgentAvatar (file upload)', () => {
    const mockFile = createMock<File>({uri: 'file://photo.jpg', name: 'photo.jpg'});
    const currentAvatar = 'https://cdn.example.com/old.jpg';

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('calls write with UPDATE_AGENT_AVATAR command and file param', () => {
        updateAgentAvatar(TEST_ACCOUNT_ID, {file: mockFile, uri: 'file://photo.jpg'}, currentAvatar);

        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_AGENT_AVATAR, {agentAccountID: TEST_ACCOUNT_ID, file: mockFile}, expect.any(Object));
    });

    it('optimistic data sets avatar URI, pendingFields UPDATE, and clears errorFields', () => {
        updateAgentAvatar(TEST_ACCOUNT_ID, {file: mockFile, uri: 'file://photo.jpg'}, currentAvatar);

        const {optimisticData} = getWriteOptions();
        const value = getPersonalDetailEntry(optimisticData, TEST_ACCOUNT_ID);
        const pendingFields = requireRecord(value.pendingFields, 'No pending fields in optimistic personal detail update');
        const errorFields = requireRecord(value.errorFields, 'No error fields in optimistic personal detail update');

        expect(value.avatar).toBe('file://photo.jpg');
        expect(value.avatarThumbnail).toBe('file://photo.jpg');
        expect(pendingFields.avatar).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
        expect(errorFields.avatar).toBeNull();
    });

    it('optimistic data clears errors and avatarErrors on the prompt key', () => {
        updateAgentAvatar(TEST_ACCOUNT_ID, {file: mockFile, uri: 'file://photo.jpg'}, currentAvatar);

        const {optimisticData} = getWriteOptions();
        const promptUpdate = findUpdate(optimisticData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`);

        expect(promptUpdate?.value).toMatchObject({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: null, avatarErrors: null});
    });

    it('success data clears pendingFields and errorFields', () => {
        updateAgentAvatar(TEST_ACCOUNT_ID, {file: mockFile, uri: 'file://photo.jpg'}, currentAvatar);

        const {successData} = getWriteOptions();
        const value = getPersonalDetailEntry(successData, TEST_ACCOUNT_ID);
        const pendingFields = requireRecord(value.pendingFields, 'No pending fields in successful personal detail update');
        const errorFields = requireRecord(value.errorFields, 'No error fields in successful personal detail update');

        expect(pendingFields.avatar).toBeNull();
        expect(errorFields.avatar).toBeNull();
    });

    it('failure data reverts avatar to currentAvatar and sets avatarErrors', () => {
        updateAgentAvatar(TEST_ACCOUNT_ID, {file: mockFile, uri: 'file://photo.jpg'}, currentAvatar);

        const {failureData} = getWriteOptions();
        const value = getPersonalDetailEntry(failureData, TEST_ACCOUNT_ID);
        expect(value.avatar).toBe(currentAvatar);
        expect(value.avatarThumbnail).toBe(currentAvatar);
        const promptValue = getUpdateRecord(failureData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`);
        expect(promptValue.avatarErrors).toBeTruthy();
        expect(promptValue.pendingAction).toBeNull();
    });
});

describe('updateAgentAvatar (bot avatar)', () => {
    const BOT_AVATAR_ID = 'bot_avatar_1';
    const BOT_AVATAR_URI = 'https://cdn.example.com/bot_avatar_1.png';
    const currentAvatar = 'https://cdn.example.com/old.jpg';

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('calls write with UPDATE_AGENT_AVATAR command and customExpensifyAvatarID param', () => {
        updateAgentAvatar(TEST_ACCOUNT_ID, {customExpensifyAvatarID: BOT_AVATAR_ID, uri: BOT_AVATAR_URI}, currentAvatar);

        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_AGENT_AVATAR, {agentAccountID: TEST_ACCOUNT_ID, customExpensifyAvatarID: BOT_AVATAR_ID}, expect.any(Object));
    });

    it("sends the avatar but skips the optimistic personal details write while this tab does not hold the real agent's details", () => {
        // Given a tab that already resolves the real accountID from another tab's mapping, but whose personal details list
        // does not hold the real agent yet, so a write of that list would drop the real agent's login in every tab
        const optimisticAccountID = 6029384715602940;
        const realAccountID = 8203947561820396;
        registerAgentAccountIDMapping(optimisticAccountID, realAccountID);

        // When an avatar is picked on a screen that still shows the temporary agent
        updateAgentAvatar(optimisticAccountID, {customExpensifyAvatarID: BOT_AVATAR_ID, uri: BOT_AVATAR_URI}, currentAvatar);

        // Then the request still updates the real agent, and neither the optimistic, success nor failure data write the
        // personal details list: there is nothing of this tab's to clear or revert, and the server's response brings the
        // new avatar
        expect(mockWrite).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_AGENT_AVATAR, {agentAccountID: realAccountID, customExpensifyAvatarID: BOT_AVATAR_ID}, expect.any(Object));
        const {optimisticData, successData, failureData} = getWriteOptions();
        expect(findUpdate(optimisticData, ONYXKEYS.COLLECTION.PERSONAL_DETAILS)).toBeUndefined();
        expect(findUpdate(successData, ONYXKEYS.COLLECTION.PERSONAL_DETAILS)).toBeUndefined();
        expect(findUpdate(failureData, ONYXKEYS.COLLECTION.PERSONAL_DETAILS)).toBeUndefined();
    });

    it('optimistic data sets avatar URI for bot avatar', () => {
        updateAgentAvatar(TEST_ACCOUNT_ID, {customExpensifyAvatarID: BOT_AVATAR_ID, uri: BOT_AVATAR_URI}, currentAvatar);

        const {optimisticData} = getWriteOptions();
        const value = getPersonalDetailEntry(optimisticData, TEST_ACCOUNT_ID);
        const pendingFields = requireRecord(value.pendingFields, 'No pending fields in optimistic personal detail update');

        expect(value.avatar).toBe(BOT_AVATAR_URI);
        expect(value.avatarThumbnail).toBe(BOT_AVATAR_URI);
        expect(pendingFields.avatar).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
    });

    it('failure data reverts avatar and sets avatarErrors', () => {
        updateAgentAvatar(TEST_ACCOUNT_ID, {customExpensifyAvatarID: BOT_AVATAR_ID, uri: BOT_AVATAR_URI}, currentAvatar);

        const {failureData} = getWriteOptions();
        const value = getPersonalDetailEntry(failureData, TEST_ACCOUNT_ID);
        expect(value.avatar).toBe(currentAvatar);
        expect(getUpdateRecord(failureData, `${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`).avatarErrors).toBeTruthy();
    });
});

describe('clearAgentAvatarUpdateError', () => {
    let mergeSpy: jest.SpyInstance;

    beforeEach(() => {
        jest.clearAllMocks();
        mergeSpy = jest.spyOn(Onyx, 'merge').mockResolvedValue(undefined);
    });

    afterEach(() => {
        mergeSpy.mockRestore();
    });

    it('calls Onyx.merge on the correct prompt key with avatarErrors null', () => {
        clearAgentAvatarUpdateError(TEST_ACCOUNT_ID);

        expect(mergeSpy).toHaveBeenCalledWith(`${ONYXKEYS.COLLECTION.AGENT}${TEST_ACCOUNT_ID}`, {avatarErrors: null});
    });
});
