import type * as HomeTodoReviewSessionStorage from '@libs/HomeTodoReviewSessionStorage/index.ts';

import {clearHomeTodoReview, restoreHomeTodoReview, startHomeTodoReview} from '@userActions/HomeTodoReview';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// The React Native preset resolves index.native.ts first, so the web implementation is loaded by its path
jest.mock('@libs/HomeTodoReviewSessionStorage', () => jest.requireActual<typeof HomeTodoReviewSessionStorage>('@libs/HomeTodoReviewSessionStorage/index.ts'));

const HOME_TODO_REVIEW = {searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE, reportIDs: ['1', '2']};

describe('HomeTodoReview actions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, ramOnlyKeys: [ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW]});
    });

    beforeEach(async () => {
        window.sessionStorage.clear();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('brings the review back after a page refresh', async () => {
        // Given a review started in this tab
        startHomeTodoReview(HOME_TODO_REVIEW.searchKey, HOME_TODO_REVIEW.reportIDs);
        await waitForBatchedUpdates();

        // When a refresh drops the RAM-only key and the app restores it on startup
        await Onyx.clear();
        await waitForBatchedUpdates();
        restoreHomeTodoReview();
        await waitForBatchedUpdates();

        // Then the report screen can keep paging through the same reports
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW)).toEqual(HOME_TODO_REVIEW);
    });

    it('does not bring back a review that ended before the refresh', async () => {
        // Given a review that ended when the user went back to Home
        startHomeTodoReview(HOME_TODO_REVIEW.searchKey, HOME_TODO_REVIEW.reportIDs);
        clearHomeTodoReview();
        await waitForBatchedUpdates();

        // When the app restores the review on startup
        restoreHomeTodoReview();
        await waitForBatchedUpdates();

        // Then no review is restored, so a report opened later doesn't page through a stale list
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW)).toBeUndefined();
    });

    it('starts without a review when the saved copy cannot be read', async () => {
        // Given a saved copy that is not valid JSON
        window.sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.HOME_TODO_REVIEW, '{');

        // When the app restores the review on startup
        restoreHomeTodoReview();
        await waitForBatchedUpdates();

        // Then the app starts without a review instead of crashing
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW)).toBeUndefined();
    });
});
