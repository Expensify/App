import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import type {Route} from '@src/ROUTES';
import type Policy from '@src/types/onyx/Policy';
import type {PolicyFeatureName} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type MergeFinalApproverProviderConfig = {
    testID: string;
    featureName: PolicyFeatureName;
    backRoute: Route;
    isConnected: (policy: OnyxEntry<Policy>) => boolean;
    getCurrentFinalApprover: (policy: OnyxEntry<Policy>) => string | null;
    getHeaderTitle: (providerName: string) => string;
    getProviderName: (policy: OnyxEntry<Policy>) => string;
    handleSave: (params: {policyID: string; email: string; currentFinalApprover: string | null}) => void;
};

type MergeFinalApproverPickerProps = {
    /** The provider's current final approver, or an empty string when there is none */
    selectedApprover: string;

    /** Saves the approver with the provider and goes back */
    saveApprover: (email: string) => void;
};

type MergeFinalApproverPageBaseProps = {
    policyID: string;
    config: MergeFinalApproverProviderConfig;

    /** Renders the member picker of the page, so each page chooses whether a row tap or Save calls saveApprover */
    children: (pickerProps: MergeFinalApproverPickerProps) => React.ReactNode;
};

function MergeFinalApproverPageBase({policyID, config, children}: MergeFinalApproverPageBaseProps) {
    const styles = useThemeStyles();
    const policy = usePolicy(policyID);
    const finalApprover = config.getCurrentFinalApprover(policy);
    const providerName = config.getProviderName(policy);
    const saveApprover = (email: string) => {
        config.handleSave({policyID, email, currentFinalApprover: finalApprover});
        Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.goBack(config.backRoute));
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={config.featureName}
            policyFeature={CONST.POLICY.POLICY_FEATURE.ACCOUNTING}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={!!policy && !config.isConnected(policy)}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
                testID={config.testID}
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={config.getHeaderTitle(providerName)}
                    onBackButtonPress={() => Navigation.goBack(config.backRoute)}
                />
                {children({selectedApprover: finalApprover ?? '', saveApprover})}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export type {MergeFinalApproverProviderConfig};
export default MergeFinalApproverPageBase;
