import {clearDraftValues} from '@libs/actions/FormActions';
import {getImportFailedFinalModal} from '@libs/actions/ImportSpreadsheet';
// Namespace import on purpose. `rulesdir/no-api-side-effects-method` only matches member calls, so importing
// `makeRequestWithSideEffects` by name would quietly switch that guardrail off.
import * as API from '@libs/API';
import {waitForWrites} from '@libs/API';
import type {
    AddPolicyAgentRuleParams,
    ApplyToExistingDataParams,
    DeletePolicyAgentRuleParams,
    DeleteRuleParams,
    GenerateRuleParams,
    GetAgentRuleSuggestionsParams,
    ImportMerchantRulesSpreadsheetParams,
    SetRuleParams,
    UpdatePolicyAgentRuleParams,
} from '@libs/API/parameters';
import type OpenPolicyRulesPageParams from '@libs/API/parameters/OpenPolicyRulesPageParams';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import {getAccountID} from '@libs/Network/NetworkStore';
import {getIsOffline, subscribe as subscribeToNetworkState} from '@libs/NetworkState';
import {rand64} from '@libs/NumberUtils';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';
import {getLastVisibleAction, getLastVisibleMessageFailureData, getReportActionText} from '@libs/ReportActionsUtils';
import {buildOptimisticAddCommentReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxValues} from '@src/ONYXKEYS';
import type {GeneratedRuleState, GeneratedRuleType} from '@src/types/onyx/GeneratedRule';
import type {ImportFinalModal} from '@src/types/onyx/ImportedSpreadsheet';
import type Policy from '@src/types/onyx/Policy';
import type {AgentRule, CodingRule} from '@src/types/onyx/Policy';
import type {OnyxData} from '@src/types/onyx/Request';
import type Rule from '@src/types/onyx/Rule';
import type {RuleBody} from '@src/types/onyx/Rule';

import type {OnyxCollection, OnyxMultiSetInput, OnyxUpdate} from 'react-native-onyx';

import {Str} from 'expensify-common';
import Onyx from 'react-native-onyx';

/** A merchant rule built from an imported file, keyed by a client-generated ruleID */
type ImportedMerchantRule = Omit<CodingRule, 'ruleID' | 'pendingAction' | 'errors'>;

/** Asks RuleBot to apply an agent rule to the workspace's existing expenses, with a comment from the admin in #admins */
type ApplyToExistingDataRequest = {
    /** The workspace's #admins room, where the comment goes */
    adminsRoomID: string | undefined;

    /** RuleBot's account, which the comment mentions */
    ruleBotAccountID: number | undefined;

    /** The admin who posts the comment */
    currentUserAccountID: number;
};

type ApplyToExistingDataOnyxKey = typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS;

const RULES_FETCH_TIMEOUT_MS = 30 * 1000;

type RulesFetchStatus = OnyxValues[typeof ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS];
type RuleKey = `${typeof ONYXKEYS.COLLECTION.RULE}${string}`;

type PendingRulesFetch = {
    accountID: ReturnType<typeof getAccountID>;
    finish: () => Promise<void>;
    isFinishing?: boolean;
    canRetry?: boolean;
};

const pendingRulesFetches = new Map<string, PendingRulesFetch>();

function isRuleKey(key: string): key is RuleKey {
    return key.startsWith(ONYXKEYS.COLLECTION.RULE) && key !== ONYXKEYS.COLLECTION.RULE;
}

function getPolicyRulesSnapshotUpdates(policyID: string, snapshot: Record<string, Rule>, cachedRules: OnyxCollection<Rule>): OnyxMultiSetInput {
    const updates: OnyxMultiSetInput = {};
    const {POLICY} = CONST.RULES.SCOPE;
    const isRuleForPolicy = (rule: Rule | undefined) => rule?.scope === POLICY && rule.scopeID === policyID;
    const canReplaceCachedRule = (rule: Rule | undefined) => !rule || (isRuleForPolicy(rule) && !rule.pendingAction && !rule.errors);

    for (const key in cachedRules) {
        if (!Object.hasOwn(cachedRules, key)) {
            continue;
        }
        const rule = cachedRules[key];
        if (rule && canReplaceCachedRule(rule) && isRuleKey(key) && !Object.hasOwn(snapshot, key)) {
            updates[key] = null;
        }
    }
    for (const [key, rule] of Object.entries(snapshot)) {
        if (isRuleForPolicy(rule) && isRuleKey(key) && canReplaceCachedRule(cachedRules?.[key])) {
            updates[key] = rule;
        }
    }
    return updates;
}

