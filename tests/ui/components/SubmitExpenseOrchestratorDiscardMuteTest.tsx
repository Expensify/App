import {act, render} from '@testing-library/react-native';

import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import {isFlowDiscardPromptSuppressed, releaseFlowDiscardPromptSuppression} from '@libs/Navigation/helpers/discardPromptState';
import isReportOpenInSuperWideRHP from '@libs/Navigation/helpers/isReportOpenInSuperWideRHP';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';

import {getSubmitHandler, SUBMIT_HANDLER} from '@pages/iou/request/step/confirmation/getSubmitHandler';
import type {SubmitHandler} from '@pages/iou/request/step/confirmation/getSubmitHandler';
import {dismissOnly, dismissRHPToReport, dismissSuperWideRHP, dismissWideToNewSearchType, executeDismissModalStrategy} from '@pages/iou/request/step/confirmation/submitDismissStrategies';
import SubmitExpenseOrchestrator from '@pages/iou/request/step/confirmation/SubmitExpenseOrchestrator';
import type {SubmitExpenseOrchestratorProps} from '@pages/iou/request/step/confirmation/SubmitExpenseOrchestrator';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

// The handler is picked by mocking the decision, so each test reaches one handler without building the navigation state that leads to it
jest.mock('@pages/iou/request/step/confirmation/getSubmitHandler', () => ({
    ...jest.requireActual<Record<string, unknown>>('@pages/iou/request/step/confirmation/getSubmitHandler'),
    getSubmitHandler: jest.fn(),
}));
jest.mock('@pages/iou/request/step/confirmation/submitDismissStrategies', () => ({
    dismissOnly: jest.fn(),
    dismissRHPToReport: jest.fn(),
    dismissSuperWideRHP: jest.fn(),
    dismissWideToNewSearchType: jest.fn(),
    executeDismissModalStrategy: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    dismissModal: jest.fn(),
    revealRouteBeforeDismissingModal: jest.fn(),
    navigate: jest.fn(),
    getIsFullscreenPreInsertedUnderRHP: jest.fn(() => false),
    getPreInsertedFullscreenRouteName: jest.fn(() => undefined),
    navigationRef: {getRootState: jest.fn(() => ({routes: []}))},
}));
jest.mock('@libs/getIsNarrowLayout', () => jest.fn(() => false));
jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn(() => false));
jest.mock('@libs/Navigation/helpers/isReportOpenInSuperWideRHP', () => jest.fn(() => false));
jest.mock('@libs/Navigation/helpers/isReportOpenInRHP', () => jest.fn(() => false));
jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => jest.fn(() => false));
jest.mock('@libs/SearchQueryUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/SearchQueryUtils'),
    getCurrentSearchQueryJSON: jest.fn(() => undefined),
}));
jest.mock('@libs/telemetry/submitFollowUpAction', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/telemetry/submitFollowUpAction'),
    startTracking: jest.fn(),
    setFastPath: jest.fn(),
    setPendingSubmitFollowUpAction: jest.fn(),
}));
jest.mock('@libs/pendingSearchWrite', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/pendingSearchWrite'),
    markPendingSearchWrite: jest.fn(),
    holdPendingSearchWriteFlush: jest.fn(),
    releasePendingSearchWriteFlush: jest.fn(),
}));

const DESTINATION_REPORT_ID = 'report123';

let muteStatesWhenClosing: boolean[] = [];
let muteStatesWhenWriting: boolean[] = [];

function recordMuteStateWhenClosing() {
    muteStatesWhenClosing.push(isFlowDiscardPromptSuppressed());
}

function createTransaction() {
    muteStatesWhenWriting.push(isFlowDiscardPromptSuppressed());
    return false;
}

const revealPreMountDestination = jest.fn(recordMuteStateWhenClosing);

const defaultProps: Omit<SubmitExpenseOrchestratorProps, 'children'> = {
    createTransaction,
    destinationReportID: DESTINATION_REPORT_ID,
    isFromGlobalCreate: true,
    iouType: CONST.IOU.TYPE.SUBMIT,
    isSelfDMDestination: false,
    isLookingAroundUser: false,
    requestType: CONST.IOU.REQUEST_TYPE.MANUAL,
    canDismissFromSearch: true,
    gpsRequired: false,
    isDistanceRequest: false,
    isMovingTransactionFromTrackExpense: false,
    isUnreported: false,
    isCategorizingTrackExpense: false,
    isSharingTrackExpense: false,
    isPerDiemRequest: false,
    receiptFiles: {},
    isFromGlobalCreateOnTransaction: false,
    isFromFloatingActionButtonOnTransaction: false,
    revealPreMountDestination,
};

