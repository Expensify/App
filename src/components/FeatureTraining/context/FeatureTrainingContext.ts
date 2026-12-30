import {createContext, useContext} from 'react';

import type {FeatureTrainingActionsValue, FeatureTrainingStateValue} from './types';

const defaultState: FeatureTrainingStateValue = {
    willShowAgain: true,
};

const defaultActions: FeatureTrainingActionsValue = {
    toggleWillShowAgain: () => {},
    handleConfirm: () => {},
};

const FeatureTrainingStateContext = createContext<FeatureTrainingStateValue>(defaultState);
const FeatureTrainingActionsContext = createContext<FeatureTrainingActionsValue>(defaultActions);

function useFeatureTrainingState(): FeatureTrainingStateValue {
    return useContext(FeatureTrainingStateContext);
}

function useFeatureTrainingActions(): FeatureTrainingActionsValue {
    return useContext(FeatureTrainingActionsContext);
}

export {FeatureTrainingStateContext, FeatureTrainingActionsContext, useFeatureTrainingState, useFeatureTrainingActions};