/** Refreshes one workspace without replacing the rules for other workspaces or accounts. */
async function getPolicyRules(policyID: string | undefined) {
    if (!policyID || getIsOffline()) {
        return;
    }

    const key = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}${policyID}` as const;
    const {FAILED, LOADED, LOADING} = CONST.RULES.FETCH_STATUS;
    const command = SIDE_EFFECT_REQUEST_COMMANDS.GET_RULES;
    // A fetch can outlive sign-out or a copilot switch and must not update the next account's status or rules.
    const accountID = getAccountID();
    const pendingFetch = pendingRulesFetches.get(policyID);
    if (pendingFetch && pendingFetch.accountID === accountID && !pendingFetch.isFinishing && !pendingFetch.canRetry) {
        return;
    }
    pendingFetch?.finish();

    let timeout: ReturnType<typeof setTimeout> | undefined;
    let unsubscribeFromNetwork: (() => void) | undefined;
    let unsubscribeFromStatus: (() => void) | undefined;
    let unsubscribeFromRules: (() => void) | undefined;
    const finishFetch = async (status?: RulesFetchStatus, didTimeout = false) => {
        const fetch = pendingRulesFetches.get(policyID);
        if (fetch?.finish !== finishFetch || (status && fetch.isFinishing)) {
            return;
        }
        if (didTimeout) {
            fetch.canRetry = true;
        } else {
            fetch.isFinishing = true;
            clearTimeout(timeout);
        }
        // A cache clear can remove the status before our subscription hears about it.
        const currentStatus = status ? await readOnceOnyxValue(key) : undefined;
        if (pendingRulesFetches.get(policyID) !== fetch || (didTimeout && (fetch.isFinishing || !fetch.canRetry))) {
            return;
        }

        const hasSameCache = !!currentStatus && accountID === getAccountID();
        if (!didTimeout || !hasSameCache) {
            pendingRulesFetches.delete(policyID);
            unsubscribeFromNetwork?.();
            unsubscribeFromStatus?.();
            unsubscribeFromRules?.();
        }
        if (status && hasSameCache && currentStatus !== LOADED) {
            await Onyx.set(key, status);
        }
    };
    const isCurrentFetch = () => {
        const fetch = pendingRulesFetches.get(policyID);
        return fetch?.finish === finishFetch && !fetch.isFinishing && accountID === getAccountID();
    };

    // Let reconnect start a new fetch even if the interrupted request never settles.
    unsubscribeFromNetwork = subscribeToNetworkState(() => {
        if (!getIsOffline()) {
            return;
        }
        finishFetch(FAILED);
    });
    const fetchState: PendingRulesFetch = {accountID, finish: finishFetch};
    pendingRulesFetches.set(policyID, fetchState);
    let status: RulesFetchStatus = FAILED;
    try {
        const previousStatus = await readOnceOnyxValue(key);
        if (!isCurrentFetch()) {
            return;
        }
        // Stop the UI wait even when writes are queued, but let this attempt complete.
        timeout = setTimeout(() => {
            finishFetch(FAILED, true);
        }, RULES_FETCH_TIMEOUT_MS);
        if (previousStatus !== LOADED) {
            await Onyx.set(key, LOADING);
        }
        if (!isCurrentFetch()) {
            return;
        }
        // Cancel on cache clear even if the screen that started the fetch has unmounted.
        const statusConnection = Onyx.connectWithoutView({
            key,
            callback: (value) => {
                if (value) {
                    return;
                }
                finishFetch();
            },
        });
        unsubscribeFromStatus = () => statusConnection.unsubscribe();
        await waitForWrites(command);
        if (!isCurrentFetch()) {
            return;
        }

        let cachedRules: OnyxCollection<Rule>;
        let didRulesChange = false;
        const {promise: rulesReady, resolve: resolveRulesReady} = Promise.withResolvers<void>();
        // Fetches can outlive their screens, and a before-and-after comparison misses rules added and deleted in between.
        const rulesConnection = Onyx.connectWithoutView({
            key: ONYXKEYS.COLLECTION.RULE,
            callback: (rules) => {
                cachedRules = rules;
                didRulesChange = true;
                resolveRulesReady();
            },
        });
        unsubscribeFromRules = () => {
            rulesConnection.unsubscribe();
            resolveRulesReady();
        };
        await rulesReady;

        const fetchAndApplyRules = async (shouldRetry: boolean): Promise<void> => {
            if (!isCurrentFetch()) {
                return;
            }
            didRulesChange = false;
            // eslint-disable-next-line rulesdir/no-api-side-effects-method -- Scoped GetRules returns a snapshot outside onyxData.
            const response = await API.makeRequestWithSideEffects(command, {scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID});
            if (!isCurrentFetch()) {
                return;
            }
            if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS || !response.rules || typeof response.rules !== 'object' || Array.isArray(response.rules)) {
                Log.hmmm('[Rules] GetRules returned no usable snapshot', {policyID, jsonCode: response?.jsonCode});
                return;
            }

            // Writes queued during the fetch can make the snapshot stale before it lands.
            await waitForWrites(command);
            if (!isCurrentFetch()) {
                return;
            }
            const flagSnapshots = await readOnceOnyxValue(ONYXKEYS.COLLECTION.POLICY_CATEGORY_FLAG_SNAPSHOT);
            // Cache clear drops the status before notifying subscribers, so confirm it before applying the snapshot.
            const currentStatus = await readOnceOnyxValue(key);
            if (!currentStatus) {
                finishFetch();
                return;
            }
            if (!isCurrentFetch()) {
                return;
            }
            // Stock Onyx can't tell which workspace changed without scanning each snapshot.
            if (didRulesChange) {
                if (shouldRetry) {
                    await waitForWrites(command);
                    await fetchAndApplyRules(false);
                }
                return;
            }

            // Onyx publishes the snapshot before persisting it.
            clearTimeout(timeout);
            fetchState.canRetry = false;
            rulesConnection.unsubscribe();
            const updates = getPolicyRulesSnapshotUpdates(policyID, response.rules, cachedRules);
            const newSnapshotKey = `${ONYXKEYS.COLLECTION.POLICY_CATEGORY_FLAG_SNAPSHOT}${rand64()}` as const;
            // Retire old markers with stale rows and save the new marker with replacement rows.
            const staleSnapshots = Object.fromEntries(
                Object.entries(flagSnapshots ?? {})
                    .filter(([, snapshotPolicyID]) => snapshotPolicyID === policyID)
                    .map(([snapshotKey]) => [snapshotKey, null]),
            );
            updates[newSnapshotKey] = policyID;
            await Onyx.multiSet({...updates, ...staleSnapshots});
            status = LOADED;
        };
        await fetchAndApplyRules(true);
    } catch (error) {
        Log.hmmm('[Rules] Failed to fetch workspace rules', {policyID, error: String(error)});
    } finally {
        await finishFetch(status);
    }
}

/** Fetches a workspace's rules again after a write that may have changed them, so readers wait for the new snapshot instead of trusting the one already loaded */
async function refetchPolicyRules(policyID: string) {
    // A fetch already on its way could return a snapshot from before the write
    await pendingRulesFetches.get(policyID)?.finish();

    // getPolicyRules sends nothing offline
    const key = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}${policyID}` as const;
    if (getIsOffline()) {
        await Onyx.set(key, CONST.RULES.FETCH_STATUS.FAILED);
        return;
    }

    // getPolicyRules keeps a loaded status while it fetches. It starts in the same tick as the check above, so a disconnect after this point marks
    // its fetch failed instead of leaving the status loading with nothing sent.
    const statusUpdate = Onyx.set(key, CONST.RULES.FETCH_STATUS.LOADING);
    getPolicyRules(policyID);
    await statusUpdate;
}

