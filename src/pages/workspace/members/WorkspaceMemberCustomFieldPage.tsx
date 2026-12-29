import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateMemberCustomField} from '@libs/actions/Policy/Policy';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {isCustomFieldType} from '@libs/PolicyUtils';
import {getMemberLoginByAccountID} from '@libs/WorkArrangementUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {loginSelector} from '@src/selectors/PersonalDetails';

import React, {useState} from 'react';
import {View} from 'react-native';

type WorkspaceMemberCustomFieldPageProps = Omit<WithPolicyAndFullscreenLoadingProps, 'route'> &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBER_CUSTOM_FIELD>;

function WorkspaceMemberCustomFieldPage({policy, route}: WorkspaceMemberCustomFieldPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();
    const params = route.params;
    const customFieldType = params.customFieldType;
    const accountID = Number(params.accountID);
    const [memberLoginFromDetails] = usePersonalDetail(accountID, loginSelector);
    const memberLogin = memberLoginFromDetails ?? getMemberLoginByAccountID(policy, accountID);
    const member = policy?.employeeList?.[memberLogin];
    // The route's last segment matches any member subpage, such as a tag visibility link with its orderWeight removed
    const isValidCustomFieldType = isCustomFieldType(customFieldType);
    const customFieldKey = CONST.CUSTOM_FIELD_KEYS[customFieldType];
    const [editedCustomField, setEditedCustomField] = useState<string>();
    const customField = editedCustomField ?? member?.[customFieldKey ?? ''] ?? '';
    const customFieldText = isValidCustomFieldType ? translate(`workspace.common.${customFieldType}`) : '';
    const policyID = params.policyID;
    const goBack = () => {
        Navigation.goBack(ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(policyID, accountID));
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyFeature={CONST.POLICY.POLICY_FEATURE.MEMBERS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={!member || !isValidCustomFieldType}
        >
            <ScreenWrapper
                testID="WorkspaceMemberCustomFieldPage"
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={customFieldText}
                    onBackButtonPress={goBack}
                />
                <View style={[styles.ph5, styles.pb5]}>
                    <Text>{translate('workspace.common.customFieldHint')}</Text>
                </View>
                <FormProvider
                    formID={ONYXKEYS.FORMS.WORKSPACE_MEMBER_CUSTOM_FIELD_FORM}
                    style={[styles.flexGrow1, styles.ph5]}
                    enabledWhenOffline
                    submitButtonText={translate('common.save')}
                    onSubmit={() => {
                        updateMemberCustomField(params.policyID, memberLogin, customFieldType, customField.trim(), member?.[customFieldKey]);
                        goBack();
                    }}
                >
                    <InputWrapper
                        ref={inputCallbackRef}
                        InputComponent={TextInput}
                        label={customFieldText}
                        accessibilityLabel={customFieldText}
                        role={CONST.ROLE.PRESENTATION}
                        inputID="customField"
                        value={customField}
                        onChangeText={setEditedCustomField}
                    />
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceMemberCustomFieldPage);
