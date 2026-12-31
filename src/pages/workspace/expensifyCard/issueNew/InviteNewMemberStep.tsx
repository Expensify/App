import InteractiveStepWrapper from '@components/InteractiveStepWrapper';
import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {clearIssueNewCardAssigneePhoneNumber, setDraftInviteAccountID, setIssueNewCardStepAndData} from '@libs/actions/Card';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import WorkspaceInviteMessageComponent from '@pages/workspace/members/WorkspaceInviteMessageComponent';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import React, {useEffect} from 'react';

type InviteeNewMemberStepProps = Omit<WithPolicyAndFullscreenLoadingProps, 'route'> &
    WithCurrentUserPersonalDetailsProps & {
        route: PlatformStackRouteProp<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW>;
        stepNames: readonly string[];
        startStepIndex: number;
    };

function InviteNewMemberStep({policy, route, currentUserPersonalDetails, stepNames, startStepIndex}: InviteeNewMemberStepProps) {
    const {translate} = useLocalize();
    const policyID = route.params.policyID;
    const [issueNewCard] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD}${policyID}`);

    const isEditing = issueNewCard?.isEditing;
    const handleBackButtonPress = () => {
        if (isEditing) {
            setIssueNewCardStepAndData({
                step: CONST.EXPENSIFY_CARD.STEP.ASSIGNEE,
                policyID,
                data: {...issueNewCard?.data, invitingMemberEmail: undefined},
            });
            return;
        }

        setIssueNewCardStepAndData({
            step: CONST.EXPENSIFY_CARD.STEP.ASSIGNEE,
            data: {...issueNewCard?.data, invitingMemberEmail: undefined},
            isEditing: false,
            policyID,
        });
    };

    const goToNextStep = () => {
        const data = {...issueNewCard?.data, assigneeEmail: issueNewCard?.data?.invitingMemberEmail ?? '', invitingMemberEmail: undefined};

        // The shipping name, address and phone number were entered for the previous cardholder
        if (data.assigneeEmail !== issueNewCard?.data?.assigneeEmail) {
            data.shippingAddress = null;
            clearIssueNewCardAssigneePhoneNumber(policyID);
        }

        if (isEditing) {
            setIssueNewCardStepAndData({
                step: CONST.EXPENSIFY_CARD.STEP.CONFIRMATION,
                isEditing: false,
                policyID,
                data,
            });
        } else {
            setIssueNewCardStepAndData({
                step: CONST.EXPENSIFY_CARD.STEP.CARD_TYPE,
                isEditing: false,
                policyID,
                data,
            });
        }
    };

    // If the currently inviting member is already a member of the policy then we should just call goToNextStep
    // See https://github.com/Expensify/App/issues/74256 for more details
    useEffect(() => {
        setDraftInviteAccountID(issueNewCard?.data?.invitingMemberEmail ?? '', issueNewCard?.data?.invitingMemberAccountID ?? undefined, policyID);
        if (!policy?.employeeList?.[issueNewCard?.data?.invitingMemberEmail ?? '']) {
            return;
        }
        goToNextStep();
    }, [issueNewCard?.data?.invitingMemberEmail, policy?.employeeList, goToNextStep, policyID, currentUserPersonalDetails.accountID, issueNewCard?.data?.invitingMemberAccountID]);

    return (
        <InteractiveStepWrapper
            wrapperID="InviteNewMemberStep"
            shouldEnablePickerAvoiding={false}
            shouldEnableMaxHeight
            headerTitle={translate('workspace.card.issueCard')}
            handleBackButtonPress={handleBackButtonPress}
            startStepIndex={startStepIndex}
            stepNames={stepNames}
            enableEdgeToEdgeBottomSafeAreaPadding
            // Android scrolls to the line being typed only as far as the bottom of this page, so the page can't continue behind the keyboard or the offline indicator
            shouldKeyboardOffsetBottomSafeAreaPadding={false}
            shouldMobileOfflineIndicatorStickToBottom={false}
        >
            <WorkspaceInviteMessageComponent
                policy={policy}
                policyID={policyID}
                backTo={undefined}
                currentUserPersonalDetails={currentUserPersonalDetails}
                shouldShowBackButton={false}
                isInviteNewMemberStep
                goToNextStep={goToNextStep}
                shouldShowTooltip={false}
                shouldShowMemberNames={false}
            />
        </InteractiveStepWrapper>
    );
}

export default withPolicyAndFullscreenLoading(withCurrentUserPersonalDetails(InviteNewMemberStep));