/**
 * Fetches policy rules data when the rules page is opened.
 * @param policyID - The ID of the policy to fetch rules for
 */
function openPolicyRulesPage(policyID: string | undefined) {
    if (!policyID) {
        Log.warn('Invalid params for openPolicyRulesPage', {policyID});
        return;
    }
    const params: OpenPolicyRulesPageParams = {policyID};

    API.read(READ_COMMANDS.OPEN_POLICY_RULES_PAGE, params);
}

/**
 * Fetches ready-made agent rule suggestions for the add-agent-rule Suggestions tab.
 */
function getAgentRuleSuggestions(policyID: string | undefined) {
    if (!policyID) {
        Log.warn('Invalid params for getAgentRuleSuggestions', {policyID});
        return;
    }

    const params: GetAgentRuleSuggestionsParams = {policyID};
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_AGENT_RULE_SUGGESTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_AGENT_RULE_SUGGESTIONS,
            value: true,
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_AGENT_RULE_SUGGESTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_AGENT_RULE_SUGGESTIONS,
            value: false,
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_AGENT_RULE_SUGGESTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_AGENT_RULE_SUGGESTIONS,
            value: false,
        },
    ];

    API.read(READ_COMMANDS.GET_AGENT_RULE_SUGGESTIONS, params, {optimisticData, successData, failureData});
}

