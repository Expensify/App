/**
 * Picks the page of an approval workflow screen: the single-panel builder for accounts on its beta, and the step-by-step page
 * for everyone else.
 */
import usePermissions from '@hooks/usePermissions';

import CONST from '@src/CONST';

import type {ComponentType} from 'react';

import React from 'react';

function withApprovalWorkflowBuilderBeta<TProps extends Record<string, unknown>>(StepByStepPage: ComponentType<TProps>, BuilderPage: ComponentType<TProps>) {
    function ApprovalWorkflowScreen(props: TProps) {
        const {isBetaEnabled} = usePermissions();
        const Page = isBetaEnabled(CONST.BETAS.APPROVAL_WORKFLOW_BUILDER) ? BuilderPage : StepByStepPage;
        return (
            <Page
                // eslint-disable-next-line react/jsx-props-no-spreading -- the screen's props go to whichever page it shows
                {...props}
            />
        );
    }

    return ApprovalWorkflowScreen;
}

export default withApprovalWorkflowBuilderBeta;
