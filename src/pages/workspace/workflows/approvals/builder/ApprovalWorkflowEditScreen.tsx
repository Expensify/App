import StepByStepPage from '@pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsEditPage';

import BuilderPage from './ApprovalWorkflowBuilderEditPage';
import withApprovalWorkflowBuilderBeta from './withApprovalWorkflowBuilderBeta';

const ApprovalWorkflowEditScreen = withApprovalWorkflowBuilderBeta(StepByStepPage, BuilderPage);

export default ApprovalWorkflowEditScreen;