/**
 * Creates or updates a rule of any kind. Editing a rule reuses its `ruleID`, since the rules engine has no separate update command.
 * @param policyID - The ID of the policy the rule belongs to
 * @param ruleBody - The triggers, filters and actions to store, built by whichever editor owns this kind of rule
 * @param priority - Determines the order rules are applied in when more than one matches
 * @param ruleID - The ID of the rule being edited, or undefined to create one
 * @param existingRule - The rule being edited, restored on failure
 * @param shouldUpdateMatchingTransactions - Whether to apply the rule to transactions that already match it
 */
function setRule(policyID: string, ruleBody: RuleBody | undefined, priority: number, ruleID?: string, existingRule?: Rule, shouldUpdateMatchingTransactions = false) {
    if (!policyID || !ruleBody) {
        Log.warn('Invalid params for setRule', {policyID, ruleID});
        return;
    }

    const isEditing = !!ruleID;
    const targetRuleID = ruleID ?? rand64();
    const ruleKey = `${ONYXKEYS.COLLECTION.RULE}${targetRuleID}` as const;
    const created = existingRule?.created ?? new Date().toISOString();
    // A rule migrated from the old policy rules carries a higher priority than anything this editor creates, and
    // priority is what decides which of two matching rules the engine applies last. Saving the editor's priority
    // over it would change which tax an expense ends up with on an edit that never touched the tax.
    const resolvedPriority = existingRule?.priority ?? priority;

    // Shared between the optimistic rule and the request so the rule shown while offline matches what the server saves.
    const ruleScope = {scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID, priority: resolvedPriority};

    const optimisticRule: Rule = {
        ...ruleBody,
        ...ruleScope,
        created,
        pendingAction: isEditing ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.RULE> = {
        // SET rather than MERGE: clearing a field removes its action, and a merge would leave the stale one behind.
        optimisticData: [{onyxMethod: Onyx.METHOD.SET, key: ruleKey, value: {...optimisticRule, errors: null}}],
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key: ruleKey, value: {pendingAction: null, errors: null}}],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ruleKey,
                // Keep the rule visible with its error so the admin can retry or dismiss it, restoring the pre-edit value.
                value: {
                    ...(isEditing && existingRule ? existingRule : optimisticRule),
                    pendingAction: isEditing ? null : CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        ],
    };

    const parameters: SetRuleParams = {
        ...ruleScope,
        ruleID: targetRuleID,
        // FormData cannot carry an object, so the rule body goes over the wire as a string.
        value: JSON.stringify(ruleBody),
        shouldUpdateMatchingTransactions,
    };

    API.write(WRITE_COMMANDS.SET_RULE, parameters, onyxData);
}

/**
 * Imports coding rules into the given policy in bulk, and resolves whether the server saved them.
 * @param policyID - The ID of the policy to import the rules into
 * @param rules - Coding rule values keyed by client-generated ruleID
 */
async function importMerchantRules(policyID: string, rules: Record<string, ImportedMerchantRule>): Promise<boolean> {
    // The API rejects an empty rules object
    if (Object.keys(rules).length === 0) {
        return false;
    }

    const parameters: ImportMerchantRulesSpreadsheetParams = {
        policyID,
        rules: JSON.stringify(rules),
    };

    try {
        // We need the server result immediately so the initiating page can show the final confirmation modal
        // without storing transient modal state in Onyx.
        // eslint-disable-next-line rulesdir/no-api-side-effects-method
        const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.IMPORT_MERCHANT_RULES_SPREADSHEET, parameters);

        // A server that answered with an error saved nothing, so the rules read earlier are still complete
        if (response?.jsonCode !== undefined) {
            return response.jsonCode === CONST.JSON_CODE.SUCCESS;
        }
    } catch {
        // Like a response without a jsonCode, a request that threw got no answer, so it's handled below
    }

    // Without an answer the server may have saved the import, so readers check for duplicates against a new snapshot
    await refetchPolicyRules(policyID);
    return false;
}

/**
 * Imports coding rules parsed from a spreadsheet into the given policy in bulk
 * @param policyID - The ID of the policy to import the rules into
 * @param rules - Coding rule values keyed by client-generated ruleID
 * @param invalidCategoryCount - Number of imported categories that don't exist on the policy, reported in the confirmation modal
 * @param invalidVendorCount - Number of imported vendors that don't exist on the policy, reported in the confirmation modal
 */
