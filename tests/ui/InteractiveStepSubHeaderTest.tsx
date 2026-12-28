import {render} from '@testing-library/react-native';

import InteractiveStepSubHeader from '@components/InteractiveStepSubHeader';
import {LocaleContextProvider} from '@components/LocaleContextProvider';

import React from 'react';

const mockMountedSteps: number[] = [];

// Each step records when it mounts, so the test can tell a reused step from a new one
jest.mock('@components/InteractiveStepButton', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    return jest.fn(({stepNumber}: {stepNumber: number}) => {
        useEffect(() => {
            mockMountedSteps.push(stepNumber);
        }, [stepNumber]);
        return null;
    });
});

const SIX_STEPS = ['1', '2', '3', '4', '5', '6'];
const SEVEN_STEPS = [...SIX_STEPS, '7'];

function renderHeader(stepNames: string[]) {
    return render(
        <LocaleContextProvider>
            <InteractiveStepSubHeader
                stepNames={stepNames}
                startStepIndex={5}
                currentStepAccessibilityDescription="Shipping address"
            />
        </LocaleContextProvider>,
    );
}

describe('InteractiveStepSubHeader', () => {
    beforeEach(() => {
        mockMountedSteps.length = 0;
    });

    it('mounts the last step again when a step is added after it', () => {
        // Given a header with six steps
        const {rerender} = renderHeader(SIX_STEPS);
        mockMountedSteps.length = 0;

        // When a seventh step is added, like the phone number step after an admin picks Enter address
        rerender(
            <LocaleContextProvider>
                <InteractiveStepSubHeader
                    stepNames={SEVEN_STEPS}
                    startStepIndex={5}
                    currentStepAccessibilityDescription="Shipping address"
                />
            </LocaleContextProvider>,
        );

        // Then step six is mounted again with its line, because native layout keeps a reused step at its old width
        expect(mockMountedSteps).toEqual([6, 7]);
    });

    it('mounts the last step again when the step after it is removed', () => {
        // Given a header with seven steps
        const {rerender} = renderHeader(SEVEN_STEPS);
        mockMountedSteps.length = 0;

        // When the seventh step is removed, like the phone number step after an admin goes back to Prompt cardholder
        rerender(
            <LocaleContextProvider>
                <InteractiveStepSubHeader
                    stepNames={SIX_STEPS}
                    startStepIndex={5}
                    currentStepAccessibilityDescription="Shipping address"
                />
            </LocaleContextProvider>,
        );

        // Then step six is mounted again without its line, so it doesn't stretch over the space the seventh step left
        expect(mockMountedSteps).toEqual([6]);
    });
});