async function submitWithHandler(handler: SubmitHandler, props: Partial<Omit<SubmitExpenseOrchestratorProps, 'children'>> = {}) {
    jest.mocked(getSubmitHandler).mockReturnValue(handler);
    let confirm: (() => void) | undefined;
    render(
        <SubmitExpenseOrchestrator
            {...defaultProps}
            {...props}
        >
            {({onConfirm}) => {
                confirm = onConfirm;
                return null;
            }}
        </SubmitExpenseOrchestrator>,
    );
    await waitForBatchedUpdatesWithAct();
    act(() => {
        confirm?.();
    });
}

describe('SubmitExpenseOrchestrator discard prompt mute', () => {
    let requestAnimationFrameSpy: jest.SpyInstance;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        releaseFlowDiscardPromptSuppression();
        muteStatesWhenClosing = [];
        muteStatesWhenWriting = [];
        jest.mocked(getIsNarrowLayout).mockReturnValue(false);
        jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(false);
        jest.mocked(isReportOpenInSuperWideRHP).mockReturnValue(false);
        jest.mocked(Navigation.dismissModal).mockImplementation(recordMuteStateWhenClosing);
        jest.mocked(Navigation.revealRouteBeforeDismissingModal).mockImplementation(recordMuteStateWhenClosing);
        jest.mocked(dismissOnly).mockImplementation(recordMuteStateWhenClosing);
        jest.mocked(executeDismissModalStrategy).mockImplementation(recordMuteStateWhenClosing);
        jest.mocked(dismissWideToNewSearchType).mockImplementation(recordMuteStateWhenClosing);
        jest.mocked(dismissSuperWideRHP).mockImplementation(recordMuteStateWhenClosing);
        jest.mocked(dismissRHPToReport).mockImplementation(recordMuteStateWhenClosing);

        // The default submit writes inside animation frames, so they run right away to check the prompt at the moment of the write
        requestAnimationFrameSpy = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
            callback(0);
            return 0;
        });
    });

    afterEach(() => {
        requestAnimationFrameSpy.mockRestore();
        releaseFlowDiscardPromptSuppression();
    });

    it('mutes the prompt before showing the Search page placed under the flow', async () => {
        // Given Search was placed under the flow before the submit, so showing it closes the flow
        const handler = SUBMIT_HANDLER.SEARCH_PRE_INSERT;

        // When the expense is submitted
        await submitWithHandler(handler);

        // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a submitted expense
        expect(revealPreMountDestination).toHaveBeenCalledTimes(1);
        expect(muteStatesWhenClosing).toEqual([true]);
    });

    it('mutes the prompt before showing the report placed under the flow', async () => {
        // Given the destination report was placed under the flow before the submit, so showing it closes the flow
        const handler = SUBMIT_HANDLER.REPORT_PRE_INSERT;

        // When the expense is submitted
        await submitWithHandler(handler);

        // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a submitted expense
        expect(revealPreMountDestination).toHaveBeenCalledTimes(1);
        expect(muteStatesWhenClosing).toEqual([true]);
    });

    it('mutes the prompt before closing the flow over Search', async () => {
        // Given Search is on screen under the flow, so the flow only closes
        jest.mocked(isSearchTopmostFullScreenRoute).mockReturnValue(true);

        // When the expense is submitted
        await submitWithHandler(SUBMIT_HANDLER.DISMISS_MODAL);

        // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a submitted expense
        expect(dismissOnly).toHaveBeenCalledTimes(1);
        expect(muteStatesWhenClosing).toEqual([true]);
    });

    it('mutes the prompt before closing the flow over the destination report', async () => {
        // Given the destination report is loaded and Search isn't on screen, so the flow closes to the report
        const handler = SUBMIT_HANDLER.DISMISS_MODAL;

        // When the expense is submitted
        await submitWithHandler(handler);

        // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a submitted expense
        expect(executeDismissModalStrategy).toHaveBeenCalledTimes(1);
        expect(muteStatesWhenClosing).toEqual([true]);
    });

    it('mutes the prompt before closing the flow to open Search on a wide layout', async () => {
        // Given a wide layout where Search isn't on screen, so the flow closes while Search opens
        const handler = SUBMIT_HANDLER.SEARCH_DISMISS;

        // When the expense is submitted
        await submitWithHandler(handler);

        // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a submitted expense
        expect(dismissWideToNewSearchType).toHaveBeenCalledTimes(1);
        expect(muteStatesWhenClosing).toEqual([true]);
    });

    it('mutes the prompt before closing the flow on the way to Search on a narrow layout', async () => {
        // Given a narrow layout, where the flow closes first and Search opens after it
        jest.mocked(getIsNarrowLayout).mockReturnValue(true);

        // When the expense is submitted
        await submitWithHandler(SUBMIT_HANDLER.SEARCH_DISMISS);

        // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a submitted expense
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        expect(muteStatesWhenClosing).toEqual([true]);
    });

    it('mutes the prompt before showing the destination report and closing the flow', async () => {
        // Given a destination report to show once the flow closes
        const handler = SUBMIT_HANDLER.DISMISS_TO_REPORT;

        // When the expense is submitted
        await submitWithHandler(handler);

        // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a submitted expense
        expect(Navigation.revealRouteBeforeDismissingModal).toHaveBeenCalledTimes(1);
        expect(muteStatesWhenClosing).toEqual([true]);
    });

    it('leaves the prompt on for the write when there is no destination report to show', async () => {
        // Given no destination report, so the submit falls back to writing first and letting the write close the flow
        const props = {destinationReportID: undefined};

        // When the expense is submitted
        await submitWithHandler(SUBMIT_HANDLER.DISMISS_TO_REPORT, props);

        // Then the prompt is still on when the write runs, so a write that stops early doesn't leave the open flow without its prompt
        expect(muteStatesWhenWriting).toEqual([false]);
        expect(muteStatesWhenClosing).toEqual([]);
    });

    it('mutes the prompt before going back from the super wide report to the report under it', async () => {
        // Given the flow was opened from a report shown in the super wide panel
        jest.mocked(isReportOpenInSuperWideRHP).mockReturnValue(true);

        // When the expense is submitted
        await submitWithHandler(SUBMIT_HANDLER.REPORT_IN_RHP_DISMISS);

        // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a submitted expense
        expect(dismissSuperWideRHP).toHaveBeenCalledTimes(1);
        expect(muteStatesWhenClosing).toEqual([true]);
    });

    it('mutes the prompt before going back to the report open in the side panel', async () => {
        // Given the flow was opened from a report shown in the side panel
        const handler = SUBMIT_HANDLER.REPORT_IN_RHP_DISMISS;

        // When the expense is submitted
        await submitWithHandler(handler);

        // Then the prompt is already muted when the flow closes, so the first screen of the flow doesn't ask to discard a submitted expense
        expect(dismissRHPToReport).toHaveBeenCalledTimes(1);
        expect(muteStatesWhenClosing).toEqual([true]);
    });

    it('leaves the prompt on for the write when the report in the side panel has no destination', async () => {
        // Given no destination report, so the submit falls back to writing first and letting the write close the flow
        const props = {destinationReportID: undefined};

        // When the expense is submitted
        await submitWithHandler(SUBMIT_HANDLER.REPORT_IN_RHP_DISMISS, props);

        // Then the prompt is still on when the write runs, so a write that stops early doesn't leave the open flow without its prompt
        expect(muteStatesWhenWriting).toEqual([false]);
        expect(muteStatesWhenClosing).toEqual([]);
    });

    it('leaves the prompt on for the write of the default submit', async () => {
        // Given no shortcut applies, so the write creates the expense and closes the flow itself
        const handler = SUBMIT_HANDLER.DEFAULT;

        // When the expense is submitted
        await submitWithHandler(handler);

        // Then the prompt is still on when the write runs, so a write that stops early doesn't leave the open flow without its prompt
        expect(muteStatesWhenWriting).toEqual([false]);
        expect(muteStatesWhenClosing).toEqual([]);
        expect(isFlowDiscardPromptSuppressed()).toBe(false);
    });
});
