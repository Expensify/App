import WorkspaceCompanyCardsTable from '@components/Tables/WorkspaceCompanyCardsTable';
import type {WorkspaceCompanyCardsTableHandle} from '@components/Tables/WorkspaceCompanyCardsTable';

import useAssignCard from '@hooks/useAssignCard';
import useCompanyCards from '@hooks/useCompanyCards';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDecisionModal from '@hooks/useDecisionModal';
import useLocalize from '@hooks/useLocalize';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import usePolicy from '@hooks/usePolicy';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useWorkspaceDocumentTitle from '@hooks/useWorkspaceDocumentTitle';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {openWorkspace} from '@libs/actions/Policy/Policy';
import {getDomainOrWorkspaceAccountID} from '@libs/CardUtils';
import Growl from '@libs/Growl';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {canMemberWrite, getMemberAccountIDsForWorkspace} from '@libs/PolicyUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import WorkspacePageWithSections from '@pages/workspace/WorkspacePageWithSections';

import {clearBulkUpdateTransactionStartDateSuccess, clearBulkUpdateTransactionStartDateUpdate, openPolicyCompanyCardsFeed, openPolicyCompanyCardsPage} from '@userActions/CompanyCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import React, {useEffect, useEffectEvent, useRef} from 'react';

type WorkspaceCompanyCardsPageProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARDS>;

