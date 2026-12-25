import ConnectionLayout from '@components/ConnectionLayout';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {isAuthenticationError} from '@libs/actions/connections';
import {connectToCampfire} from '@libs/actions/connections/Campfire';
import {addErrorMessage} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/CampfireCredentialsForm';

import React from 'react';
import {View} from 'react-native';

type CampfireSetupPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_SETUP>;

function CampfireSetupPage({route}: CampfireSetupPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();
    const policyID: string = route.params.policyID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const config = policy?.connections?.campfire?.config;
    const shouldBeBlocked = !!config?.isConfigured && !isAuthenticationError(policy, CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE);
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();

    const confirmCredentials = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.CAMPFIRE_CREDENTIALS_FORM>) => {
        connectToCampfire(policyID, values[INPUT_IDS.API_KEY], getReviewWorkspaceSettingsTaskCompletion());
        Navigation.dismissModal();
    };

    const formItems = Object.values(INPUT_IDS);
    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.CAMPFIRE_CREDENTIALS_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.CAMPFIRE_CREDENTIALS_FORM> = {};

        for (const formItem of formItems) {
            if (values[formItem]) {
                continue;
            }
            addErrorMessage(errors, formItem, translate('common.error.fieldRequired'));
        }
        return errors;
    };

    return (
        <ConnectionLayout
            displayName="CampfireSetupPage"
            headerTitle="workspace.campfire.campfireSetup"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={[styles.flex1]}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE}
            shouldBeBlocked={shouldBeBlocked}
            shouldLoadForEmptyConnection
            shouldUseScrollView={false}
        >
            <FormProvider
                style={[styles.flexGrow1, styles.ph5]}
                formID={ONYXKEYS.FORMS.CAMPFIRE_CREDENTIALS_FORM}
                validate={validate}
                onSubmit={confirmCredentials}
                submitButtonText={translate('common.confirm')}
                shouldValidateOnBlur
                shouldUseScrollView
                shouldValidateOnChange
                addBottomSafeAreaPadding
            >
                <Text style={[styles.textHeadlineH1, styles.pb5, styles.pt3]}>{translate('workspace.campfire.enterCredentials')}</Text>
                <View style={[styles.renderHTML, styles.mb5]}>
                    <RenderHTML html={translate('workspace.campfire.howToFindAPIKey')} />
                </View>

                {formItems.map((formItem, index) => (
                    <View
                        style={styles.mb4}
                        key={formItem}
                    >
                        <InputWrapper
                            InputComponent={TextInput}
                            inputID={formItem}
                            ref={index === 0 ? inputCallbackRef : undefined}
                            label={translate(`common.${formItem}`)}
                            aria-label={translate(`common.${formItem}`)}
                            role={CONST.ROLE.PRESENTATION}
                            spellCheck={false}
                            secureTextEntry={formItem === INPUT_IDS.API_KEY}
                            autoCorrect={false}
                            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                        />
                    </View>
                ))}
            </FormProvider>
        </ConnectionLayout>
    );
}

export default CampfireSetupPage;
