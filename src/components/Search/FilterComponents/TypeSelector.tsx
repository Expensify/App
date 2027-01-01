import type {SearchFilterCommonProps} from '@components/Search/types';

import useBillSearchVisibility from '@hooks/useBillSearchVisibility';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {getTypeOptions} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {emailSelector} from '@src/selectors/Session';
import type {Policy} from '@src/types/onyx';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import type {OnyxCollection} from 'react-native-onyx';

import React from 'react';

import SingleSelect from './SingleSelect';

type TypeSelectorProps = SearchFilterCommonProps<SearchDataTypes | undefined>;

/**
 * Extracts only the fields needed by getTypeOptions (canSendInvoice check).
 * Strips heavyweight fields like customUnits, connections, taxRates, fieldList, rules, exportLayouts.
 */
function typeOptionsPoliciesSelector(policies: OnyxCollection<Policy>): OnyxCollection<Policy> {
    if (!policies) {
        return policies;
    }
    const result: OnyxCollection<Policy> = {};
    for (const [key, policy] of Object.entries(policies)) {
        if (!policy) {
            continue;
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- returns a Policy subset for getTypeOptions, whose PolicyUtils memo caches (getActivePolicies, getActiveAdminWorkspaces) require full Policy entries
        result[key] = {
            id: policy.id,
            name: policy.name,
            type: policy.type,
            role: policy.role,
            employeeList: policy.employeeList,
            pendingAction: policy.pendingAction,
            errors: policy.errors,
            areInvoicesEnabled: policy.areInvoicesEnabled,
            archivedDate: policy.archivedDate,
            isJoinRequestPending: policy.isJoinRequestPending,
            owner: policy.owner,
        } as Policy;
    }
    return result;
}

function TypeSelector({value = CONST.SEARCH.DATA_TYPES.EXPENSE, selectionListStyle, footer, onChange}: TypeSelectorProps) {
    const {translate} = useLocalize();
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: typeOptionsPoliciesSelector});
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [hasSentInvoiceReport] = useOnyx(ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT);
    const {hasBills} = useBillSearchVisibility();

    const types = getTypeOptions(translate, allPolicies, sessionEmail, hasSentInvoiceReport, hasBills);

    return (
        <SingleSelect
            // text is only needed when the list is searchable
            value={{value, text: ''}}
            items={types}
            selectionListStyle={selectionListStyle}
            footer={footer}
            onChange={(item) => {
                if (!item) {
                    return;
                }
                onChange(item.value);
            }}
        />
    );
}

export {typeOptionsPoliciesSelector};
export default TypeSelector;
