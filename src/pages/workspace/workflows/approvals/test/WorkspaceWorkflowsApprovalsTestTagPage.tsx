/** Picks the sample report's tag in one tag list for Test workflow, clearing dependent lower levels like on an expense. */
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import TagPicker from '@components/TagPicker';

import useLoadPolicyTags from '@hooks/useLoadPolicyTags';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {setDraftValues} from '@libs/actions/FormActions';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {getTagListName, getTagLists, hasDependentTags as hasDependentTagsPolicyUtils} from '@libs/PolicyUtils';
import type {OptionData} from '@libs/ReportUtils';
import {getUpdatedTransactionTag} from '@libs/TagsOptionsListUtils';
import {getTag} from '@libs/TransactionUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/WorkspaceTestWorkflowForm';

import React from 'react';

type WorkspaceWorkflowsApprovalsTestTagPageProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_TEST_TAG>;

function WorkspaceWorkflowsApprovalsTestTagPage({route}: WorkspaceWorkflowsApprovalsTestTagPageProps) {
    const {policyID, orderWeight} = route.params;
    const tagListIndex = Number(orderWeight);
    const styles = useThemeStyles();
    const policy = usePolicy(policyID);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const [testTag = ''] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM_DRAFT, {selector: (draft) => draft?.[INPUT_IDS.TAG]});
    const {hasLoadedPolicyTags} = useLoadPolicyTags(policyID);
    const tagListName = getTagListName(policyTags, tagListIndex);
    const hasDependentTags = hasDependentTagsPolicyUtils(policy, policyTags);
    const currentTag = getTag({tag: testTag}, tagListIndex);

    const selectTag = (selectedTag: Partial<OptionData>) => {
        const updatedTag = getUpdatedTransactionTag({
            transactionTag: testTag,
            selectedTagName: selectedTag.searchText ?? '',
            currentTag,
            tagListIndex,
            policyTags,
            hasDependentTags,
            hasMultipleTagLists: policy?.hasMultipleTagLists ?? false,
            tagListCount: hasLoadedPolicyTags ? getTagLists(policyTags).length : undefined,
        });
        setDraftValues(ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM, {[INPUT_IDS.TAG]: updatedTag});
        Navigation.goBack();
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_TAGS_ENABLED}
        >
            <ScreenWrapper
                style={styles.pb0}
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableKeyboardAvoidingView={false}
                testID="WorkspaceWorkflowsApprovalsTestTagPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={tagListName}
                    onBackButtonPress={Navigation.goBack}
                />
                <TagPicker
                    policyID={policyID}
                    tagListName={tagListName}
                    tagListIndex={tagListIndex}
                    selectedTag={currentTag}
                    transactionTag={testTag}
                    hasDependentTags={hasDependentTags}
                    onSubmit={selectTag}
                    addBottomSafeAreaPadding
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceWorkflowsApprovalsTestTagPage;
