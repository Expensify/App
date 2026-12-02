/**
 * Reads the uploaded QuickBooks Online rules file and converts it against the workspace.
 *
 * The conversion resolves categories, vendors and tags, and checks the workspace for rules it already has, so it
 * waits until each of those the file uses is known to be complete, offline too. Converting earlier would report
 * settings as left out only because their data hadn't arrived yet, and would send rules the workspace already has as new ones.
 */
import useCanReadPolicyFeature from '@hooks/useCanReadPolicyFeature';
import useLoadPolicyCategories from '@hooks/useLoadPolicyCategories';
import useLoadPolicyTags from '@hooks/useLoadPolicyTags';
import useLoadPolicyVendors from '@hooks/useLoadPolicyVendors';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import usePolicyConnectionsPrefetch from '@hooks/usePolicyConnectionsPrefetch';
import useRulesPrefetch from '@hooks/useRulesPrefetch';

import {openPolicyAccountingPage} from '@libs/actions/PolicyConnections';
import {buildImportedVendorLookup} from '@libs/MerchantRuleImportUtils';
import {getActiveVendorMatchingIntegration, isMatchingVendorListLoaded} from '@libs/PolicyUtils';
import {canImportQuickbooksOnlineRules, convertQuickbooksOnlineRules, getQuickbooksOnlineRulesOutputs, parseQuickbooksOnlineRules} from '@libs/QuickbooksOnlineRulesImportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useState} from 'react';

/** A read that throws (a 5xx, a 429 or a socket error) never settles, so a wait online gives up after this long and offers to send the reads again */
const READ_TIMEOUT_MS = 30 * 1000;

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

    // The hook runs before the page's access check, so it reads the connection data only for a role that Auth lets read it
    const canReadAccounting = useCanReadPolicyFeature(policyID, CONST.POLICY.POLICY_FEATURE.ACCOUNTING);
    const {
        isLoading: areConnectionsLoading,
        hasLoaded: haveConnectionsLoaded,
        hasFailed: hasConnectionsFetchFailed,
        refetch: refetchConnections,
    } = usePolicyConnectionsPrefetch(policy, canReadAccounting);

    // Counts each retry, so the wait for the reads restarts with it
    const [waitAttempt, setWaitAttempt] = useState(0);
    const [hasWaitTimedOut, setHasWaitTimedOut] = useState(false);

    const areTagsReady = !isTagListNeeded || hasLoadedPolicyTags;
    const areAllCategoriesReady = !isCategoryListNeeded || hasLoadedPolicyCategories;

    // The rules only find duplicates, so a file whose rules are all skipped doesn't wait for them, and they're read again after a failed import the server may have saved
    const areRulesReady = !hasImportableRules || (haveRulesLoaded && !areRulesLoading);

    // Cached import settings are used without waiting for a refresh. A workspace without them waits for a fetch in this session, since the saved
    // fetched flag can be set by a read that doesn't return them. A file that sets a payee also waits for the vendor names, below.
    const hasCachedImportSettings = !!policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBO]?.config;
    const hasImportSettingsFetchFailed = !hasCachedImportSettings && hasConnectionsFetchFailed;
    const areConnectionsReady = hasCachedImportSettings || haveConnectionsLoaded;
    const isQuickbooksOnlineConnected = canImportQuickbooksOnlineRules(policy);

    const isWaitingForVendorList = isVendorListMissing && !hasLoadedPolicyVendors;
    const hasVendorListFetchFailed = isWaitingForVendorList && hasFailedToLoadPolicyVendors;

    // Payee names are matched against the QuickBooks Online vendors, which come with the connection data. Connection data cached without them is
    // fetched again once, and a fetch in this session that succeeded without them leaves no vendor to match.
    const isWaitingForQuickbooksVendorList = isPayeeMatchingNeeded && !isMatchingVendorListLoaded(policy) && !haveConnectionsLoaded;
    const hasQuickbooksVendorListFetchFailed = isWaitingForQuickbooksVendorList && hasConnectionsFetchFailed;

    // The prefetch skips a workspace whose saved flag is set, so the connection data this review waits for is fetched here
    const shouldFetchConnections =
        canReadAccounting && !isOffline && !areConnectionsLoading && !hasConnectionsFetchFailed && !haveConnectionsLoaded && (!hasCachedImportSettings || isWaitingForQuickbooksVendorList);
    useEffect(() => {
        if (!shouldFetchConnections) {
            return;
        }
        openPolicyAccountingPage(policyID);
    }, [shouldFetchConnections, policyID]);

    const isReady =
        !!policy &&
        areConnectionsReady &&
        isQuickbooksOnlineConnected &&
        areAllCategoriesReady &&
        areTagsReady &&
        areRulesReady &&
        !isWaitingForVendorList &&
        !isWaitingForQuickbooksVendorList;

    const isWaitingOnline = !!fileRules && !isReady && !isOffline;
    useEffect(() => {
        if (!isWaitingOnline) {
            return;
        }
        const timeoutID = setTimeout(() => setHasWaitTimedOut(true), READ_TIMEOUT_MS);
        return () => {
            clearTimeout(timeoutID);
            setHasWaitTimedOut(false);
        };
    }, [isWaitingOnline, waitAttempt]);
    const hasWaitExpired = isWaitingOnline && hasWaitTimedOut;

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

    // A read that failed is sent again. A read still loading is sent again only once the wait has expired, since it may be one whose request threw,
    // and sending it while it's on its way could fail after it succeeded.
    const retryUnfinishedReads = () => {
        setWaitAttempt((attempt) => attempt + 1);
        if (hasFailedToLoadPolicyTags || hasWaitExpired) {
            retryLoadPolicyTags();
        }
        if (hasFailedToLoadPolicyCategories || hasWaitExpired) {
            retryLoadPolicyCategories();
        }
        if (hasVendorListFetchFailed || hasWaitExpired) {
            retryLoadPolicyVendors();
        }
        if (hasRulesFetchFailed || hasWaitExpired) {
            retryRulesFetch();
        }
        if (hasImportSettingsFetchFailed || hasQuickbooksVendorListFetchFailed || (hasWaitExpired && (!areConnectionsReady || isWaitingForQuickbooksVendorList))) {
            refetchConnections();
        }
    };

    return {
        /** False when no rules export is uploaded, such as after the import finished or on a deep link */
        hasRulesFile: !!fileRules,

        /** The workspace has no working QuickBooks Online connection, once the workspace and its connection data have loaded */
        isQuickbooksOnlineUnavailable: !!policy && areConnectionsReady && !isQuickbooksOnlineConnected,

        /** The conversion, or undefined while the data it's checked against is loading or can't be checked offline */
        result,

        /** The fields the file's rules set, which are the ones the review shows a mapping for */
        outputs,

        isOffline,
        canMatchPayeesToVendors,

        /** A read the conversion waits for has failed or is taking too long, and only a retry, a reconnect or a new visit to the page sends it again */
        hasFailedToLoad:
            hasFailedToLoadPolicyTags ||
            hasFailedToLoadPolicyCategories ||
            hasRulesFetchFailed ||
            hasImportSettingsFetchFailed ||
            hasVendorListFetchFailed ||
            hasQuickbooksVendorListFetchFailed ||
            hasWaitExpired,

        retryUnfinishedReads,
    };
}

export default useQuickbooksOnlineRulesImport;
