import type {FileObject} from '@src/types/utils/Attachment';

type CreateWorkspaceParams = {
    policyID: string;
    adminsChatReportID: string;
    expenseChatReportID: string;
    ownerEmail: string;
    makeMeAdmin: boolean;
    policyName: string;
    type: string;
    adminsCreatedReportActionID: string;
    expenseCreatedReportActionID: string;
    customUnitID: string;
    customUnitRateID: string;
    engagementChoice?: string;
    guidedSetupData?: string;
    currency: string;
    file?: FileObject;
    companySize?: string;
    userReportedIntegration?: string;
    userReportedIntegrationName?: string;
    memberData?: string;
    features?: string;
    shouldAddGuideWelcomeMessage?: boolean;
    areDistanceRatesEnabled?: boolean;
    optimisticConciergeReportActionID?: string;
    personalTrackGoal?: string;
};

export default CreateWorkspaceParams;
