import StepByStepPage from '@pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApprovalLimitPage';

import BuilderPage from './ApprovalWorkflowBuilderLimitPage';
import withApprovalWorkflowBuilderBeta from './withApprovalWorkflowBuilderBeta';

const ApprovalWorkflowLimitScreen = withApprovalWorkflowBuilderBeta(StepByStepPage, BuilderPage);

export default ApprovalWorkflowLimitScreen;
