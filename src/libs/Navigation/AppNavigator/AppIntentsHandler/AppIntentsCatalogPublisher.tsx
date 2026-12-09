import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDefaultExpensePolicy from '@hooks/useDefaultExpensePolicy';
import useOnyx from '@hooks/useOnyx';
import useTodoCounts from '@hooks/useTodoCounts';

import Log from '@libs/Log';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {AppIntentEntity} from '@expensify/react-native-app-intents';

import AppIntents from '@expensify/react-native-app-intents';
import {useEffect, useRef} from 'react';

import {buildCategoryCatalog, buildExpenseCatalog, buildTagCatalog, getCatalogPolicyIDs, getCatalogReports, getCatalogTransactions} from './expenseCatalog';
import {APP_INTENT_ENTITY_KINDS} from './types';

/** Stores one catalog natively for Siri, logging instead of throwing if the write fails */
function publishCatalog(kind: string, entities: AppIntentEntity[]) {
    AppIntents.setEntityCatalog(kind, entities).catch((error: unknown) => Log.warn('[AppIntents] Could not publish a catalog', {kind, error}));
}

/**
 * Publishes the data Siri reads without opening the app: the user's expenses with the categories and tags of their
 * workspaces, used to find and edit expenses, and the to-do counts read out by "What do I need to do". The catalogs
 * are stored natively, so they are still there after the app is closed.
 */
function AppIntentsCatalogPublisher() {
    const {accountID} = useCurrentUserPersonalDetails();
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const [transactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION);
    const [reports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allPolicyCategories] = useOnyx(ONYXKEYS.COLLECTION.POLICY_CATEGORIES);
    const [allPolicyTags] = useOnyx(ONYXKEYS.COLLECTION.POLICY_TAGS);
    const {counts} = useTodoCounts();
    const submitCount = counts[CONST.SEARCH.SEARCH_KEYS.SUBMIT];
    const approveCount = counts[CONST.SEARCH.SEARCH_KEYS.APPROVE];
    const payCount = counts[CONST.SEARCH.SEARCH_KEYS.PAY];
    const exportCount = counts[CONST.SEARCH.SEARCH_KEYS.EXPORT];

    // Narrowed apart, so a write to a report does not walk every expense again
    const catalogTransactions = getCatalogTransactions(transactions);
    const catalogReports = getCatalogReports(reports);
    const expenseCatalog = buildExpenseCatalog(catalogTransactions, catalogReports, accountID, defaultExpensePolicy?.id);
    const policyIDs = getCatalogPolicyIDs(expenseCatalog);

    // The catalogs are rebuilt on every write to an expense or a report, and most of those leave them unchanged, so only
    // a catalog that differs from the last one published crosses to native
    const publishedCatalogs = useRef<Record<string, string>>({});
    const publishCatalogIfChanged = (kind: string, entities: AppIntentEntity[]) => {
        const serializedCatalog = JSON.stringify(entities);
        if (publishedCatalogs.current[kind] === serializedCatalog) {
            return;
        }
        publishedCatalogs.current[kind] = serializedCatalog;
        publishCatalog(kind, entities);
    };

    useEffect(() => {
        publishCatalogIfChanged(APP_INTENT_ENTITY_KINDS.EXPENSE, expenseCatalog);
    }, [expenseCatalog, publishCatalogIfChanged]);

    useEffect(() => {
        publishCatalogIfChanged(APP_INTENT_ENTITY_KINDS.EXPENSE_CATEGORY, buildCategoryCatalog(policyIDs, allPolicyCategories));
        publishCatalogIfChanged(APP_INTENT_ENTITY_KINDS.EXPENSE_TAG, buildTagCatalog(policyIDs, allPolicyTags));
    }, [policyIDs, allPolicyCategories, allPolicyTags, publishCatalogIfChanged]);

    useEffect(() => {
        const summary = {
            id: 'summary',
            title: 'To-dos',
            metadata: {
                [CONST.SEARCH.SEARCH_KEYS.SUBMIT]: String(submitCount),
                [CONST.SEARCH.SEARCH_KEYS.APPROVE]: String(approveCount),
                [CONST.SEARCH.SEARCH_KEYS.PAY]: String(payCount),
                [CONST.SEARCH.SEARCH_KEYS.EXPORT]: String(exportCount),
            },
        };
        publishCatalog(APP_INTENT_ENTITY_KINDS.TODO_SUMMARY, [summary]);
    }, [submitCount, approveCount, payCount, exportCount]);

    return null;
}

export default AppIntentsCatalogPublisher;
