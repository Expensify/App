import variables from '@styles/variables';

import React, {useState} from 'react';

import type FeatureTrainingProps from './types';

import {FeatureTrainingActionsContext, FeatureTrainingStateContext} from './context';
import useScrollableWrapper from './hooks/useScrollableWrapper';

function FeatureTraining({onConfirm, onWillShowAgainChange, shouldUseScrollView = false, width = variables.featureTrainingModalWidth, children}: FeatureTrainingProps) {
    const [willShowAgain, setWillShowAgain] = useState(true);
    const {Wrapper, wrapperProps} = useScrollableWrapper({shouldUseScrollView, width});

    const toggleWillShowAgain = () => {
        onWillShowAgainChange?.(!willShowAgain);
        setWillShowAgain((prev) => !prev);
    };

    // Closing after confirm is the consumer's responsibility — call it inside onConfirm when desired.
    const handleConfirm = () => {
        onConfirm?.(willShowAgain);
    };

    return (
        <FeatureTrainingStateContext.Provider value={{willShowAgain}}>
            <FeatureTrainingActionsContext.Provider value={{toggleWillShowAgain, handleConfirm}}>
                <Wrapper {...wrapperProps}>{children}</Wrapper>
            </FeatureTrainingActionsContext.Provider>
        </FeatureTrainingStateContext.Provider>
    );
}

FeatureTraining.displayName = 'FeatureTraining';

export default FeatureTraining;
