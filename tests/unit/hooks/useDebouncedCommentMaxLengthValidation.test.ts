import {act, renderHook, waitFor} from '@testing-library/react-native';

import {getCommentLength} from '@libs/ReportUtils';

import useDebouncedCommentMaxLengthValidation from '@pages/inbox/report/ReportActionCompose/useDebouncedCommentMaxLengthValidation';

import CONST from '@src/CONST';

jest.mock('@libs/ReportUtils', () => {
    return {
        getCommentLength: jest.fn(),
    };
});

const mockGetCommentLength = jest.mocked(getCommentLength);

describe('useDebouncedCommentMaxLengthValidation', () => {
    afterEach(() => {
        jest.clearAllMocks();
        jest.useRealTimers();
    });

    it('should apply task-title validation when not editing and input matches task pattern', () => {
        const {result} = renderHook(() => useDebouncedCommentMaxLengthValidation({reportID: '1', isEditing: false}));

        const title = 'x'.repeat(CONST.TITLE_CHARACTER_LIMIT + 1);

        act(() => {
            result.current.debouncedCommentMaxLengthValidation(`[] ${title}`);
        });

        expect(result.current.isTaskTitle).toBe(true);
        expect(result.current.exceededMaxLength).toBe(CONST.TITLE_CHARACTER_LIMIT);
        expect(result.current.isExceedingMaxLength).toBe(true);
        expect(mockGetCommentLength).not.toHaveBeenCalled();
    });

    it('should apply comment-length validation when editing', async () => {
        // Given an existing message edited beyond the comment limit
        mockGetCommentLength.mockReturnValue(CONST.MAX_COMMENT_LENGTH + 1);

        const {result} = renderHook(() => useDebouncedCommentMaxLengthValidation({reportID: '1', isEditing: true}));

        // When the warning appears before the user tries to save
        act(() => {
            result.current.debouncedCommentMaxLengthValidation('x'.repeat(CONST.MAX_COMMENT_LENGTH + 1));
        });

        await waitFor(() => {
            expect(result.current.isTaskTitle).toBe(false);
            expect(result.current.exceededMaxLength).toBe(CONST.MAX_COMMENT_LENGTH);
            expect(result.current.isExceedingMaxLength).toBe(true);
        });

        // Then submitting without another keystroke must still reject the edit
        expect(result.current.debouncedCommentMaxLengthValidation.flush()).toBe(false);
    });

    it('allows a corrected task title without waiting for the normal typing delay', () => {
        // Given a task title that needs two deletions before Send can be enabled
        jest.useFakeTimers();
        const {result} = renderHook(() => useDebouncedCommentMaxLengthValidation({reportID: '1'}));
        const title = `[] ${'x'.repeat(CONST.TITLE_CHARACTER_LIMIT)}`;
        act(() => {
            result.current.debouncedCommentMaxLengthValidation(`${title}ab`);
        });

        // When the first deletion still leaves the title too long
        act(() => {
            result.current.debouncedCommentMaxLengthValidation(`${title}a`);
        });
        expect(result.current.isExceedingMaxLength).toBe(true);

        // Then the next deletion clears the error within a short pause, without a submit or flush
        act(() => {
            result.current.debouncedCommentMaxLengthValidation(title);
            jest.advanceTimersByTime(CONST.TIMING.COMMENT_LENGTH_CORRECTION_DEBOUNCE_TIME);
        });
        expect(result.current.isExceedingMaxLength).toBe(false);
        expect(result.current.isTaskTitle).toBe(false);
    });

    it('keeps normal typing debounced and checks the latest text before sending', () => {
        // Given a valid draft followed by a burst of edits
        jest.useFakeTimers();
        mockGetCommentLength.mockReturnValueOnce(1).mockReturnValueOnce(CONST.MAX_COMMENT_LENGTH + 1);
        const {result} = renderHook(() => useDebouncedCommentMaxLengthValidation({reportID: '1'}));

        // When the last edit exceeds the limit before the normal delay has elapsed
        act(() => {
            result.current.debouncedCommentMaxLengthValidation('a');
            result.current.debouncedCommentMaxLengthValidation('ab');
            result.current.debouncedCommentMaxLengthValidation('abc');
            jest.advanceTimersByTime(CONST.TIMING.COMMENT_LENGTH_DEBOUNCE_TIME - 1);
        });

        // Then typing only parsed once and the submit check still rejects the latest value
        expect(mockGetCommentLength).toHaveBeenCalledTimes(1);
        act(() => {
            expect(result.current.debouncedCommentMaxLengthValidation.flush()).toBe(false);
        });
        expect(mockGetCommentLength).toHaveBeenLastCalledWith('abc', {reportID: '1'});
        expect(result.current.isExceedingMaxLength).toBe(true);
    });
});
