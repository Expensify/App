import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {Filter} from '@components/Search/types';

import {getExportLabelsForConnection, getExportTemplateSearchValue, getStandardExportTemplateDisplayName} from '@libs/AccountingUtils';
import {getAllPolicyValues, getConnectedIntegrationNamesForPolicies, getFilterFromQuery} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useCombinedExportTemplates from './useCombinedExportTemplates';
import useOnyx from './useOnyx';

type UseExportedToFilterDataResult = {
    exportedToFilterOptions: string[];
    connectedIntegrationNames: Set<string>;
};

type ExportedToPolicy = Pick<Policy, 'id' | 'name' | 'connections' | 'outputCurrency' | 'role' | 'areCompanyCardsEnabled' | 'areExpensifyCardsEnabled'>;

/**
 * Extracts only the fields needed for exported-to filter options from each policy.
 * This prevents re-renders when unrelated policy fields change (e.g., employeeList, taxRates).
 */
function exportedToPoliciesSelector(policies: OnyxCollection<Policy>): OnyxCollection<ExportedToPolicy> {
    if (!policies) {
        return policies;
    }
    const result: OnyxCollection<ExportedToPolicy> = {};
    for (const [key, policy] of Object.entries(policies)) {
        if (!policy) {
            continue;
        }
        result[key] = {
            id: policy.id,
            name: policy.name,
            connections: policy.connections,
            outputCurrency: policy.outputCurrency,
            role: policy.role,
            areCompanyCardsEnabled: policy.areCompanyCardsEnabled,
            areExpensifyCardsEnabled: policy.areExpensifyCardsEnabled,
        };
    }
    return result;
}

/**
 * Hook that prepares all data needed for the exported to search filter.
 * It collects standard export templates and all connected integrations to build the filter options.
 * Uses the submitted workspace filter unless the caller supplies an override, including an unscoped filter.
 */
export default function useExportedToFilterOptions(policyIDsOverride?: Filter): UseExportedToFilterDataResult {
    const {currentSearchQueryJSON} = useSearchQueryContext();
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: exportedToPoliciesSelector,
    });

    // When search is scoped to workspaces, use only those policies otherwise use all.
    const policiesToUse = getAllPolicyValues(
        policyIDsOverride ?? getFilterFromQuery(currentSearchQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID),
        ONYXKEYS.COLLECTION.POLICY,
        policies,
    );
    const combinedExportTemplates = useCombinedExportTemplates(policiesToUse);

    const integrationConnectionNamesSet = new Set<string>(CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES);

    const standardAndCustomExportTemplates: string[] = [];
    for (const template of combinedExportTemplates) {
        if (integrationConnectionNamesSet.has(template.templateName)) {
            continue;
        }

        const standardExportTemplateDisplayName = getStandardExportTemplateDisplayName(template.templateName);
        const filterValue = standardExportTemplateDisplayName !== template.templateName ? standardExportTemplateDisplayName : (template.name ?? template.templateName);
        standardAndCustomExportTemplates.push(getExportTemplateSearchValue(filterValue));
    }

    // React Compiler stops memoizing a value made before a hook call and passed to a function after it, unless the hook also received it, so the policy IDs are read again here.
    const policyIDs = policyIDsOverride ?? getFilterFromQuery(currentSearchQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);
    const connectedIntegrationNames = policyIDs.value?.length === 0 ? new Set<string>() : getConnectedIntegrationNamesForPolicies(policies, policyIDs);

    const connectedIntegrationSearchValues = CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES.flatMap((connectionName) => {
        if (!connectedIntegrationNames.has(connectionName)) {
            return [];
        }

        return getExportLabelsForConnection(connectionName, policiesToUse);
    });

    const exportedToFilterOptions = [...new Set([...connectedIntegrationSearchValues, ...standardAndCustomExportTemplates])];

    return {
        exportedToFilterOptions,
        connectedIntegrationNames,
    };
}

export {exportedToPoliciesSelector};
