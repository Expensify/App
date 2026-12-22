import shouldApplyPendingOpacity from '@libs/shouldApplyPendingOpacity';

import CONST from '@src/CONST';

describe('pending feedback opacity', () => {
    it.each([
        {isOffline: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: false, expected: true},
        {isOffline: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: true, expected: false},
        {isOffline: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, hasErrors: true, expected: false},
        {isOffline: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, hasErrors: false, expected: true},
        {isOffline: false, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, hasErrors: true, expected: true},
        {isOffline: false, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, hasErrors: false, expected: false},
        {isOffline: false, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, hasErrors: false, expected: false},
        {isOffline: true, pendingAction: undefined, hasErrors: false, expected: false},
    ])('uses opacity=$expected for $pendingAction offline=$isOffline errors=$hasErrors', ({isOffline, pendingAction, hasErrors, expected}) => {
        // Given pending work that may have failed, and the current network state
        // When feedback decides whether it owns opacity
        const result = shouldApplyPendingOpacity(isOffline, pendingAction, hasErrors);

        // Then failed updates and deletions yield to errors, while failed additions remain dimmed
        expect(result).toBe(expected);
    });
});
