import {shouldApplyPendingOpacity, shouldReportApplyPendingOpacity} from '@libs/OfflineFeedbackUtils';

import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';

describe('pending feedback opacity', () => {
    it.each([
        {isOffline: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: false, expected: true},
        {isOffline: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: true, expected: false},
        {isOffline: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, hasErrors: false, expected: true},
        {isOffline: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, hasErrors: true, expected: false},
        {isOffline: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, hasErrors: false, expected: true},
        {isOffline: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, hasErrors: true, expected: true},
        {isOffline: false, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, hasErrors: true, expected: true},
        {isOffline: false, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, hasErrors: false, expected: false},
        {isOffline: false, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: true, expected: false},
        {isOffline: false, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: false, expected: false},
        {isOffline: true, pendingAction: undefined, hasErrors: false, expected: false},
        {isOffline: true, pendingAction: null, hasErrors: true, expected: false},
    ])('uses opacity=$expected for $pendingAction offline=$isOffline errors=$hasErrors', ({isOffline, pendingAction, hasErrors, expected}) => {
        // Given pending work that may have failed, and the current network state
        // When feedback decides whether it owns opacity
        const result = shouldApplyPendingOpacity(isOffline, pendingAction, hasErrors);

        // Then failed updates and deletions yield to errors, while failed additions remain dimmed
        expect(result).toBe(expected);
    });

    it.each<{errors: Report['errors']}>([{errors: undefined}, {errors: {}}, {errors: {error: null}}])('ignores empty report errors $errors', ({errors}) => {
        // Given a report rename without a visible error
        const report: Report = {reportID: '1', pendingFields: {reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}, errors};

        // When its descendants decide whether report feedback owns opacity
        const result = shouldReportApplyPendingOpacity(report, true);

        // Then an empty error value does not prevent the report from dimming
        expect(result).toBe(true);
    });

    it.each<{creationErrors: Errors | null | undefined; expected: boolean}>([
        {creationErrors: undefined, expected: false},
        {creationErrors: null, expected: false},
        {creationErrors: {}, expected: true},
        {creationErrors: {creation: 'Creation failed'}, expected: false},
    ])('matches report error precedence for $creationErrors', ({creationErrors, expected}) => {
        // Given a failed submit and an optional creation error field
        const report: Report = {
            reportID: '1',
            pendingFields: {reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            errors: {submit: 'Submit failed'},
            errorFields: {createReport: creationErrors},
        };

        // When the ancestor selects creation errors before generic report errors
        const result = shouldReportApplyPendingOpacity(report, true);

        // Then descendants use the same nullish fallback, including an explicitly empty error field
        expect(result).toBe(expected);
    });

    it('preserves creation feedback with errors even when a rename is also pending', () => {
        // Given a failed creation that also has a pending rename
        const report: Report = {
            reportID: '1',
            pendingFields: {createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            errors: {creation: 'Creation failed'},
        };

        // When creation takes precedence over rename, even online
        const result = shouldReportApplyPendingOpacity(report, false);

        // Then the failed addition still owns opacity
        expect(result).toBe(true);
    });
});