function WorkspaceCompanyCardsPage({route}: WorkspaceCompanyCardsPageProps) {
    const policyID = route.params.policyID;
    const {translate} = useLocalize();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isMobileSelectionModeEnabled = useMobileSelectionMode();
    const companyCardsTableRef = useRef<WorkspaceCompanyCardsTableHandle>(null);

    const policy = usePolicy(policyID);
    useWorkspaceDocumentTitle(policy?.name, 'workspace.common.companyCards');
    const workspaceAccountID = policy?.policyAccountID ?? CONST.DEFAULT_NUMBER_ID;

    const companyCards = useCompanyCards({policyID});
    const {allCardFeeds, feedName, selectedFeed, bankName, isFeedPending} = companyCards;

    const domainOrWorkspaceAccountID = getDomainOrWorkspaceAccountID(workspaceAccountID, selectedFeed);
    const [companyCardsLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE}${domainOrWorkspaceAccountID}`);

    const bulkTransactionStartDateUpdateID = companyCardsLoadingState?.bulkTransactionStartDateUpdateID;
    const lastHandledBulkTransactionStartDateUpdateID = useRef<string | undefined>(undefined);

    useEffect(() => {
        if (!bulkTransactionStartDateUpdateID || lastHandledBulkTransactionStartDateUpdateID.current === bulkTransactionStartDateUpdateID) {
            return;
        }

        lastHandledBulkTransactionStartDateUpdateID.current = bulkTransactionStartDateUpdateID;
        clearBulkUpdateTransactionStartDateUpdate(domainOrWorkspaceAccountID);
        companyCardsTableRef.current?.clearSelection();
    }, [bulkTransactionStartDateUpdateID, domainOrWorkspaceAccountID]);

    const bulkTransactionStartDateUpdateSuccessID = companyCardsLoadingState?.bulkTransactionStartDateUpdateSuccessID;
    const lastHandledBulkTransactionStartDateUpdateSuccessID = useRef<string | undefined>(undefined);

    useEffect(() => {
        if (!bulkTransactionStartDateUpdateSuccessID || lastHandledBulkTransactionStartDateUpdateSuccessID.current === bulkTransactionStartDateUpdateSuccessID) {
            return;
        }

        lastHandledBulkTransactionStartDateUpdateSuccessID.current = bulkTransactionStartDateUpdateSuccessID;
        clearBulkUpdateTransactionStartDateSuccess(domainOrWorkspaceAccountID);
        Growl.success({bodyText: translate('workspace.companyCards.bulkStartDateUpdated'), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
    }, [bulkTransactionStartDateUpdateSuccessID, domainOrWorkspaceAccountID, translate]);

    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(policy?.employeeList ?? {}));

    const loadPolicyCompanyCardsPage = () => {
        const emailList = Object.keys(getMemberAccountIDsForWorkspace(policy?.employeeList, employeePersonalDetails));
        openPolicyCompanyCardsPage(policyID, domainOrWorkspaceAccountID, emailList, translate);
    };

    const retryPolicyCompanyCardsPage = () => {
        // A lost creation response leaves an optimistic policy that the access wrapper will not refresh. A missing policy is
        // left to the wrapper, which already opens the workspace when it has no data.
        if (policy && policy.policyAccountID === undefined) {
            openWorkspace(policyID, []);
        }
        loadPolicyCompanyCardsPage();
    };

    const {isOffline} = useNetwork({
        onReconnect: retryPolicyCompanyCardsPage,
    });

    // A freshly created workspace has no account ID until the back end returns one, so we can't treat the policy as loaded yet.
    // Offline that response can never arrive, so we consider the policy loaded to avoid showing a spinner that would never resolve.
    const isPolicyLoaded = !!policy && (policy.policyAccountID !== undefined || isOffline);

    const isLoading = !isOffline && !allCardFeeds;

    const hasFeedsLoaded = !!allCardFeeds && Object.keys(allCardFeeds).length > 0;

    const isPageFetchPending = !hasFeedsLoaded;

    const loadPolicyCompanyCardsPageEvent = useEffectEvent(() => {
        if (isOffline || hasFeedsLoaded) {
            return;
        }

        loadPolicyCompanyCardsPage();
    });

    useEffect(() => {
        // Removing the last cached feed must start the request that releases the table's initial-loading guard.
        loadPolicyCompanyCardsPageEvent();
    }, [hasFeedsLoaded]);

    const loadPolicyCompanyCardsFeed = () => {
        if (isLoading || !bankName || isFeedPending || isOffline) {
            return;
        }

        openPolicyCompanyCardsFeed(domainOrWorkspaceAccountID, policyID, bankName, translate);
    };

    useEffect(() => {
        loadPolicyCompanyCardsFeed();
    }, [loadPolicyCompanyCardsFeed]);

    const {showDecisionModal} = useDecisionModal();
    const showOfflineModal = () => {
        showDecisionModal({
            title: translate('common.youAppearToBeOffline'),
            prompt: translate('common.offlinePrompt'),
            secondOptionText: translate('common.buttonConfirm'),
        });
    };
    const {assignCard, isAssigningCardDisabled} = useAssignCard({feedName, policyID, onOfflineAssign: showOfflineModal});
    const canWriteCompanyCards = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS);
    const isSelectionModeEnabled = isMobileSelectionModeEnabled && shouldUseNarrowLayout;

    const handleBackButtonPress = () => {
        if (isMobileSelectionModeEnabled) {
            companyCardsTableRef.current?.clearSelection();
            turnOffMobileSelectionMode();
            return;
        }

        Navigation.goBack();
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={route.params.policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS}
        >
            <WorkspacePageWithSections
                headerText={translate(isSelectionModeEnabled ? 'common.selectMultiple' : 'workspace.common.companyCards')}
                route={route}
                policyFeature={CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS}
                onBackButtonPress={handleBackButtonPress}
                shouldUseHeadlineHeader={!isSelectionModeEnabled}
                shouldShowOfflineIndicatorInWideScreen
                showLoadingAsFirstRender={false}
                addBottomSafeAreaPadding
            >
                <WorkspaceCompanyCardsTable
                    ref={companyCardsTableRef}
                    policyID={policyID}
                    isPolicyLoaded={isPolicyLoaded}
                    isPageFetchPending={isPageFetchPending}
                    domainOrWorkspaceAccountID={domainOrWorkspaceAccountID}
                    companyCards={companyCards}
                    onAssignCard={assignCard}
                    isAssigningCardDisabled={isAssigningCardDisabled || !canWriteCompanyCards}
                    canWriteCompanyCards={canWriteCompanyCards}
                    isSelectionModeEnabled={isSelectionModeEnabled}
                    onReloadPage={retryPolicyCompanyCardsPage}
                    onReloadFeed={loadPolicyCompanyCardsFeed}
                />
            </WorkspacePageWithSections>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceCompanyCardsPage;
