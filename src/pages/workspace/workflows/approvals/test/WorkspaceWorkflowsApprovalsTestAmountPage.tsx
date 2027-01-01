/** Sets the sample report's total for Test workflow, in the workspace's default currency. */
import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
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
import {View} from 'react-native';

type WorkspaceWorkflowsApprovalsTestAmountPageProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_TEST_AMOUNT>;

function WorkspaceWorkflowsApprovalsTestAmountPage({route}: WorkspaceWorkflowsApprovalsTestAmountPageProps) {
    const {policyID} = route.params;
    const policy = usePolicy(policyID);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();
    const [amount = ''] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM_DRAFT, {selector: (draft) => draft?.[INPUT_IDS.AMOUNT]});

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID="WorkspaceWorkflowsApprovalsTestAmountPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workflowsPage.testWorkflow.reportAmount')}
                    onBackButtonPress={Navigation.goBack}
                />
                <FormProvider
                    style={[styles.flexGrow1, styles.mh5]}
                    formID={ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM}
                    onSubmit={(values) => {
                        setDraftValues(ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM, {[INPUT_IDS.AMOUNT]: values[INPUT_IDS.AMOUNT]});
                        Navigation.setNavigationActionToMicrotaskQueue(Navigation.goBack);
                    }}
                    submitButtonText={translate('common.save')}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                    submitFlexEnabled={false}
                >
                    <View style={styles.mb4}>
                        <InputWrapper
                            label={translate('iou.amount')}
                            InputComponent={AmountFormInline}
                            inputID={INPUT_IDS.AMOUNT}
                            currency={policy?.outputCurrency ?? CONST.CURRENCY.USD}
                            defaultValue={amount}
                            ref={inputCallbackRef}
                        />
                    </View>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceWorkflowsApprovalsTestAmountPage;
