import EditFieldScreen from '@components/EditFieldScreen';
import TextFieldForm from '@components/Form/TextFieldForm';

import useLocalize from '@hooks/useLocalize';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {isRequiredFulfilled} from '@libs/ValidationUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';

import {setPolicyCustomTaxName} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/WorkspaceTaxCustomName';

import React from 'react';

type WorkspaceTaxesSettingsCustomTaxNameProps = WithPolicyAndFullscreenLoadingProps &
    PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.TAXES_SETTINGS_CUSTOM_TAX_NAME>;

function WorkspaceTaxesSettingsCustomTaxName({
    route: {
        params: {policyID},
    },
    policy,
}: WorkspaceTaxesSettingsCustomTaxNameProps) {
    const {translate} = useLocalize();
    const currentName = policy?.taxRates?.name;

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_TAXES_ENABLED}
        >
            <EditFieldScreen
                title={translate('workspace.taxes.customTaxName')}
                testID="WorkspaceTaxesSettingsCustomTaxName"
            >
                <TextFieldForm
                    formID={ONYXKEYS.FORMS.WORKSPACE_TAX_CUSTOM_NAME}
                    inputID={INPUT_IDS.NAME}
                    label={translate('workspace.editor.nameInputLabel')}
                    defaultValue={currentName}
                    characterLimit={CONST.TAX_RATES.CUSTOM_NAME_MAX_LENGTH}
                    validate={(name) => (isRequiredFulfilled(name) ? undefined : translate('workspace.taxes.error.customNameRequired'))}
                    onSave={(name) => setPolicyCustomTaxName(policyID, name, currentName)}
                    onClose={() => Navigation.goBack(ROUTES.WORKSPACE_TAXES_SETTINGS.getRoute(policyID))}
                />
            </EditFieldScreen>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceTaxesSettingsCustomTaxName);
