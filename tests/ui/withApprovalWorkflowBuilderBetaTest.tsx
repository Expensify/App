import {render, screen} from '@testing-library/react-native';

import Text from '@components/Text';

import withApprovalWorkflowBuilderBeta from '@pages/workspace/workflows/approvals/builder/withApprovalWorkflowBuilderBeta';

import CONST from '@src/CONST';

import React from 'react';

let mockBetas: string[] = [];
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: (beta: string) => mockBetas.includes(beta)}));

function StepByStepPage({title}: {title: string}) {
    return <Text>{`step by step ${title}`}</Text>;
}

function BuilderPage({title}: {title: string}) {
    return <Text>{`builder ${title}`}</Text>;
}

describe('withApprovalWorkflowBuilderBeta', () => {
    const Screen = withApprovalWorkflowBuilderBeta(StepByStepPage, BuilderPage);

    it.each([
        ['step by step', 'off the builder beta', []],
        ['builder', 'on the builder beta', [CONST.BETAS.APPROVAL_WORKFLOW_BUILDER]],
    ])('shows the %s page to an account %s', (pageName, _account, betas) => {
        // Given an account with these betas
        mockBetas = betas;

        // When the screen opens
        render(<Screen title="page" />);

        // Then it shows the page for that account, with the screen's props
        expect(screen.getByText(`${pageName} page`)).toBeTruthy();
    });
});
