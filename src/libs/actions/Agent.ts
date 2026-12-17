import {hasAgentFallback, hasAgentRecord, isMappedRealAgentAccountID, resolveAgentAccountID} from '@libs/AgentAccountIDMapping';
import {read, write} from '@libs/API';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {buildAvatarCropResult} from '@libs/AvatarCropUtils';
import {AGENT_AVATARS} from '@libs/Avatars/AgentAvatarCatalog';
import type {CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {rand64} from '@libs/NumberUtils';
import {isRecord} from '@libs/ObjectUtils';
import {getPersonalDetail} from '@libs/PersonalDetailsStore';
import {buildPersonalDetailsUpdate} from '@libs/PersonalDetailsUtils';
import {buildOptimisticChatReport, buildOptimisticCreatedReportAction, generateReportID} from '@libs/ReportUtils';
import type {AvatarSource} from '@libs/UserAvatarUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type NewAgentTemplate from '@src/types/onyx/NewAgentTemplate';
import type PolicyEmployee from '@src/types/onyx/PolicyEmployee';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';

import type {OnyxCollection, OnyxCollectionInputValue, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import {getAllIncludingOngoing as getAllPersistedRequests} from './PersistedRequests';

function openAgentsPage() {
    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.ARE_AGENTS_LOADED>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ARE_AGENTS_LOADED,
            value: true,
        },
    ];

    read(READ_COMMANDS.OPEN_AGENTS_PAGE, null, {finallyData});
}

function openProfilePage() {
    read(READ_COMMANDS.OPEN_PROFILE_PAGE, null);
}

function prepareNewAgentOnyxData(
    currentUserAccountID: number,
    currentUserLogin: string | undefined,
    prompt: string,
    policy?: Policy,
    firstName?: string,
    customExpensifyAvatarID?: string,
    optimisticAvatarURI?: string,
) {
    const optimisticAccountID = Number(generateReportID());

    let avatarURI: string | undefined;
    if (customExpensifyAvatarID) {
        avatarURI = AGENT_AVATARS.resolveURI(customExpensifyAvatarID);
    } else {
        avatarURI = optimisticAvatarURI;
    }

    // Optimistic row for Settings > Agents until BE responds. Omit `login` (server-assigned).
    const optimisticPersonalDetail = {
        accountID: optimisticAccountID,
        displayName: firstName,
        isOptimisticPersonalDetail: true,
        ...(avatarURI ? {avatar: avatarURI, avatarThumbnail: avatarURI} : {}),
    };
    const optimisticPersonalDetailPromise = Onyx.update([buildPersonalDetailsUpdate({[optimisticAccountID]: optimisticPersonalDetail})]);

    // Generate the DM report ID client-side so it can be written to Onyx and opened immediately.
    const optimisticReportID = generateReportID();
    const optimisticChatReport = buildOptimisticChatReport({
        participantList: [currentUserAccountID, optimisticAccountID],
        ownerAccountID: currentUserAccountID,
        optimisticReportID,
        currentUserAccountID,
    });

    // Reuse the client-generated CREATED action ID when CreateAgent creates the DM.
    const createdReportActionID = rand64();
    const optimisticCreatedAction = buildOptimisticCreatedReportAction({
        emailCreatingAction: currentUserLogin ?? CONST.REPORT.OWNER_EMAIL_FAKE,
        currentUserAccountID,
        optimisticReportActionID: createdReportActionID,
    });

    const optimisticData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`,
            value: {
                prompt,
                // A missing workspace account ID must not make a company agent appear personal.
                ownerAccountID: policy ? policy.policyAccountID : currentUserAccountID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                // Screens and lists show these while this agent's personal details are missing in a tab, e.g. after
                // CreateAgent's response removed the temporary details but before the tab learned the real accountID.
                fallbackDisplayName: firstName ?? '',
                ...(avatarURI ? {fallbackAvatar: avatarURI} : {}),
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
            value: {...optimisticChatReport, pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}},
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticReportID}`,
            value: {[optimisticCreatedAction.reportActionID]: optimisticCreatedAction},
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticReportID}`,
            value: {isOptimisticReport: true},
        },
    ];

    // The temporary personal detail is removed here, not by a separate cleanup write, because every write of the personal
    // details list saves the whole list and could drop another tab's newer entries. Success data is applied together
    // with the response, so it normally leaves in the same write that brings in the real agent's details (if that data
    // already arrived through Pusher, success data is applied on its own). The temporary agent record stays until the
    // first tab that holds the real agent's record and server details removes it (replaceOptimisticAgentWithActualAgent),
    // so open agent screens always have an agent to show.
    const successData: AnyOnyxUpdate[] = [
        buildPersonalDetailsUpdate({[optimisticAccountID]: null}),
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
            value: {pendingFields: {createChat: null}},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticReportID}`,
            value: {isOptimisticReport: false},
        },
    ];

    const failureData: AnyOnyxUpdate[] = [
        buildPersonalDetailsUpdate({[optimisticAccountID]: optimisticPersonalDetail}),
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`,
            value: {
                errors: getMicroSecondOnyxErrorWithTranslationKey('agentsPage.error.genericAdd'),
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticReportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticReportID}`,
            value: null,
        },
    ];

    return {optimisticData, successData, failureData, optimisticAccountID, avatarURI, optimisticReportID, createdReportActionID, optimisticPersonalDetailPromise};
}