async function importMerchantRulesSpreadsheet(policyID: string, rules: Record<string, ImportedMerchantRule>, invalidCategoryCount = 0, invalidVendorCount = 0): Promise<ImportFinalModal> {
    const importFinalModal: ImportFinalModal = {
        titleKey: 'spreadsheet.importSuccessfulTitle',
        promptKey: 'spreadsheet.importMerchantRulesSuccessfulDescription',
        promptKeyParams: {count: Object.keys(rules).length},
        ...(invalidCategoryCount > 0 && {
            pendingMessageKey: 'spreadsheet.importMerchantRulesSkippedCategories',
            pendingMessageKeyParams: {count: invalidCategoryCount},
        }),
        ...(invalidVendorCount > 0 && {
            secondaryPendingMessageKey: 'spreadsheet.importMerchantRulesSkippedVendors',
            secondaryPendingMessageKeyParams: {count: invalidVendorCount},
        }),
    };

    const isSuccessful = await importMerchantRules(policyID, rules);
    return isSuccessful ? importFinalModal : getImportFailedFinalModal();
}

/**
 * Asks which of a policy's expenses a rule would apply to.
 *
 * The previous answer is cleared first. The collection is keyed by transaction, so without the clear a preview
 * that matches fewer expenses than the last one keeps showing the ones it no longer matches.
 */
function getTransactionsMatchingRule(policyID: string, filters: string) {
    Onyx.setCollection(ONYXKEYS.COLLECTION.RULE_MATCHING_TRANSACTION, {});

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_POLICY_CODING_RULES_PREVIEW>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_POLICY_CODING_RULES_PREVIEW,
            value: true,
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_POLICY_CODING_RULES_PREVIEW>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_POLICY_CODING_RULES_PREVIEW,
            value: false,
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.IS_LOADING_POLICY_CODING_RULES_PREVIEW>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.IS_LOADING_POLICY_CODING_RULES_PREVIEW,
            value: false,
        },
    ];

    return API.read(READ_COMMANDS.GET_TRANSACTIONS_MATCHING_RULE, {scope: CONST.RULES.SCOPE.POLICY, scopeID: policyID, filters}, {optimisticData, successData, failureData});
}

/**
 * Deletes a rule of any kind
 * @param ruleID - The ID of the rule to delete
 * @param rule - The rule being deleted, restored on failure
 */
function deleteRule(ruleID: string, rule: Rule | undefined) {
    if (!ruleID) {
        Log.warn('Invalid params for deleteRule', {ruleID});
        return;
    }

    const ruleKey = `${ONYXKEYS.COLLECTION.RULE}${ruleID}` as const;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.RULE> = {
        optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: ruleKey, value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null}}],
        successData: [{onyxMethod: Onyx.METHOD.SET, key: ruleKey, value: null}],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ruleKey,
                value: rule ? {...rule, pendingAction: null, errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')} : null,
            },
        ],
    };

    const parameters: DeleteRuleParams = {ruleID};

    API.write(WRITE_COMMANDS.DELETE_RULE, parameters, onyxData);
}

const PROMPT_ERROR_BY_STATE: Partial<Record<GeneratedRuleState, TranslationPaths>> = {
    [CONST.GENERATED_RULE.STATE.UNSUPPORTED]: 'workspace.rules.newRule.promptErrors.unsupported',
    [CONST.GENERATED_RULE.STATE.MULTIPLE_RULES]: 'workspace.rules.newRule.promptErrors.multipleRules',
    [CONST.GENERATED_RULE.STATE.UNINTELLIGIBLE]: 'workspace.rules.newRule.promptErrors.unintelligible',
    [CONST.GENERATED_RULE.STATE.AGENT_RULE]: 'workspace.rules.newRule.promptErrors.unsupported',
};

/**
 * Asks Concierge to turn a description into rule form values. The answer carries its own rule type, which can differ
 * from `ruleType`. The response only confirms that the server queued the job. The answer arrives later under
 * `ONYXKEYS.GENERATED_RULE`. Therefore the form stays in the loading state until the answer arrives.
 * @returns the generationID the answer carries
 */
function generateRule(policyID: string, prompt: string, ruleType?: GeneratedRuleType): string {
    const generationID = rand64();
    type GenerateRuleKey = typeof ONYXKEYS.FORMS.NEW_RULE_PROMPT_FORM | typeof ONYXKEYS.GENERATED_RULE;

    const optimisticData: Array<OnyxUpdate<GenerateRuleKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.NEW_RULE_PROMPT_FORM,
            value: {isLoading: true, errors: null},
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.GENERATED_RULE,
            value: null,
        },
    ];
    const failureData: Array<OnyxUpdate<GenerateRuleKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.NEW_RULE_PROMPT_FORM,
            value: {isLoading: false, errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
        },
    ];

    const parameters: GenerateRuleParams = {policyID, generationID, ruleType, prompt};

    API.write(WRITE_COMMANDS.GENERATE_RULE, parameters, {optimisticData, failureData});

    return generationID;
}

