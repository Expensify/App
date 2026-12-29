import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateWorkspaceClientID} from '@libs/actions/Policy/Policy';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/WorkspaceClientIDForm';

import React from 'react';
import {Keyboard} from 'react-native';

import type {WithPolicyProps} from './withPolicy';

import AccessOrNotFoundWrapper from './AccessOrNotFoundWrapper';
import withPolicy from './withPolicy';

type Props = WithPolicyProps;

function WorkspaceOverviewClientIDPage({policy}: Props) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_CLIENT_ID_FORM>) => {
        if (!policy || policy.isPolicyUpdating) {
            return;
        }

        const clientID = values.clientID.trim();
        // A workspace without a client ID has none stored, while the input then holds an empty text
        const hasClientID = !!clientID || !!policy.clientID;
        if (hasClientID && clientID !== policy.clientID) {
            updateWorkspaceClientID(policy.id, clientID, policy.clientID);
        }
        Keyboard.dismiss();
        Navigation.goBack();
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policy?.id}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
            shouldBeBlocked={!account?.isApprovedAccountant}
        >
            <ScreenWrapper
                shouldEnableMaxHeight
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="WorkspaceOverviewClientIDPage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.common.clientID')} />
                <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.common.clientIDInputHint')}</Text>
                <FormProvider
                    formID={ONYXKEYS.FORMS.WORKSPACE_CLIENT_ID_FORM}
                    submitButtonText={translate('workspace.editor.save')}
                    style={[styles.flexGrow1, styles.ph5]}
                    onSubmit={submit}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                >
                    <InputWrapper
                        InputComponent={TextInput}
                        role={CONST.ROLE.PRESENTATION}
                        inputID={INPUT_IDS.CLIENT_ID}
                        label={translate('workspace.common.clientID')}
                        accessibilityLabel={translate('workspace.common.clientID')}
                        defaultValue={policy?.clientID}
                        shouldFollowStoredValue
                        spellCheck={false}
                        containerStyles={styles.mb4}
                        autoFocus
                    />
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicy(WorkspaceOverviewClientIDPage);
