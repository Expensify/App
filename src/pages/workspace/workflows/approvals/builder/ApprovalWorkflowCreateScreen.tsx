import StepByStepPage from '@pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsCreatePage';

import BuilderPage from './ApprovalWorkflowBuilderCreatePage';
import withApprovalWorkflowBuilderBeta from './withApprovalWorkflowBuilderBeta';

const ApprovalWorkflowCreateScreen = withApprovalWorkflowBuilderBeta(StepByStepPage, BuilderPage);

export default ApprovalWorkflowCreateScreen;