type AgentRuleFormID = typeof ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM | typeof ONYXKEYS.FORMS.EDIT_AGENT_RULE_FORM;

/**
 * Asks Concierge whether RuleBot can carry out an agent rule before the rule saves. The agent rule form shows its loading
 * state until the answer arrives under `ONYXKEYS.GENERATED_RULE`. A failed request gets a `failed` answer, so the rule
 * still saves.
 * @returns the generationID the answer carries
 */
function checkAgentRulePrompt(formID: AgentRuleFormID, policyID: string, prompt: string): string {
    const generationID = rand64();
    type CheckAgentRuleKey = AgentRuleFormID | typeof ONYXKEYS.GENERATED_RULE;

    const optimisticData: Array<OnyxUpdate<CheckAgentRuleKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: formID,
            value: {isLoading: true},
        },
    ];
    const failureData: Array<OnyxUpdate<CheckAgentRuleKey>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.GENERATED_RULE,
            value: {generationID, state: CONST.GENERATED_RULE.STATE.FAILED},
        },
    ];

    const parameters: GenerateRuleParams = {policyID, generationID, prompt};

    API.write(WRITE_COMMANDS.GENERATE_RULE, parameters, {optimisticData, failureData});

    return generationID;
}

/** Stops the loading state of an agent rule form */
function stopAgentRuleCheckLoading(formID: AgentRuleFormID) {
    Onyx.merge(formID, {isLoading: false});
}

/** Shows on the prompt form why a description did not become a rule */
function setNewRulePromptError(state: GeneratedRuleState) {
    setNewRulePromptErrorMessage(PROMPT_ERROR_BY_STATE[state] ?? 'common.genericErrorMessage');
}

/** Shows an error on the prompt form */
function setNewRulePromptErrorMessage(translationKey: TranslationPaths) {
    Onyx.merge(ONYXKEYS.FORMS.NEW_RULE_PROMPT_FORM, {
        isLoading: false,
        errors: getMicroSecondOnyxErrorWithTranslationKey(translationKey),
    });
}

/** Stops the loading state of the prompt form when the answer is shown in the form and not as an error */
function stopNewRulePromptLoading() {
    Onyx.merge(ONYXKEYS.FORMS.NEW_RULE_PROMPT_FORM, {isLoading: false});
}

/** Shows the empty description error above the submit button of the new rule prompt form */
function setNewRulePromptEmptyError() {
    Onyx.merge(ONYXKEYS.FORMS.NEW_RULE_PROMPT_FORM, {
        errors: getMicroSecondOnyxErrorWithTranslationKey('workspace.rules.newRule.selectTemplateOrDescribe'),
    });
}

function clearGeneratedRule() {
    Onyx.set(ONYXKEYS.GENERATED_RULE, null);
}

/**
 * Clears the prompt form and its draft. The answer stays, because a page that opens after the form closes reads it by
 * its generationID. The next `generateRule` call clears it.
 */
function clearNewRulePrompt() {
    Onyx.set(ONYXKEYS.FORMS.NEW_RULE_PROMPT_FORM, null);
    clearDraftValues(ONYXKEYS.FORMS.NEW_RULE_PROMPT_FORM);
}

/**
 * Builds the comment that the server posts for the admin in the #admins room to ask RuleBot to apply an agent rule, so
 * the admin sees it while the request is queued. The server writes the comment in English and replaces this one with
 * its own under the same ID, so the text matches the server's instead of being translated.
 */
function buildOptimisticApplyToExistingDataComment(applyToExistingData: ApplyToExistingDataRequest, reportActionID: string, prompt: string, title: string | undefined) {
    const {adminsRoomID, ruleBotAccountID, currentUserAccountID} = applyToExistingData;

    // The server creates RuleBot with the workspace's first agent rule, so the client may not know its account yet.
    const ruleBotMention = ruleBotAccountID ? `<mention-user accountID="${ruleBotAccountID}"/>` : '@RuleBot';
    const html = title
        ? `${ruleBotMention} please apply the agent rule "${Str.htmlEncode(title)}" to existing expenses.`
        : `${ruleBotMention} please apply this agent rule to existing expenses:<blockquote>${Str.htmlEncode(prompt).replaceAll('\n', '<br />')}</blockquote>`;

    return buildOptimisticAddCommentReportAction({
        text: html,
        isHTML: true,
        reportID: adminsRoomID,
        reportActionID,
        currentUserAccountID,
        delegateAccountIDParam: undefined,
    }).reportAction;
}

