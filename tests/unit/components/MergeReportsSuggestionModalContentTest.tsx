import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import FeatureTraining from '@components/FeatureTraining';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MergeReportsSuggestionModalContent from '@components/MergeReportsSuggestionModalContent';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

// This unit test has no native HybridApp module, which FeatureTraining loads through network configuration.
jest.mock('@expensify/react-native-hybrid-app', () => ({__esModule: true, default: {isHybridApp: () => false}}));

function renderModalContent({move = jest.fn(), merge = jest.fn()} = {}) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <FeatureTraining onConfirm={merge}>
                <MergeReportsSuggestionModalContent onMove={move} />
            </FeatureTraining>
        </ComposeProviders>,
    );
    return {move, merge};
}

describe('MergeReportsSuggestionModalContent', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    it('shows the merge explanation and both choices', async () => {
        // Given the merge suggestion content is rendered
        renderModalContent();
        await waitForBatchedUpdatesWithAct();

        // When the user reads the modal
        const visibleCopy = [
            'Merge these reports instead?',
            "You're moving all the expenses from this report to another one. Merging does it in one step.",
            'Next time, go to Spend > Reports, select both reports, and choose Merge reports.',
            'Merging also deletes the empty report.',
            'Just move',
            'Merge reports',
        ];

        // Then every required instruction and action is visible
        for (const copy of visibleCopy) {
            expect(screen.getByText(copy)).toBeTruthy();
        }
    });

    it('runs the existing move only from the Just move button', async () => {
        // Given the suggestion has separate move and merge actions
        const {move, merge} = renderModalContent();
        await waitForBatchedUpdatesWithAct();

        // When the user explicitly chooses Just move
        fireEvent.press(screen.getByText('Just move'));
        await waitForBatchedUpdatesWithAct();

        // Then only the move continuation runs
        expect(move).toHaveBeenCalledTimes(1);
        expect(merge).not.toHaveBeenCalled();
    });

    it('confirms the feature training flow from the Merge reports button', async () => {
        // Given the suggestion is rendered inside the real FeatureTraining context
        const {move, merge} = renderModalContent();
        await waitForBatchedUpdatesWithAct();

        // When the user chooses Merge reports
        fireEvent.press(screen.getByText('Merge reports'));
        await waitForBatchedUpdatesWithAct();

        // Then FeatureTraining reports confirmation without running the move continuation
        expect(merge).toHaveBeenCalledTimes(1);
        expect(move).not.toHaveBeenCalled();
    });
});
