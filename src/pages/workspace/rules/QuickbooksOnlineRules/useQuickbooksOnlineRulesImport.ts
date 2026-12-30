/**
 * Reads the uploaded QuickBooks Online rules file and converts it against the workspace.
 *
 * The conversion resolves categories, vendors and tags, and checks the workspace for rules it already has, so it
 * waits until each of those the file uses is known to be complete, offline too. Converting earlier would report
 * settings as left out only because their data hadn't arrived yet, and would send rules the workspace already has as new ones.
 */
import useLoadPolicyCategories from '@hooks/useLoadPolicyCategories';
import type {PolicyDataRead} from '@hooks/useLoadPolicyData';
import useLoadPolicyData from '@hooks/useLoadPolicyData';
import useLoadPolicyTags from '@hooks/useLoadPolicyTags';
import useLoadPolicyVendors from '@hooks/useLoadPolicyVendors';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useRulesPrefetch from '@hooks/useRulesPrefetch';

import {openPolicyAccountingPage} from '@libs/actions/PolicyConnections';
import {buildImportedVendorLookup} from '@libs/MerchantRuleImportUtils';
import {getActiveVendorMatchingIntegration, isMatchingVendorListLoaded} from '@libs/PolicyUtils';
import {canImportQuickbooksOnlineRules, convertQuickbooksOnlineRules, getQuickbooksOnlineRulesOutputs, parseQuickbooksOnlineRules} from '@libs/QuickbooksOnlineRulesImportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

const POLICY_CONNECTIONS_READ: PolicyDataRead = {
    loadingStateCollectionKey: ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE,
    feature: CONST.POLICY.POLICY_FEATURE.ACCOUNTING,
    read: openPolicyAccountingPage,
};

function useQuickbooksOnlineRulesImport(policyID: string) {
    const policy = usePolicy(policyID);
    const [spreadsheet] = useOnyx(ONYXKEYS.IMPORTED_SPREADSHEET);
    const [policyTagLists] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
    const [policyVendors] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`);
    const [existingRules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const {isOffline} = useNetwork();

    const fileRules = parseQuickbooksOnlineRules(spreadsheet?.data);
    const outputs = getQuickbooksOnlineRulesOutputs(fileRules, policy);
    const {hasImportableRules, setsCategory, setsTag, setsPayee} = outputs;

    // A payee becomes a vendor only when the vendors come from QuickBooks Online, since that's where the payee names come from
    const canMatchPayeesToVendors = getActiveVendorMatchingIntegration(policy) === CONST.POLICY.CONNECTIONS.NAME.QBO;
    const isPayeeMatchingNeeded = canMatchPayeesToVendors && setsPayee;

    // The workspace may hold only the tags and categories already on its expenses until a full read of them lands
    const isTagListNeeded = !!policy?.areTagsEnabled && setsTag;
    const isCategoryListNeeded = !!policy?.areCategoriesEnabled && setsCategory;
    const {areRulesLoading, haveRulesLoaded, hasRulesFetchFailed, retryRulesFetch} = useRulesPrefetch(policyID, hasImportableRules);
    const {hasLoadedPolicyTags, hasFailedToLoadPolicyTags, retryLoadPolicyTags} = useLoadPolicyTags(isTagListNeeded ? policyID : undefined);
    const {hasLoadedPolicyCategories, hasFailedToLoadPolicyCategories, retryLoadPolicyCategories} = useLoadPolicyCategories(isCategoryListNeeded ? policyID : undefined);

    // The workspace's vendor list marks the vendors an admin turned off, so a file that sets a payee reads it when it isn't cached
    const isVendorListMissing = isPayeeMatchingNeeded && policyVendors === undefined;
    const {hasLoadedPolicyVendors, hasFailedToLoadPolicyVendors, retryLoadPolicyVendors} = useLoadPolicyVendors(isVendorListMissing ? policyID : undefined);

    // Cached import settings are used as is, so the review waits for a read only when they or the vendor names a payee needs aren't cached
    const hasCachedImportSettings = !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBO]?.config;
    const isConnectionDataNeeded = !hasCachedImportSettings || (isPayeeMatchingNeeded && !isMatchingVendorListLoaded(policy));
    const {
        hasLoaded: haveConnectionsLoaded,
        hasFailed: hasConnectionsFetchFailed,
        retry: retryConnectionsFetch,
    } = useLoadPolicyData(isConnectionDataNeeded ? policyID : undefined, POLICY_CONNECTIONS_READ);

    const areTagsReady = !isTagListNeeded || hasLoadedPolicyTags;
    const areAllCategoriesReady = !isCategoryListNeeded || hasLoadedPolicyCategories;

    // The rules only find duplicates, so a file whose rules are all skipped doesn't wait for them, and they're read again after a failed import the server may have saved
    const areRulesReady = !hasImportableRules || (haveRulesLoaded && !areRulesLoading);

    const areConnectionsReady = !isConnectionDataNeeded || haveConnectionsLoaded;

    // Only payees need the vendor names, so whether QuickBooks Online is connected is known once the import settings are
    const areImportSettingsReady = hasCachedImportSettings || haveConnectionsLoaded;
    const isQuickbooksOnlineConnected = canImportQuickbooksOnlineRules(policy);

    const isWaitingForVendorList = isVendorListMissing && !hasLoadedPolicyVendors;
    const hasVendorListFetchFailed = isWaitingForVendorList && hasFailedToLoadPolicyVendors;

    const isReady = !!policy && areConnectionsReady && isQuickbooksOnlineConnected && areAllCategoriesReady && areTagsReady && areRulesReady && !isWaitingForVendorList;

    const result =
        fileRules && isReady
            ? convertQuickbooksOnlineRules(fileRules, {
                  policy,
                  policyCategories,
                  policyTagLists,
                  existingRules,
                  vendorLookup: isPayeeMatchingNeeded ? buildImportedVendorLookup(policy, policyVendors) : undefined,
              })
            : undefined;

    const retryFailedReads = () => {
        if (hasFailedToLoadPolicyTags) {
            retryLoadPolicyTags();
        }
        if (hasFailedToLoadPolicyCategories) {
            retryLoadPolicyCategories();
        }
        if (hasVendorListFetchFailed) {
            retryLoadPolicyVendors();
        }
        if (hasRulesFetchFailed) {
            retryRulesFetch();
        }
        if (hasConnectionsFetchFailed) {
            retryConnectionsFetch();
        }
    };

    return {
        /** False when no rules export is uploaded, such as after the import finished or on a deep link */
        hasRulesFile: !!fileRules,

        /** The workspace has no working QuickBooks Online connection, once the workspace and its connection data have loaded */
        isQuickbooksOnlineUnavailable: !!policy && areImportSettingsReady && !isQuickbooksOnlineConnected,

        /** The conversion, or undefined while the data it's checked against is loading or can't be checked offline */
        result,

        /** The fields the file's rules set, which are the ones the review shows a mapping for */
        outputs,

        isOffline,
        canMatchPayeesToVendors,

        /** A read the conversion waits for has failed, and only a retry, a reconnect or a new visit to the page sends it again */
        hasFailedToLoad: hasFailedToLoadPolicyTags || hasFailedToLoadPolicyCategories || hasRulesFetchFailed || hasConnectionsFetchFailed || hasVendorListFetchFailed,

        retryFailedReads,
    };
}

export default useQuickbooksOnlineRulesImport;