function createAgent(
    firstName: string | undefined,
    prompt: string,
    currentUserAccountID: number,
    currentUserLogin: string | undefined,
    customExpensifyAvatarID?: string,
    file?: File | CustomRNImageManipulatorResult,
    optimisticAvatarURI?: string,
) {
    const {optimisticData, successData, failureData, optimisticAccountID, avatarURI, optimisticReportID, createdReportActionID, optimisticPersonalDetailPromise} = prepareNewAgentOnyxData(
        currentUserAccountID,
        currentUserLogin,
        prompt,
        undefined,
        firstName,
        customExpensifyAvatarID,
        optimisticAvatarURI,
    );

    write(
        // Flag this as the user's personal agent; the backend makes personal agents a full co-pilot of the creator.
        // optimisticReportID is the owner<->agent DM's optimistic reportID; CreateAgent creates the DM under this exact ID.
        WRITE_COMMANDS.CREATE_AGENT,
        {firstName, prompt, customExpensifyAvatarID, file, optimisticAccountID: String(optimisticAccountID), isPersonalAgent: true, optimisticReportID, createdReportActionID},
        {optimisticData, successData, failureData},
    );

    return {optimisticAccountID, avatarURI, optimisticReportID, optimisticPersonalDetailPromise};
}

function createCompanyAgent(
    currentUserAccountID: number,
    currentUserLogin: string | undefined,
    prompt: string,
    policy: Policy,
    role: ValueOf<typeof CONST.POLICY.ROLE>,
    firstName?: string,
    customExpensifyAvatarID?: string,
    file?: File | CustomRNImageManipulatorResult,
    optimisticAvatarURI?: string,
) {
    const {optimisticData, successData, failureData, optimisticAccountID, avatarURI, optimisticReportID, createdReportActionID, optimisticPersonalDetailPromise} = prepareNewAgentOnyxData(
        currentUserAccountID,
        currentUserLogin,
        prompt,
        policy,
        firstName,
        customExpensifyAvatarID,
        optimisticAvatarURI,
    );

    write(
        WRITE_COMMANDS.CREATE_COMPANY_AGENT,
        {prompt, policyID: policy.id, role, firstName, customExpensifyAvatarID, file, optimisticAccountID, optimisticReportID, createdReportActionID},
        {optimisticData, successData, failureData},
    );

    return {optimisticAccountID, avatarURI, optimisticReportID, optimisticPersonalDetailPromise};
}

/**
 * Stash the template chosen in the "New agent" picker so the custom-agent builder can open pre-filled.
 */
function setNewAgentTemplate(template: NewAgentTemplate) {
    return Onyx.set(ONYXKEYS.NEW_AGENT_TEMPLATE, template);
}

function clearNewAgentTemplate() {
    return Onyx.set(ONYXKEYS.NEW_AGENT_TEMPLATE, null);
}

function clearAgentError(optimisticAccountID: number) {
    Onyx.update([buildPersonalDetailsUpdate({[optimisticAccountID]: null})]);
    Onyx.set(`${ONYXKEYS.COLLECTION.AGENT}${optimisticAccountID}`, null);
}

function clearAgentUpdateError(accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {errors: null, nameErrors: null, promptErrors: null, avatarErrors: null});
}

function clearAgentNameUpdateError(accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {nameErrors: null});
}

function clearAgentPromptUpdateError(accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {promptErrors: null});
}

function clearAgentDeleteError(accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {pendingAction: null, errors: null});
}

