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
import useThemeStyles from '@hooks/useThemeStyles';

import {isAuthenticationError} from '@libs/actions/connections';
import {connectToBusinessCentral} from '@libs/actions/connections/BusinessCentral';
import {addErrorMessage} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/BusinessCentralCredentialsForm';

import React from 'react';
import {View} from 'react-native';

type BusinessCentralSetupPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_SETUP>;

type BusinessCentralCredentials = FormOnyxValues<typeof ONYXKEYS.FORMS.BUSINESS_CENTRAL_CREDENTIALS_FORM>;

const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Tenant domains allow internal hyphens in each label, but the final label must contain only letters.
const TENANT_DOMAIN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]+$/i;

function normalizeCredentials(values: BusinessCentralCredentials): BusinessCentralCredentials {
    // The client secret must reach the connection action exactly as entered.
    return {
        ...values,
        // eslint-disable-next-line rulesdir/no-default-id-values -- Unset credential inputs must normalize to empty strings for required-field validation.
        tenantID: StringUtils.removeInvisibleCharacters(values.tenantID ?? '').trim(),
        // eslint-disable-next-line rulesdir/no-default-id-values -- Unset credential inputs must normalize to empty strings for required-field validation.
        clientID: StringUtils.removeInvisibleCharacters(values.clientID ?? '').trim(),
        environmentName: StringUtils.removeInvisibleCharacters(values.environmentName ?? ''),
    };
}

function BusinessCentralSetupPage({route}: BusinessCentralSetupPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();
    const policyID: string = route.params.policyID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const config = policy?.connections?.businessCentral?.config;
    const shouldBeBlocked = !!config?.isConfigured && !isAuthenticationError(policy, CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL);

    const confirmCredentials = (values: BusinessCentralCredentials) => {
        connectToBusinessCentral(policyID, normalizeCredentials(values));
        Navigation.dismissModal();
    };

    const formItems = Object.values(INPUT_IDS);
    const validate = (values: BusinessCentralCredentials) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.BUSINESS_CENTRAL_CREDENTIALS_FORM> = {};
        const normalizedValues = normalizeCredentials(values);

        for (const formItem of formItems) {
            if (StringUtils.removeInvisibleCharacters(normalizedValues[formItem] ?? '')) {
                continue;
            }
            addErrorMessage(errors, formItem, translate('common.error.fieldRequired'));
        }

        if (!errors.tenantID && !GUID_REGEX.test(normalizedValues.tenantID) && !TENANT_DOMAIN_REGEX.test(normalizedValues.tenantID)) {
            addErrorMessage(errors, INPUT_IDS.TENANT_ID, translate('workspace.businessCentral.invalidTenantID'));
        }
        if (!errors.clientID && !GUID_REGEX.test(normalizedValues.clientID)) {
            addErrorMessage(errors, INPUT_IDS.CLIENT_ID, translate('workspace.businessCentral.invalidClientID'));
        }
        return errors;
    };

    return (
        <ConnectionLayout
            displayName="BusinessCentralSetupPage"
            headerTitle="workspace.businessCentral.businessCentralSetup"
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            contentContainerStyle={[styles.flex1]}
            titleStyle={styles.ph5}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL}
            shouldBeBlocked={shouldBeBlocked}
            shouldLoadForEmptyConnection
            shouldUseScrollView={false}
        >
            <FormProvider
                style={[styles.flexGrow1, styles.ph5]}
                formID={ONYXKEYS.FORMS.BUSINESS_CENTRAL_CREDENTIALS_FORM}
                validate={validate}
                onSubmit={confirmCredentials}
                shouldTrimValues={false}
                shouldPreserveCustomValidationErrors
                submitButtonText={translate('common.confirm')}
                shouldValidateOnBlur
                shouldUseScrollView
                shouldValidateOnChange
                addBottomSafeAreaPadding
            >
                <Text style={[styles.textHeadlineH1, styles.pb5, styles.pt3]}>{translate('workspace.businessCentral.enterCredentials')}</Text>
                <View style={[styles.renderHTML, styles.mb5]}>
                    <RenderHTML html={translate('workspace.businessCentral.helpArticle')} />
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
                            autoCapitalize="none"
                            secureTextEntry={formItem === INPUT_IDS.CLIENT_SECRET}
                            autoCorrect={false}
                            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                        />
                    </View>
                ))}
            </FormProvider>
        </ConnectionLayout>
    );
}

export default BusinessCentralSetupPage;
