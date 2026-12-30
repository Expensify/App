import StepByStepPage from '@pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApproverPage';

import BuilderPage from './ApprovalWorkflowBuilderApproverPage';
import withApprovalWorkflowBuilderBeta from './withApprovalWorkflowBuilderBeta';

const ApprovalWorkflowApproverScreen = withApprovalWorkflowBuilderBeta(StepByStepPage, BuilderPage);

export default ApprovalWorkflowApproverScreen;