/**
 * The server posts the admin's request to RuleBot in the #admins room with the comment ID that the client sends. The ID
 * stays in the queued request, so a retried request posts the comment only once.
 *
 * @param title - The rule's title when the server will use it in the comment. Without it, the comment quotes the prompt.
 */
function getApplyToExistingData(applyToExistingData: ApplyToExistingDataRequest | undefined, prompt: string, title: string | undefined) {
    const noOnyxData: OnyxData<ApplyToExistingDataOnyxKey> = {};
    if (!applyToExistingData) {
        return {parameters: {} satisfies ApplyToExistingDataParams, onyxData: noOnyxData};
    }

    const reportActionID = rand64();
    const parameters: ApplyToExistingDataParams = {
        applyToExistingData: true,
        applyToExistingDataReportActionID: reportActionID,
    };
    const {adminsRoomID} = applyToExistingData;
    if (!adminsRoomID) {
        return {parameters, onyxData: noOnyxData};
    }

    const comment = buildOptimisticApplyToExistingDataComment(applyToExistingData, reportActionID, prompt, title);
    const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsRoomID}` as const;
    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${adminsRoomID}` as const;

    // A failed request posts no comment, so the room's preview goes back to its last message, the same as addComment.
    const lastVisibleAction = getLastVisibleAction(adminsRoomID, undefined, {}, undefined, undefined, applyToExistingData.currentUserAccountID);
    const failureReport = getLastVisibleMessageFailureData(adminsRoomID, lastVisibleAction, applyToExistingData.currentUserAccountID);
    const onyxData: OnyxData<ApplyToExistingDataOnyxKey> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {[reportActionID]: comment},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: {
                    lastVisibleActionCreated: comment.created,
                    lastMessageText: getReportActionText(comment),
                    lastActorAccountID: applyToExistingData.currentUserAccountID,
                    lastReadTime: comment.created,
                    lastActionType: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {[reportActionID]: {pendingAction: null, isOptimisticAction: null}},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportActionsKey,
                value: {[reportActionID]: {errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: reportKey,
                value: failureReport,
            },
        ],
    };
    return {parameters, onyxData};
}

/**
 * @param title - Known title of the rule, for example from a selected suggestion. The list shows it right away instead
 * of the prompt, until the server returns its generated title.
 * @param applyToExistingData - Set to also ask RuleBot, in the #admins room, to apply the rule to the workspace's
 * existing expenses
 */
function addPolicyAgentRule(policyID: string, agentRuleID: string, prompt: string, title?: string, applyToExistingData?: ApplyToExistingDataRequest) {
    if (!policyID || !agentRuleID || !prompt) {
        Log.warn('Invalid params for addPolicyAgentRule', {policyID, agentRuleID, prompt});
        return;
    }

    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    const applyToExistingDataRequest = getApplyToExistingData(applyToExistingData, prompt, title);

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | ApplyToExistingDataOnyxKey> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    rules: {
                        agentRules: {
                            [agentRuleID]: {
                                ruleID: agentRuleID,
                                created: new Date().toISOString(),
                                prompt,
                                ...(title ? {title} : {}),
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                            },
                        },
                    },
                },
            },
            ...(applyToExistingDataRequest.onyxData.optimisticData ?? []),
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    rules: {
                        agentRules: {
                            [agentRuleID]: {
                                pendingAction: null,
                                errors: null,
                            },
                        },
                    },
                },
            },
            ...(applyToExistingDataRequest.onyxData.successData ?? []),
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    rules: {
                        agentRules: {
                            [agentRuleID]: {
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                                errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
            ...(applyToExistingDataRequest.onyxData.failureData ?? []),
        ],
    };

    const parameters: AddPolicyAgentRuleParams = {
        policyID,
        agentRuleID,
        prompt,
        ...applyToExistingDataRequest.parameters,
    };

    API.write(WRITE_COMMANDS.ADD_POLICY_AGENT_RULE, parameters, onyxData);
}

/**
 * @param applyToExistingData - Set to also ask RuleBot, in the #admins room, to apply the rule to the workspace's
 * existing expenses. The request goes out even when the prompt is unchanged.
 */
