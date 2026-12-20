import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';

import useOnyx from '@hooks/useOnyx';
import useRulesPrefetch from '@hooks/useRulesPrefetch';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getCategoryNamesWithRequireFieldRules} from '@libs/RequireFieldRuleUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import React from 'react';

import RequireFieldsRulePageBase from './RequireFieldsRulePageBase';

type AddRequireFieldsRulePageProps =
    | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_REQUIRE_FIELDS_RULE_NEW>
    | PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_CATEGORY_REQUIRE_FIELDS_RULE_NEW>;

function AddRequireFieldsRulePage({route}: AddRequireFieldsRulePageProps) {
    const {policyID, categoryName} = route.params;
    const isCategoryScopedFlow = route.name === SCREENS.WORKSPACE.DYNAMIC_CATEGORY_REQUIRE_FIELDS_RULE_NEW;

    // This route is deep linkable, so without the fetch a category that already has requirements would open as a
    // create and the admin would be told to set them from scratch.
    const {areRulesLoading} = useRulesPrefetch(policyID);

    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);

    // Field requirements are one per category, so reaching Create new rule for a category that already has them
    // is really an edit. Passing categoryName seeds the form from the category instead of opening it empty, and
    // stops an unchanged save from failing validation. initialCategoryName stays set so saving still returns to
    // the category details page rather than the New rule hub we came from.
    const hasExistingRule = !!categoryName && getCategoryNamesWithRequireFieldRules(rules, policyID, policyCategories).has(categoryName);

    // Opening as a create and switching to an edit once the rules land reseeds the draft from the category, so
    // anything the admin set in between is thrown away.
    if (categoryName && areRulesLoading) {
        return <FullScreenLoadingIndicator testID="AddRequireFieldsRulePageLoading" />;
    }

    return (
        <RequireFieldsRulePageBase
            policyID={policyID}
            categoryName={hasExistingRule ? categoryName : undefined}
            initialCategoryName={categoryName}
            isCategoryLocked={isCategoryScopedFlow ? true : undefined}
            testID="AddRequireFieldsRulePage"
        />
    );
}

export default AddRequireFieldsRulePage;