/**
 * Another tab's writes reach this tab key by key, so this tab can already resolve an agent's real accountID while its
 * cache does not hold the real agent's personal details or record yet. A write saves the whole value of its key from this
 * tab's cache, so an optimistic write then would replace the real data in every tab: the whole personal details list
 * without the real agent's login, or an agent record without its prompt. Callers still send their request and keep their
 * success and failure data, which the tab running the request queue applies; that tab applied CreateAgent's response, so
 * it holds the real data. They only skip the optimistic writes this tab cannot make yet. That tab also skips them until
 * its request queue drains and CreateAgent's response is written, so a save there shows once the server answers.
 * A caller that already passes a new agent's real accountID gets the same checks.
 */
function getAllowedOptimisticAgentWrites(accountID: number, agentAccountID: number) {
    const isSameAgent = agentAccountID === accountID && !isMappedRealAgentAccountID(agentAccountID);
    return {
        canWritePersonalDetails: isSameAgent || !!getPersonalDetail(agentAccountID)?.login,
        canWriteAgentRecord: isSameAgent || hasAgentRecord(agentAccountID),
    };
}

function updateAgentName(accountID: number, firstName: string, originalFirstName: string) {
    // The caller may still hold an optimistic accountID that was already reconciled while its screen was open.
    const agentAccountID = resolveAgentAccountID(accountID);
    const {canWritePersonalDetails, canWriteAgentRecord} = getAllowedOptimisticAgentWrites(accountID, agentAccountID);
    const optimisticData: AnyOnyxUpdate[] = [];
    if (canWritePersonalDetails) {
        optimisticData.push(buildPersonalDetailsUpdate({[agentAccountID]: {displayName: firstName}}));
    }
    const shouldUpdateFallback = canWriteAgentRecord && hasAgentFallback(agentAccountID);
    if (canWriteAgentRecord) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`,
            value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: null, nameErrors: null, ...(shouldUpdateFallback ? {fallbackDisplayName: firstName} : {})},
        });
    }

    const successData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`,
            value: {pendingAction: null, nameErrors: null},
        },
    ];

    const failureData: AnyOnyxUpdate[] = [
        // Only an optimistic change of the name needs reverting.
        ...(canWritePersonalDetails ? [buildPersonalDetailsUpdate({[agentAccountID]: {displayName: originalFirstName}})] : []),
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`,
            // The fallback is not reverted: a queued request's updates are moved to the real agent's key once its accountID
            // is known, and the fallback only belongs on the temporary record.
            value: {pendingAction: null, nameErrors: getMicroSecondOnyxErrorWithTranslationKey('agentsPage.error.updateName')},
        },
    ];

    write(WRITE_COMMANDS.UPDATE_AGENT_NAME, {agentAccountID, firstName}, {optimisticData, successData, failureData});
}

// Whether an instructions save for this agent is still queued or in flight and will write its prompt on success. The
// queue applies success data in order, so a later save must then carry its own prompt to win, as on the server. A save
// that already finished but whose success data is still held until the queue drains is not visible here.
function hasQueuedPromptWrite(agentAccountID: number): boolean {
    return getAllPersistedRequests().some(
        (request) =>
            request.command === WRITE_COMMANDS.UPDATE_AGENT_PROMPT &&
            resolveAgentAccountID(Number(request.data?.agentAccountID)) === agentAccountID &&
            !!request.successData?.some((update) => isRecord(update.value) && 'prompt' in update.value),
    );
}

function updateAgentPrompt(accountID: number, prompt: string, originalPrompt: string) {
    // The caller may still hold an optimistic accountID that was already reconciled while its screen was open.
    const agentAccountID = resolveAgentAccountID(accountID);
    const onyxKey = `${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`;
    const {canWriteAgentRecord} = getAllowedOptimisticAgentWrites(accountID, agentAccountID);
    const isNewAgentSave = !canWriteAgentRecord || agentAccountID !== accountID || hasAgentFallback(agentAccountID) || hasQueuedPromptWrite(agentAccountID);
    const optimisticData: AnyOnyxUpdate[] = canWriteAgentRecord
        ? [
              {
                  onyxMethod: Onyx.METHOD.MERGE,
                  key: onyxKey,
                  value: {prompt, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: null},
              },
          ]
        : [];

    const successData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: onyxKey,
            // A new agent's saves carry their prompt: one may have skipped its optimistic write, or be moved to the real
            // agent's key once its accountID is known, and a later save must carry its own to win, as on the server, while
            // such a save is still queued. Other saves keep their optimistic prompt, so queued saves don't briefly show an
            // older one.
            value: {...(isNewAgentSave ? {prompt} : {}), pendingAction: null, promptErrors: null},
        },
    ];

    const failureData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: onyxKey,
            // Only an optimistic change of an existing agent's prompt is reverted. In the cases above, the original prompt
            // this screen saw can be older than a queued save that has since succeeded, so the server's value is left to win.
            value: {
                ...(canWriteAgentRecord && !isNewAgentSave ? {prompt: originalPrompt} : {}),
                pendingAction: null,
                promptErrors: getMicroSecondOnyxErrorWithTranslationKey('agentsPage.error.updatePrompt'),
            },
        },
    ];

    write(WRITE_COMMANDS.UPDATE_AGENT_PROMPT, {agentAccountID, prompt}, {optimisticData, successData, failureData});
}

function clearAgentAvatarUpdateError(accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`, {avatarErrors: null});
}