function updatePolicyAgentRule(policyID: string, agentRuleID: string, prompt: string, previousPrompt: string, previousTitle?: string, applyToExistingData?: ApplyToExistingDataRequest) {
    if (!policyID || !agentRuleID || !prompt) {
        Log.warn('Invalid params for updatePolicyAgentRule', {policyID, agentRuleID, prompt});
        return;
    }

    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

    // The server keeps the title of an unchanged prompt, so only a new prompt clears it.
    const hasPromptChanged = prompt !== previousPrompt;
    const applyToExistingDataRequest = getApplyToExistingData(applyToExistingData, prompt, hasPromptChanged ? undefined : previousTitle);

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | ApplyToExistingDataOnyxKey> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    rules: {
                        agentRules: {
                            [agentRuleID]: {
                                // Clear the stale title so the list falls back to the new prompt until the server
                                // returns the regenerated title.
                                ...(hasPromptChanged ? {prompt, title: null} : {}),
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                        },
                    },
                },
            },
            ...(applyToExistingDataRequest.onyxData.optimisticData ?? []),
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    rules: {
                        agentRules: {
                            [agentRuleID]: {
                                pendingAction: null,
                                errors: null,
                            },
                        },
                    },
                },
            },
            ...(applyToExistingDataRequest.onyxData.successData ?? []),
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    rules: {
                        agentRules: {
                            [agentRuleID]: {
                                ...(hasPromptChanged ? {prompt: previousPrompt, title: previousTitle ?? null} : {}),
                                pendingAction: null,
                                errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
            ...(applyToExistingDataRequest.onyxData.failureData ?? []),
        ],
    };

    const parameters: UpdatePolicyAgentRuleParams = {
        policyID,
        agentRuleID,
        prompt,
        ...applyToExistingDataRequest.parameters,
    };

    API.write(WRITE_COMMANDS.UPDATE_POLICY_AGENT_RULE, parameters, onyxData);
}

function deletePolicyAgentRule(policy: Policy, agentRuleID: string) {
    if (!policy.id || !agentRuleID) {
        Log.warn('Invalid params for deletePolicyAgentRule', {policyID: policy.id, agentRuleID});
        return;
    }

    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
    const existingRule = policy.rules?.agentRules?.[agentRuleID];

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    rules: {
                        agentRules: {
                            [agentRuleID]: {
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                            },
                        },
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    rules: {
                        agentRules: {
                            [agentRuleID]: null,
                        },
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    rules: {
                        agentRules: {
                            [agentRuleID]: {
                                ...existingRule,
                                pendingAction: null,
                                errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        ],
    };

    const parameters: DeletePolicyAgentRuleParams = {
        policyID: policy.id,
        agentRuleID,
    };

    API.write(WRITE_COMMANDS.DELETE_POLICY_AGENT_RULE, parameters, onyxData);
}

function clearMerchantRuleErrors(ruleID: string, rule: Rule | undefined) {
    if (!rule) {
        return;
    }

    const ruleKey = `${ONYXKEYS.COLLECTION.RULE}${ruleID}` as const;

    // A rule that never made it to the server has nothing to keep once its error is dismissed.
    if (rule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        Onyx.set(ruleKey, null);
        return;
    }

    Onyx.merge(ruleKey, {errors: null});
}

function clearPolicyAgentRuleErrors(policyID: string, agentRuleID: string, agentRule: AgentRule | undefined) {
    if (!agentRule) {
        return;
    }

    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

    if (agentRule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        Onyx.merge(policyKey, {
            rules: {
                agentRules: {
                    [agentRuleID]: null,
                },
            },
        });
        return;
    }

    Onyx.merge(policyKey, {
        rules: {
            agentRules: {
                [agentRuleID]: {
                    errors: null,
                },
            },
        },
    });
}

export {
    openPolicyRulesPage,
    getAgentRuleSuggestions,
    getPolicyRules,
    setRule,
    importMerchantRules,
    importMerchantRulesSpreadsheet,
    deleteRule,
    getTransactionsMatchingRule,
    addPolicyAgentRule,
    generateRule,
    setNewRulePromptEmptyError,
    setNewRulePromptError,
    setNewRulePromptErrorMessage,
    clearGeneratedRule,
    clearNewRulePrompt,
    stopNewRulePromptLoading,
    checkAgentRulePrompt,
    stopAgentRuleCheckLoading,
    updatePolicyAgentRule,
    deletePolicyAgentRule,
    clearMerchantRuleErrors,
    clearPolicyAgentRuleErrors,
};
export type {AgentRuleFormID, ApplyToExistingDataRequest, ImportedMerchantRule};
