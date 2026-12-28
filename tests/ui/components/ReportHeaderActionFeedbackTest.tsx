import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ReportHeaderPrimaryActionSlot from '@components/MoneyReportHeaderActions/ReportHeaderPrimaryActionSlot';
import {PaymentAnimationsProvider, usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';
import MockText from '@components/Text';

import {clearPendingExpenseAction} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import mockOnyxKeys from '@src/ONYXKEYS';
import type {ReportActions, ReportMetadata} from '@src/types/onyx';
import type ReportActionAttempt from '@src/types/ReportActionAttempt';

import React, {useLayoutEffect} from 'react';
import {View as MockView} from 'react-native';

import createMock from '../../utils/createMock';

let mockMetadata: ReportMetadata;
let mockActions: ReportActions;
let mockIsHome = false;
let animations: ReturnType<typeof usePaymentAnimationsContext>;
const attempt: ReportActionAttempt = {reportActionID: 'attempt', requiresServerValidation: true};

jest.mock('@libs/HapticFeedback', () => ({longPress: jest.fn()}));
jest.mock('@hooks/useHomeTodoReview', () => () => ({isInHomeTodoReview: mockIsHome}));
jest.mock('@libs/HomeTodoReviewUtils', () => ({isHomeTodoResultAnimation: () => true}));
jest.mock('@components/Text', () => ({__esModule: true, default: jest.requireActual<{Text: typeof MockText}>('react-native').Text}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useStyleUtils', () => () => ({getMinimumWidth: (minWidth: number) => ({minWidth})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({ThumbsUp: () => null, Checkmark: () => null, Send: () => null})}));
jest.mock(
    '@hooks/useOnyxState',
    () => (selector: (state: Record<string, unknown>) => unknown) =>
        selector({[`${mockOnyxKeys.COLLECTION.REPORT_ACTIONS}1`]: mockActions, [`${mockOnyxKeys.COLLECTION.REPORT_METADATA}1`]: mockMetadata}),
);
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

type HeaderProps = {nextAction?: string; showSlot?: boolean; slotKey?: string};
type TestHeaderProps = HeaderProps & {reportID?: string};

function Header({nextAction, showSlot = true, slotKey}: HeaderProps) {
    const context = usePaymentAnimationsContext();
    useLayoutEffect(() => {
        animations = context;
    });
    return showSlot ? (
        <ReportHeaderPrimaryActionSlot
            key={slotKey}
            feedback={context.feedback}
            minWidth={100}
        >
            {nextAction ? <MockText>{nextAction}</MockText> : null}
        </ReportHeaderPrimaryActionSlot>
    ) : null;
}

function TestHeader({reportID = '1', ...props}: TestHeaderProps) {
    return (
        <PaymentAnimationsProvider
            key={reportID}
            reportID={reportID}
            hasPrimaryAction={!!props.nextAction}
        >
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
        // When its display and exit time elapse, including the collapse for an empty slot
        act(() => jest.advanceTimersByTime(CONST.ANIMATION_PAID_BUTTON_HIDE_DELAY * 2));
        act(() => jest.runOnlyPendingTimers());
        if (!nextAction) {
            expect(screen.getByText('iou.approved')).toBeTruthy();
            act(() => jest.runOnlyPendingTimers());
        }
        // Then feedback ends without needing a Pay button to mount
        expect(animations.feedback).toBeUndefined();
        expect(screen.queryByText('iou.approved')).toBeNull();
        if (nextAction) {
            expect(screen.getByText(nextAction)).toBeTruthy();
        }
    });

    it('dismisses feedback on the CSS exit event without waiting for the fallback', () => {
        // Given an approval result with a replacement action
        render(<TestHeader nextAction="Pay" />);
        act(() => animations.startApprovedAnimation());
        act(() => jest.advanceTimersByTime(CONST.ANIMATION_PAID_BUTTON_HIDE_DELAY * 2));

        // When Reanimated signals that the exit has finished
        fireEvent(screen.getByText('iou.approved'), 'onCSSAnimationEnd', {animationName: 'hide'});

        // Then the replacement appears before the fallback timer fires
        expect(screen.getByText('Pay')).toBeTruthy();
    });

    it('shows the latest action without restarting payment feedback when the slot gains a replacement', () => {
        // Given a payment result that would collapse the slot if it remained empty
        const view = render(<TestHeader />);
        act(() => animations.startPaidAnimation());
        expect(screen.getByText('iou.paymentComplete')).toBeTruthy();
        const visibleDuration = CONST.ANIMATION_PAID_BUTTON_HIDE_DELAY * 2;
        act(() => jest.advanceTimersByTime(visibleDuration - 1));
        // When eligibility changes just before the result exits
        view.rerender(<TestHeader nextAction="View" />);
        act(() => jest.advanceTimersByTime(1));
        act(() => jest.runOnlyPendingTimers());
        // Then the replacement appears at the original deadline, without collapsing the slot
        expect(screen.getByText('View')).toBeTruthy();
        expect(animations.feedback).toBeUndefined();
    });

    it.each([false, true])('preserves submission loading and result wording (marked as done: %s)', (shouldShowMarkAsDoneCopy) => {
        // Given a standard submission, including the PDF button replacement
        render(<TestHeader nextAction="Submit via PDF" />);
        act(() => animations.startSubmittedAnimation({...attempt, requiresServerValidation: false, shouldShowMarkAsDoneCopy}));
        expect(screen.getByText('loading')).toBeTruthy();
        // When the optimistic loading phase finishes
        act(() => jest.advanceTimersByTime(CONST.ANIMATION_SUBMIT_LOADING_STATE_DURATION));
        // Then the wording is preserved and dismissal restores the genuine action
        expect(screen.getByText(shouldShowMarkAsDoneCopy ? 'common.markedAsDoneStatus' : 'common.submitted')).toBeTruthy();
        act(() => jest.runOnlyPendingTimers());
        act(() => jest.runOnlyPendingTimers());
        expect(screen.getByText('Submit via PDF')).toBeTruthy();
    });

    it('keeps the original loading and dismissal timing when the slot remounts', () => {
        // Given a standard submission partway through the loading phase
        const view = render(<TestHeader nextAction="Approve" />);
        act(() => animations.startSubmittedAnimation());
        act(() => jest.advanceTimersByTime(CONST.ANIMATION_SUBMIT_LOADING_STATE_DURATION - 1));

        // When the header remounts its slot in a different layout
        view.rerender(
            <TestHeader
                nextAction="Approve"
                slotKey="other-layout"
            />,
        );

        // Then the result still appears at the original deadline and can expire while the slot is hidden
        act(() => jest.advanceTimersByTime(1));
        expect(screen.getByText('common.submitted')).toBeTruthy();
        view.rerender(
            <TestHeader
                nextAction="Approve"
                showSlot={false}
            />,
        );
        act(() => jest.runOnlyPendingTimers());
        act(() => jest.runOnlyPendingTimers());
        view.rerender(<TestHeader nextAction="Approve" />);
        expect(screen.getByText('Approve')).toBeTruthy();
    });

    it.each(['approved', 'submitted'] as const)('waits for an explicit successful %s outcome, not initially empty metadata', (type) => {
        // Given server validation starts before optimistic metadata is observed
        const view = render(<TestHeader nextAction="View" />);
        act(() => (type === 'approved' ? animations.startApprovedAnimation(attempt) : animations.startSubmittedAnimation(attempt)));
        act(() => jest.advanceTimersByTime(CONST.HOME_TODO_REVIEW_ANIMATION.RESULT_FALLBACK_DURATION));
        expect(screen.getByText('loading')).toBeTruthy();
        // When a fast response completes without a rendered pending state
        mockMetadata = {actionFeedback: {attempt: {isSettled: true, isSuccessful: true}}};
        view.rerender(<TestHeader nextAction="View" />);
        // Then only explicit success authorizes the result
        expect(screen.getByText(type === 'approved' ? 'iou.approved' : 'common.submitted')).toBeTruthy();
        act(() => jest.runOnlyPendingTimers());
        act(() => jest.runOnlyPendingTimers());
        expect(animations.feedback).toBeUndefined();
    });

    it.each(['approved', 'submitted'] as const)('clears API failure for %s without showing success', (type) => {
        // Given validation is pending
        const view = render(<TestHeader />);
        act(() => (type === 'approved' ? animations.startApprovedAnimation(attempt) : animations.startSubmittedAnimation(attempt)));
        // When the request settles unsuccessfully, including failures which skip failureData
        mockMetadata = {actionFeedback: {attempt: {isSettled: true, isSuccessful: false}}};
        view.rerender(<TestHeader />);
        // Then no stale success or loading button survives
        expect(animations.feedback).toBeUndefined();
        expect(screen.queryByText('iou.approved')).toBeNull();
        expect(screen.queryByText('common.submitted')).toBeNull();
    });

    it.each(['approved', 'submitted'] as const)('dismisses %s feedback for the matching workflow rejection even when the request succeeded', (type) => {
        // Given feedback awaiting validation for an active attempt
        const view = render(<TestHeader />);
        act(() => (type === 'approved' ? animations.startApprovedAnimation(attempt) : animations.startSubmittedAnimation(attempt)));
        // When the request succeeds but the activity contains a rejection for this attempt
        const actionName = type === 'approved' ? CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED : CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED;
        mockActions = {
            matching: createMock<ReportActions[string]>({
                reportActionID: 'matching',
                actionName,
                created: '2026-12-07 10:00:00.000',
                originalMessage: {message: 'Current rejection', attemptReportActionID: attempt.reportActionID},
            }),
            newer: createMock<ReportActions[string]>({
                reportActionID: 'newer',
                actionName,
                created: '2026-12-07 10:01:00.000',
                originalMessage: {message: 'Unrelated rejection'},
            }),
        };
        mockMetadata = {actionFeedback: {attempt: {isSettled: true, isSuccessful: true}}};
        view.rerender(<TestHeader />);
        // Then the matching rejection takes precedence over API success and the newer unrelated entry
        expect(animations.feedback).toBeUndefined();
        expect(screen.queryByText(type === 'approved' ? 'iou.approved' : 'common.submitted')).toBeNull();
    });

    it('cleans submission failure metadata when that attempt fails without flashing Submitted', () => {
        // Given a server-validated submission with a report-wide failure marker from an earlier attempt
        const view = render(<TestHeader />);
        act(() => animations.startSubmittedAnimation(attempt));
        mockMetadata = {pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.SUBMIT_FAILED};
        view.rerender(<TestHeader />);
        expect(screen.getByText('loading')).toBeTruthy();
        expect(clearPendingExpenseAction).not.toHaveBeenCalled();

        // When this submission also fails while the action slot is hidden
        mockMetadata = {...mockMetadata, actionFeedback: {attempt: {isSettled: true, isSuccessful: false}}};
        view.rerender(<TestHeader showSlot={false} />);
        // Then the marker is cleared and only this attempt's failure dismisses feedback
        expect(clearPendingExpenseAction).toHaveBeenCalledWith('1');
        view.rerender(<TestHeader nextAction="Submit" />);
        expect(screen.getByText('Submit')).toBeTruthy();
        expect(screen.queryByText('common.submitted')).toBeNull();
        expect(animations.feedback).toBeUndefined();
    });

    it('still clears the report-wide failure marker for a submission without an attempt ID', () => {
        // Given a submission without per-attempt feedback
        const view = render(<TestHeader />);
        act(() => animations.startSubmittedAnimation());

        // When the report-wide marker appears
        mockMetadata = {pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.SUBMIT_FAILED};
        view.rerender(<TestHeader />);

        // Then the marker still dismisses feedback because there is no attempt to match
        expect(clearPendingExpenseAction).toHaveBeenCalledWith('1');
        expect(animations.feedback).toBeUndefined();
    });

    it.each(['approved', 'submitted'] as const)('ignores %s failures from other attempts and entries without an attempt ID', (type) => {
        // Given a pending retry
        const view = render(<TestHeader />);
        act(() => (type === 'approved' ? animations.startApprovedAnimation(attempt) : animations.startSubmittedAnimation(attempt)));
        // When a rejection from a previous attempt and an automatic rejection arrive
        const actionName = type === 'approved' ? CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED : CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED;
        mockActions = {
            old: createMock<ReportActions[string]>({reportActionID: 'old', actionName, originalMessage: {message: 'Earlier rejection', attemptReportActionID: 'previous'}}),
            automatic: createMock<ReportActions[string]>({reportActionID: 'automatic', actionName, originalMessage: {message: 'Automatic rejection'}}),
        };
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
            cancelPrevious = animations.startSubmittedAnimation(attempt);
        });
        act(() => animations.startSubmittedAnimation({...attempt, reportActionID: 'retry'}));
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

    it('discards feedback without a report ID when switching reports', () => {
        // Given feedback that cannot identify its report on its own.
        const view = render(<TestHeader />);
        act(() => animations.startApprovedAnimation());
        expect(screen.getByText('iou.approved')).toBeTruthy();

        // When the header switches reports and then returns to the original report.
        view.rerender(<TestHeader reportID="2" />);
        expect(animations.feedback).toBeUndefined();
        view.rerender(<TestHeader />);

        // Then the original feedback does not replay.
        expect(screen.queryByText('iou.approved')).toBeNull();
    });

    it('keeps Home review results visible until the existing fallback', () => {
        // Given a Home review which hasn't moved on yet
        mockIsHome = true;
        render(<TestHeader />);
        act(() => animations.startSubmittedAnimation({...attempt, requiresServerValidation: false, shouldShowMarkAsDoneCopy: true}));
        expect(screen.getByText('common.markedAsDoneStatus')).toBeTruthy();
        // When normal report feedback would already have ended
        act(() => jest.advanceTimersByTime(CONST.HOME_TODO_REVIEW_ANIMATION.RESULT_FALLBACK_DURATION - 1));
        expect(animations.feedback).toBeDefined();
        // Then Home retains its own fallback duration
        act(() => jest.advanceTimersByTime(1));
        expect(animations.feedback).toBeUndefined();
    });
});
