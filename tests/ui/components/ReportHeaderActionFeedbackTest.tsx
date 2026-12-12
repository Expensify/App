import {act, render, screen} from '@testing-library/react-native';

import ReportHeaderActionFeedback from '@components/MoneyReportHeaderActions/ReportHeaderActionFeedback';
import {PaymentAnimationsProvider, usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';
import MockText from '@components/Text';

import type usePaymentAnimations from '@hooks/usePaymentAnimations';

import {clearPendingExpenseAction} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import type {ReportActions, ReportMetadata} from '@src/types/onyx';
import type ReportActionAttempt from '@src/types/ReportActionAttempt';

import React, {useLayoutEffect} from 'react';
import {View as MockView} from 'react-native';

import createMock from '../../utils/createMock';

let mockMetadata: ReportMetadata;
let mockActions: ReportActions;
let mockIsHome = false;
let animations: ReturnType<typeof usePaymentAnimations>;
const attempt: ReportActionAttempt = {reportID: '1', reportActionID: 'attempt', startedAt: '2026-12-07 10:00:00.000', requiresServerValidation: true, previousFailureActionIDs: []};

jest.mock('@libs/HapticFeedback', () => ({longPress: jest.fn()}));
jest.mock('@hooks/useHomeTodoReview', () => () => ({isInHomeTodoReview: mockIsHome}));
jest.mock('@libs/HomeTodoReviewUtils', () => ({isHomeTodoResultAnimation: () => true}));
jest.mock('@components/Text', () => ({__esModule: true, default: jest.requireActual<{Text: typeof MockText}>('react-native').Text}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useStyleUtils', () => () => ({getMinimumWidth: (minWidth: number) => ({minWidth})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({ThumbsUp: () => null, Checkmark: () => null, Send: () => null})}));
jest.mock('@hooks/useOnyx', () => (key: string, options: {selector: (value: unknown) => unknown}) => [options.selector(key.startsWith('reportActions_') ? mockActions : mockMetadata)]);
jest.mock('@userActions/IOU/ReportWorkflow', () => ({clearPendingExpenseAction: jest.fn()}));
jest.mock('react-native-reanimated', () => ({
    __esModule: true,
    default: {View: jest.requireActual<{View: typeof MockView}>('react-native').View},
    css: {keyframes: () => ({name: 'hide'})},
    useReducedMotion: () => false,
}));
jest.mock('@components/Button', () => ({
    __esModule: true,
    default: Object.assign(({children, isLoading}: {children: React.ReactNode; isLoading?: boolean}) => <MockView>{isLoading ? <MockText>loading</MockText> : children}</MockView>, {
        Text: ({children}: {children: React.ReactNode}) => <MockText>{children}</MockText>,
        Icon: () => null,
    }),
}));

function Header({reportID = '1', nextAction = ''}: {reportID?: string; nextAction?: string}) {
    const context = usePaymentAnimationsContext();
    useLayoutEffect(() => {
        animations = context;
    });
    return context.feedback ? (
        <ReportHeaderActionFeedback
            key={context.feedback.id}
            reportID={reportID}
            feedback={context.feedback}
            minWidth={100}
            hasNextPrimaryAction={!!nextAction}
        />
    ) : (
        <MockText>{nextAction}</MockText>
    );
}

function TestHeader(props: {reportID?: string; nextAction?: string}) {
    return (
        <PaymentAnimationsProvider>
            <Header {...props} />
        </PaymentAnimationsProvider>
    );
}

describe('header-owned report feedback', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.clearAllMocks();
        mockMetadata = {};
        mockActions = {};
        mockIsHome = false;
    });
    afterEach(() => jest.useRealTimers());

    it.each(['Pay', ''])('dismisses Approved independently of the next action (%s)', (nextAction) => {
        // Given an approval with either Pay available or no next action (a bill)
        render(<TestHeader nextAction={nextAction} />);
        act(() => animations.startApprovedAnimation());
        expect(screen.getByText('iou.approved')).toBeTruthy();
        // When its display and exit time elapse
        act(() => jest.runAllTimers());
        // Then feedback ends without needing a Pay button to mount
        expect(animations.feedback).toBeUndefined();
        expect(screen.queryByText('iou.approved')).toBeNull();
        if (nextAction) {
            expect(screen.getByText(nextAction)).toBeTruthy();
        }
    });

    it('shows Payment complete and then the latest action', () => {
        // Given a payment's optimistic feedback
        const view = render(<TestHeader nextAction="Pay" />);
        act(() => animations.startAnimation('1'));
        expect(screen.getByText('iou.paymentComplete')).toBeTruthy();
        // When eligibility changes while feedback is visible
        view.rerender(<TestHeader nextAction="View" />);
        act(() => jest.runAllTimers());
        // Then the latest action replaces the result
        expect(screen.getByText('View')).toBeTruthy();
        expect(animations.feedback).toBeUndefined();
    });

    it.each([false, true])('preserves submission loading and result wording (marked as done: %s)', (shouldShowMarkAsDoneCopy) => {
        // Given a standard submission, including the PDF button replacement
        render(<TestHeader nextAction="Submit via PDF" />);
        act(() => animations.startSubmittingAnimation({...attempt, requiresServerValidation: false, shouldShowMarkAsDoneCopy}));
        expect(screen.getByText('loading')).toBeTruthy();
        // When the optimistic loading phase finishes
        act(() => jest.advanceTimersByTime(CONST.ANIMATION_SUBMIT_LOADING_STATE_DURATION));
        // Then the wording is preserved and dismissal restores the genuine action
        expect(screen.getByText(shouldShowMarkAsDoneCopy ? 'common.markedAsDoneStatus' : 'common.submitted')).toBeTruthy();
        act(() => jest.runAllTimers());
        expect(screen.getByText('Submit via PDF')).toBeTruthy();
    });

    it.each(['approved', 'submitted'] as const)('waits for an explicit successful %s outcome, not initially empty metadata', (type) => {
        // Given server validation starts before optimistic metadata is observed
        const view = render(<TestHeader />);
        act(() => (type === 'approved' ? animations.startApprovedAnimation(attempt) : animations.startSubmittingAnimation(attempt)));
        act(() => jest.advanceTimersByTime(CONST.HOME_TODO_REVIEW_ANIMATION.RESULT_FALLBACK_DURATION));
        expect(screen.getByText('loading')).toBeTruthy();
        // When a fast response completes without a rendered pending state
        mockMetadata = {actionFeedback: {attempt: {isSettled: true, isSuccessful: true}}};
        view.rerender(<TestHeader />);
        // Then only explicit success authorizes the result
        expect(screen.getByText(type === 'approved' ? 'iou.approved' : 'common.submitted')).toBeTruthy();
        act(() => jest.runAllTimers());
        expect(animations.feedback).toBeUndefined();
    });

    it.each(['approved', 'submitted'] as const)('clears API failure for %s without showing success', (type) => {
        // Given validation is pending
        const view = render(<TestHeader />);
        act(() => (type === 'approved' ? animations.startApprovedAnimation(attempt) : animations.startSubmittingAnimation(attempt)));
        // When the request settles unsuccessfully, including failures which skip failureData
        mockMetadata = {actionFeedback: {attempt: {isSettled: true, isSuccessful: false}}};
        view.rerender(<TestHeader />);
        // Then no stale success or loading button survives
        expect(animations.feedback).toBeUndefined();
        expect(screen.queryByText('iou.approved')).toBeNull();
        expect(screen.queryByText('common.submitted')).toBeNull();
    });

    it.each(['approved', 'submitted'] as const)('rejects new DEW failures but permits a retry after an old %s failure', (type) => {
        // Given an earlier failure which must not poison a retry
        const actionName = type === 'approved' ? CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED : CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED;
        mockActions = {old: createMock<ReportActions[string]>({reportActionID: 'old', actionName, created: '2026-12-07 09:00:00.000'})};
        const view = render(<TestHeader />);
        const retry = {...attempt, previousFailureActionIDs: ['old']};
        act(() => (type === 'approved' ? animations.startApprovedAnimation(retry) : animations.startSubmittingAnimation(retry)));
        mockMetadata = {actionFeedback: {attempt: {isSettled: true, isSuccessful: true}}};
        view.rerender(<TestHeader />);
        expect(screen.getByText(type === 'approved' ? 'iou.approved' : 'common.submitted')).toBeTruthy();
        // When this attempt receives a new workflow rejection despite API success
        mockActions.new = createMock<ReportActions[string]>({reportActionID: 'new', actionName, created: '2026-12-07 10:01:00.000'});
        view.rerender(<TestHeader />);
        // Then the result is removed instead of treating API success alone as approval
        expect(animations.feedback).toBeUndefined();
    });

    it.each(['approved', 'submitted'] as const)('rejects a new %s failure stamped slightly before an overestimated start time', (type) => {
        // Given the measured clock skew overshot, so startedAt is a few seconds ahead of the server clock
        const view = render(<TestHeader />);
        act(() => (type === 'approved' ? animations.startApprovedAnimation(attempt) : animations.startSubmittingAnimation(attempt)));
        // When the server rejects this attempt with a timestamp just before startedAt and the API call still succeeds
        const actionName = type === 'approved' ? CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED : CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED;
        mockActions.new = createMock<ReportActions[string]>({reportActionID: 'new', actionName, created: '2026-12-07 09:59:58.000'});
        mockMetadata = {actionFeedback: {attempt: {isSettled: true, isSuccessful: true}}};
        view.rerender(<TestHeader />);
        // Then the rejection still dismisses the feedback instead of showing success
        expect(animations.feedback).toBeUndefined();
        expect(screen.queryByText(type === 'approved' ? 'iou.approved' : 'common.submitted')).toBeNull();
    });

    it('cleans submission failure metadata without flashing Submitted', () => {
        // Given a server-validated submission
        const view = render(<TestHeader />);
        act(() => animations.startSubmittingAnimation(attempt));
        // When the backend rejects submission
        mockMetadata = {pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.SUBMIT_FAILED};
        view.rerender(<TestHeader />);
        // Then the marker is cleared and feedback is dismissed
        expect(clearPendingExpenseAction).toHaveBeenCalledWith('1');
        expect(screen.queryByText('common.submitted')).toBeNull();
        expect(animations.feedback).toBeUndefined();
    });

    it.each(['approved', 'submitted'] as const)('ignores older %s failures which history loads after the attempt starts', (type) => {
        // Given a pending attempt whose initial action history is incomplete
        const view = render(<TestHeader />);
        act(() => (type === 'approved' ? animations.startApprovedAnimation(attempt) : animations.startSubmittingAnimation(attempt)));
        // When a historical failure arrives from a concurrent history load
        const actionName = type === 'approved' ? CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED : CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED;
        mockActions.old = createMock<ReportActions[string]>({reportActionID: 'old', actionName, created: '2026-12-07 09:00:00.000'});
        view.rerender(<TestHeader />);
        // Then history cannot cancel current feedback, and an explicit response can still succeed
        expect(screen.getByText('loading')).toBeTruthy();
        mockMetadata = {actionFeedback: {attempt: {isSettled: true, isSuccessful: true}}};
        view.rerender(<TestHeader />);
        expect(screen.getByText(type === 'approved' ? 'iou.approved' : 'common.submitted')).toBeTruthy();
    });

    it('ignores cancellation and late outcomes belonging to an earlier attempt', () => {
        // Given a PDF submission replaced by a newer submission
        const view = render(<TestHeader />);
        let cancelPrevious = () => {};
        act(() => {
            cancelPrevious = animations.startSubmittingAnimation(attempt);
        });
        act(() => animations.startSubmittingAnimation({...attempt, reportActionID: 'retry'}));
        // When the old modal cancels and its response arrives late
        act(cancelPrevious);
        mockMetadata = {actionFeedback: {attempt: {isSettled: true, isSuccessful: true}}};
        view.rerender(<TestHeader />);
        // Then neither callback can finish the newer attempt
        expect(animations.feedback?.attempt?.reportActionID).toBe('retry');
        expect(screen.getByText('loading')).toBeTruthy();
    });

    it('clears feedback on report changes and never revives it after completion', () => {
        // Given feedback awaiting validation on the original report
        const view = render(<TestHeader />);
        act(() => animations.startApprovedAnimation(attempt));
        // When the mounted header switches reports and the old request then succeeds
        view.rerender(<TestHeader reportID="2" />);
        mockMetadata = {actionFeedback: {attempt: {isSettled: true, isSuccessful: true}}};
        view.rerender(<TestHeader reportID="2" />);
        // Then success cannot bleed onto the new report
        expect(animations.feedback).toBeUndefined();
        expect(screen.queryByText('iou.approved')).toBeNull();
    });

    it('keeps Home review results visible until the existing fallback', () => {
        // Given a Home review which hasn't moved on yet
        mockIsHome = true;
        render(<TestHeader />);
        act(() => animations.startSubmittingAnimation({...attempt, requiresServerValidation: false, shouldShowMarkAsDoneCopy: true}));
        expect(screen.getByText('common.markedAsDoneStatus')).toBeTruthy();
        // When normal report feedback would already have ended
        act(() => jest.advanceTimersByTime(CONST.HOME_TODO_REVIEW_ANIMATION.RESULT_FALLBACK_DURATION - 1));
        expect(animations.feedback).toBeDefined();
        // Then Home retains its own fallback duration
        act(() => jest.advanceTimersByTime(1));
        expect(animations.feedback).toBeUndefined();
    });
});
