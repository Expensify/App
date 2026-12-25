/** Picks the sample report's category for Test workflow. */
import CategoryPicker from '@components/CategoryPicker';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import type {ListItem} from '@components/SelectionList/types';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {setDraftValues} from '@libs/actions/FormActions';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/WorkspaceTestWorkflowForm';

import React from 'react';

type WorkspaceWorkflowsApprovalsTestCategoryPageProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_TEST_CATEGORY>;

function WorkspaceWorkflowsApprovalsTestCategoryPage({route}: WorkspaceWorkflowsApprovalsTestCategoryPageProps) {
    const {policyID} = route.params;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [category = ''] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM_DRAFT, {selector: (draft) => draft?.[INPUT_IDS.CATEGORY]});

    const selectCategory = (selectedCategory: ListItem) => {
        const isNoneSelected = selectedCategory.keyForList === CONST.SEARCH.NONE_OPTION_KEY;
        if (!isNoneSelected && !selectedCategory.searchText) {
            return;
        }
        setDraftValues(ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM, {[INPUT_IDS.CATEGORY]: isNoneSelected ? '' : (selectedCategory.searchText ?? '')});
        Navigation.goBack();
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED}
        >
            <ScreenWrapper
                style={styles.pb0}
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableKeyboardAvoidingView={false}
                testID="WorkspaceWorkflowsApprovalsTestCategoryPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('common.category')}
                    onBackButtonPress={Navigation.goBack}
                />
                <CategoryPicker
                    policyID={policyID}
                    selectedCategory={category}
                    onSubmit={selectCategory}
                    shouldShowNoneOption
                    addBottomSafeAreaPadding
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceWorkflowsApprovalsTestCategoryPage;
