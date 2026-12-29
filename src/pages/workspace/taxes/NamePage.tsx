import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {renamePolicyTax, validateTaxName} from '@libs/actions/TaxRate';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getTaxByID} from '@libs/PolicyUtils';
import StringUtils from '@libs/StringUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/WorkspaceTaxNameForm';

import React, {useState} from 'react';

type NamePageProps = WithPolicyAndFullscreenLoadingProps & PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.TAX_NAME>;

function NamePage({
    route: {
        params: {policyID, taxID},
    },
    policy,
}: NamePageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const currentTaxRate = getTaxByID(policy, taxID);
    const {inputCallbackRef} = useAutoFocusInput(true);
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const [editedName, setEditedName] = useState<string>();
    const name = editedName ?? currentTaxRate?.name ?? '';

    const goBack = () => Navigation.goBack(ROUTES.WORKSPACE_TAX_EDIT.getRoute(policyID, taxID));

    const submit = () => {
        const taxName = StringUtils.lineBreaksToSpaces(name).trim();
        // Do not call the API if the edited tax name is the same as the current tag name
        if (currentTaxRate?.name !== taxName && policy?.taxRates?.taxes[taxID]) {
            renamePolicyTax(policyID, taxID, taxName, policy?.taxRates?.taxes[taxID], getReviewWorkspaceSettingsTaskCompletion());
        }
        goBack();
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_TAX_NAME_FORM>) => {
        if (!policy) {
            return {};
        }
        if (values[INPUT_IDS.NAME] === currentTaxRate?.name) {
            return {};
        }
        return validateTaxName(policy, values, translate);
    };

    if (!currentTaxRate) {
        return <NotFoundPage />;
    }

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID="NamePage"
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('common.name')}
                    onBackButtonPress={goBack}
                />

                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    formID={ONYXKEYS.FORMS.WORKSPACE_TAX_NAME_FORM}
                    submitButtonText={translate('workspace.editor.save')}
                    style={[styles.flexGrow1, styles.ph5]}
                    onSubmit={submit}
                    enabledWhenOffline
                    validate={(values) => validate({...values, [INPUT_IDS.NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NAME])})}
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                    shouldUseStrictHtmlTagValidation
                >
                    <AutoGrowHeightInputContainer
                        shouldKeepMinimumHeight
                        style={styles.mb4}
                    >
                        {(maxAutoGrowHeight) => (
                            <InputWrapper
                                InputComponent={TextInput}
                                role={CONST.ROLE.PRESENTATION}
                                inputID={INPUT_IDS.NAME}
                                label={translate('workspace.editor.nameInputLabel')}
                                accessibilityLabel={translate('workspace.editor.nameInputLabel')}
                                value={name}
                                onChangeText={setEditedName}
                                ref={inputCallbackRef}
                                maxAutoGrowHeight={maxAutoGrowHeight}
                                autoGrowSingleLine
                            />
                        )}
                    </AutoGrowHeightInputContainer>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(NamePage);
