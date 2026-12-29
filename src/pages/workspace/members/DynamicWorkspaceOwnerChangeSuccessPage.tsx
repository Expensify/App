import ConfirmationPageDefault from '@components/ConfirmationPage/composed/ConfirmationPageDefault';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import LottieAnimations from '@components/LottieAnimations';
import ScreenWrapper from '@components/ScreenWrapper';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {clearWorkspaceOwnerChangeFlow} from '@userActions/Policy/Member';
import {openPolicyProfilePage} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React, {useCallback, useEffect, useRef} from 'react';

type DynamicWorkspaceOwnerChangeSuccessPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_OWNER_CHANGE_SUCCESS>;

function DynamicWorkspaceOwnerChangeSuccessPage({route}: DynamicWorkspaceOwnerChangeSuccessPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const policyID = route.params.policyID;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_OWNER_CHANGE_SUCCESS.path);

    const closePage = useCallback(() => {
        Navigation.goBack(backPath);
        clearWorkspaceOwnerChangeFlow(policyID);
    }, [backPath, policyID]);

    const policy = usePolicy(policyID);
    const shouldShowRef = useRef(!policy?.errorFields?.changeOwner && policy?.isChangeOwnerSuccessful);
    const changeOwnerPolicyCount = policy?.changeOwnerPolicyCount;

    // The server has already moved the payer. Refetch so the local policy stops reporting the former owner as payer.
    useEffect(() => {
        openPolicyProfilePage(policyID);
    }, [policyID]);

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            shouldBeBlocked={!shouldShowRef.current}
            canBeAccessedIfArchived
        >
            <ScreenWrapper testID="DynamicWorkspaceOwnerChangeSuccessPage">
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.changeOwner.changeOwnerPageTitle')}
                    onBackButtonPress={closePage}
                />
                <ConfirmationPageDefault
                    illustration={LottieAnimations.Fireworks}
                    heading={translate('workspace.changeOwner.successTitle')}
                    description={
                        changeOwnerPolicyCount
                            ? translate('workspace.changeOwner.successAllWorkspacesDescription', {count: changeOwnerPolicyCount})
                            : translate('workspace.changeOwner.successDescription')
                    }
                    descriptionStyle={styles.textSupporting}
                    buttonText={translate('common.buttonConfirm')}
                    buttonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.OWNER_CHANGE_SUCCESS_CONFIRM}
                    onButtonPress={closePage}
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default DynamicWorkspaceOwnerChangeSuccessPage;
