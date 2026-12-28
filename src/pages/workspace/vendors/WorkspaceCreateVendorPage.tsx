import type {FormOnyxValues} from '@components/Form/types';
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import usePolicyData from '@hooks/usePolicyData';
import useThemeStyles from '@hooks/useThemeStyles';

import {createPolicyVendor} from '@libs/actions/Policy/Vendor';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {canCreatePolicyVendor} from '@libs/PolicyUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import {getQuickbooksOnlineIntegrationName} from '@pages/workspace/accounting/utils';

import CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import React from 'react';

import VendorForm from './VendorForm';

type WorkspaceCreateVendorPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.VENDOR_CREATE>;

function WorkspaceCreateVendorPage({route}: WorkspaceCreateVendorPageProps) {
    const {policyID} = route.params;
    const {policy, vendors: policyVendors} = usePolicyData(policyID);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();

    const integrationName = getQuickbooksOnlineIntegrationName(policy, translate);
    const canCreate = canCreatePolicyVendor(policy, currentUserPersonalDetails.email);

    const handleSubmit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM>) => {
        const trimmedName = values.vendorName.trim();
        createPolicyVendor({
            policyID,
            vendorName: trimmedName,
            failureMessage: translate('workspace.vendors.createFailureMessage', trimmedName, integrationName),
            policy,
        });
        Navigation.goBack();
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.VENDORS}
            shouldBeBlocked={!canCreate}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
                testID="WorkspaceCreateVendorPage"
                shouldEnableMaxHeight
            >
                <Header>
                    <Header.BackButton onPress={() => Navigation.goBack()} />
                    <Header.Title title={translate('workspace.vendors.addVendor')} />
                </Header>
                <VendorForm
                    policyVendors={policyVendors}
                    integrationName={integrationName}
                    onSubmit={handleSubmit}
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceCreateVendorPage;