function updateAgentAvatar(
    accountID: number,
    update: {customExpensifyAvatarID: string; uri: string} | {file: File | CustomRNImageManipulatorResult; uri: string},
    currentAvatar: AvatarSource | undefined,
) {
    const isCustomExpensifyAvatar = 'customExpensifyAvatarID' in update;

    // The caller may still hold an optimistic accountID that was already reconciled while its screen was open.
    const agentAccountID = resolveAgentAccountID(accountID);
    const {canWritePersonalDetails, canWriteAgentRecord} = getAllowedOptimisticAgentWrites(accountID, agentAccountID);
    const optimisticData: AnyOnyxUpdate[] = [];
    if (canWritePersonalDetails) {
        optimisticData.push(
            buildPersonalDetailsUpdate({
                [agentAccountID]: {
                    avatar: update.uri,
                    avatarThumbnail: update.uri,
                    pendingFields: {avatar: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    errorFields: {avatar: null},
                },
            }),
        );
    }
    const shouldUpdateFallback = canWriteAgentRecord && hasAgentFallback(agentAccountID);
    if (canWriteAgentRecord) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`,
            value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: null, avatarErrors: null, ...(shouldUpdateFallback ? {fallbackAvatar: update.uri} : {})},
        });
    }

    const successData: AnyOnyxUpdate[] = [
        // Only an optimistic change of the avatar has pending fields to clear in the personal details list.
        ...(canWritePersonalDetails
            ? [
                  buildPersonalDetailsUpdate({
                      [agentAccountID]: {
                          pendingFields: {avatar: null},
                          errorFields: {avatar: null},
                      },
                  }),
              ]
            : []),
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`,
            value: {pendingAction: null, avatarErrors: null},
        },
    ];

    const failureData: AnyOnyxUpdate[] = [
        // Only an optimistic change of the avatar needs reverting.
        ...(canWritePersonalDetails
            ? [
                  buildPersonalDetailsUpdate({
                      [agentAccountID]: {
                          avatar: currentAvatar,
                          avatarThumbnail: typeof currentAvatar === 'string' ? currentAvatar : undefined,
                          pendingFields: {avatar: null},
                          errorFields: {avatar: null},
                      },
                  }),
              ]
            : []),
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`,
            // The fallback is not reverted, for the same reason as in updateAgentName.
            value: {pendingAction: null, avatarErrors: getMicroSecondOnyxErrorWithTranslationKey('agentsPage.error.updateAvatar')},
        },
    ];

    const params = isCustomExpensifyAvatar ? {agentAccountID, customExpensifyAvatarID: update.customExpensifyAvatarID} : {agentAccountID, file: update.file};

    write(WRITE_COMMANDS.UPDATE_AGENT_AVATAR, params, {optimisticData, successData, failureData});
}

function deleteAgent(accountID: number, agentLogin?: string, allPolicies?: OnyxCollection<Policy>, shouldNavigateBack = true, backPath?: Route) {
    // The caller may still hold an optimistic accountID that was already reconciled while its screen was open.
    const agentAccountID = resolveAgentAccountID(accountID);
    const {canWritePersonalDetails, canWriteAgentRecord} = getAllowedOptimisticAgentWrites(accountID, agentAccountID);
    const optimisticData: AnyOnyxUpdate[] = [];
    if (canWriteAgentRecord) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`,
            value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        });
    }
    if (canWritePersonalDetails) {
        // Set accountID to 0 so the agent is not included in personal details list (e.g. so you can't invite an agent that you are deleting)
        optimisticData.push(buildPersonalDetailsUpdate({[agentAccountID]: {accountID: CONST.DEFAULT_NUMBER_ID}}));
    }

    const successData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`,
            value: null,
        },
        buildPersonalDetailsUpdate({[agentAccountID]: null}),
    ];

    const failureData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.AGENT}${agentAccountID}`,
            value: {
                pendingAction: null,
                errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
        // Only an optimistic placeholder needs reverting; restoring details this tab never changed could save a personal
        // details list without the agent's login from a tab that doesn't hold it.
        ...(canWritePersonalDetails ? [buildPersonalDetailsUpdate({[agentAccountID]: {accountID: agentAccountID}})] : []),
    ];

    // The real accountID is known before the queue drains, but the optimistic agent record stays until
    // replaceOptimisticAgentWithActualAgent removes it, which needs the real agent's record and personal details. The
    // DELETE marker hides it online meanwhile. A successful deletion removes the real agent, so its success data also
    // removes the optimistic agent. After a failed one the real agent still exists, so the marker stays and the usual
    // cleanup removes the optimistic agent.
    if (agentAccountID !== accountID) {
        const optimisticAgentKey = `${ONYXKEYS.COLLECTION.AGENT}${accountID}` as const;
        optimisticData.push({onyxMethod: Onyx.METHOD.MERGE, key: optimisticAgentKey, value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}});
        successData.push({onyxMethod: Onyx.METHOD.SET, key: optimisticAgentKey, value: null}, buildPersonalDetailsUpdate({[accountID]: null}));
    }

    // Mark the agent's row pending-delete on every policy it belongs to so workflow cards render
    // the agent's approver row with strikethrough/RBR while DELETE_AGENT is in flight.
    if (agentLogin && allPolicies) {
        for (const policy of Object.values(allPolicies)) {
            if (!policy?.id || !policy.employeeList?.[agentLogin]) {
                continue;
            }
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
            const optimisticEmployees: OnyxCollectionInputValue<PolicyEmployee> = {
                [agentLogin]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            };
            const successEmployees: OnyxCollectionInputValue<PolicyEmployee> = {[agentLogin]: null};
            const failureEmployees: OnyxCollectionInputValue<PolicyEmployee> = {
                [agentLogin]: {
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            };

            optimisticData.push({onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {employeeList: optimisticEmployees}});
            successData.push({onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {employeeList: successEmployees}});
            failureData.push({onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {employeeList: failureEmployees}});
        }
    }

    write(WRITE_COMMANDS.DELETE_AGENT, {agentAccountID}, {optimisticData, successData, failureData});

    // Callers that end the copilot session right after deleting (e.g. deleting the agent you're copiloting into)
    // don't want the extra navigation, since the delegate transition resets navigation on its own.
    if (shouldNavigateBack) {
        Navigation.goBack(backPath ?? ROUTES.SETTINGS_AGENTS);
    }
}

/** Persists an uploaded agent avatar photo in a serialized form that survives a page refresh */
function setNewAgentUploadedAvatar(image: File | CustomRNImageManipulatorResult) {
    return buildAvatarCropResult(image).then((uploadedAvatar) => Onyx.set(ONYXKEYS.AGENT_NEW_AVATAR_DRAFT, {uploadedAvatar}));
}

/** Persists a preset agent avatar choice */
function setNewAgentAvatarPreset(customExpensifyAvatarID: string) {
    return Onyx.set(ONYXKEYS.AGENT_NEW_AVATAR_DRAFT, {customExpensifyAvatarID});
}

/** Clears the agent avatar draft */
function clearNewAgentAvatarDraft() {
    return Onyx.set(ONYXKEYS.AGENT_NEW_AVATAR_DRAFT, null);
}

/**
 * Fetches ready-made agent templates.
 */
function getAgentTemplates() {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_AGENT_TEMPLATES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_AGENT_TEMPLATES,
            value: true,
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_AGENT_TEMPLATES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_AGENT_TEMPLATES,
            value: false,
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_AGENT_TEMPLATES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_AGENT_TEMPLATES,
            value: false,
        },
    ];

    read(READ_COMMANDS.GET_AGENT_TEMPLATES, null, {optimisticData, successData, failureData});
}

export {
    openAgentsPage,
    openProfilePage,
    createAgent,
    createCompanyAgent,
    setNewAgentTemplate,
    clearNewAgentTemplate,
    clearAgentError,
    clearAgentUpdateError,
    clearAgentNameUpdateError,
    clearAgentPromptUpdateError,
    clearAgentAvatarUpdateError,
    clearAgentDeleteError,
    updateAgentName,
    updateAgentPrompt,
    updateAgentAvatar,
    deleteAgent,
    setNewAgentUploadedAvatar,
    setNewAgentAvatarPreset,
    clearNewAgentAvatarDraft,
    getAgentTemplates,
};
