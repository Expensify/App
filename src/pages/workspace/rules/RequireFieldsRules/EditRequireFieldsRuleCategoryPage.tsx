import useRequireFieldsRuleCategory from '@hooks/useRequireFieldsRuleCategory';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import type SCREENS from '@src/SCREENS';

import React from 'react';

import RequireFieldsRuleCategoryPageBase from './RequireFieldsRuleCategoryPageBase';

type EditRequireFieldsRuleCategoryPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_REQUIRE_FIELDS_RULE_CATEGORY_EDIT>;

function EditRequireFieldsRuleCategoryPage({route}: EditRequireFieldsRuleCategoryPageProps) {
    const {policyID, ruleID} = route.params;
    const categoryName = useRequireFieldsRuleCategory(ruleID);

    return (
        <RequireFieldsRuleCategoryPageBase
            policyID={policyID}
            ruleID={ruleID}
            categoryName={categoryName}
        />
    );
}

export default EditRequireFieldsRuleCategoryPage;
