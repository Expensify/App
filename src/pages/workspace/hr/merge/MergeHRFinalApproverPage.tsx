import WorkspaceMembersConfirmedSelectionList from '@components/WorkspaceMembersConfirmedSelectionList';

import useLocalize from '@hooks/useLocalize';

import {updateMergeFinalApprover} from '@libs/actions/connections/merge';
import {getConnectedHRProvider} from '@libs/merge/HRUtils';
import {isMergeConnected} from '@libs/merge/MergeUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import MergeFinalApproverPageBase from '@pages/workspace/merge/MergeFinalApproverPageBase';
import type {MergeFinalApproverProviderConfig} from '@pages/workspace/merge/MergeFinalApproverPageBase';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type MergeHRFinalApproverPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.HR_MERGE_FINAL_APPROVER>;

function MergeHRFinalApproverPage({
    route: {
        params: {policyID},
    },
}: MergeHRFinalApproverPageProps) {
    const {translate} = useLocalize();

    const config: MergeFinalApproverProviderConfig = {
        testID: 'MergeHRFinalApproverPage',
        isConnected: (policy) => isMergeConnected(policy, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR),
        featureName: CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED,
        backRoute: ROUTES.WORKSPACE_CONNECTIONS_HR.getRoute(policyID),
        getCurrentFinalApprover: (policy) => policy?.connections?.merge_hris?.config?.finalApprover ?? null,
        getProviderName: (policy) => getConnectedHRProvider(policy)?.displayName ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.merge_hris,
        getHeaderTitle: (providerName) => translate('workspace.hr.providerFinalApprover', providerName),
        handleSave: ({policyID: id, email, currentFinalApprover}) => updateMergeFinalApprover(id, CONST.POLICY.CONNECTIONS.NAME.MERGE_HR, email, currentFinalApprover),
    };

    return (
        <MergeFinalApproverPageBase
            policyID={policyID}
            config={config}
        >
            {({selectedApprover, saveApprover}) => (
                <WorkspaceMembersConfirmedSelectionList
                    key={policyID}
                    policyID={policyID}
                    selectedApprover={selectedApprover}
                    onSave={saveApprover}
                />
            )}
        </MergeFinalApproverPageBase>
    );
}

export default MergeHRFinalApproverPage;
