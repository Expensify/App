import {registerMovedReportID, replaceMovedReportIDsInOnyxData, replaceReportIDsInRequestData} from '@libs/PreexistingReportIDMapping';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

const OPTIMISTIC_REPORT_ID = '7300000000000001';
const PREEXISTING_REPORT_ID = '7300000000000002';
const OTHER_REPORT_ID = '7300000000000003';
const OTHER_OPTIMISTIC_REPORT_ID = '7300000000000004';
const OTHER_PREEXISTING_REPORT_ID = '7300000000000005';

describe('PreexistingReportIDMapping', () => {
    beforeAll(() => {
        registerMovedReportID(OPTIMISTIC_REPORT_ID, PREEXISTING_REPORT_ID);
        registerMovedReportID(OTHER_OPTIMISTIC_REPORT_ID, OTHER_PREEXISTING_REPORT_ID);
    });

    it('replaces every way a request refers to the replaced reports', () => {
        // Given parameters that refer to two replaced reports, in lists and inside JSON too
        const file = new File(['receipt'], 'receipt.png');
        const data = {
            chatReportID: OPTIMISTIC_REPORT_ID,
            reportIDList: `${OTHER_REPORT_ID},${OPTIMISTIC_REPORT_ID},${OTHER_OPTIMISTIC_REPORT_ID}`,
            guidedSetupData: JSON.stringify([{parentReportID: OPTIMISTIC_REPORT_ID}, {parentReportID: OPTIMISTIC_REPORT_ID}]),
            optimisticReportActions: JSON.stringify({[OPTIMISTIC_REPORT_ID]: '1'}),
            receipt: file,
        };

        // When they are sent to the server
        const replaced = replaceReportIDsInRequestData(data);

        // Then all of them use the preexisting reports, because the server never created the optimistic ones
        expect(replaced).toEqual({
            chatReportID: PREEXISTING_REPORT_ID,
            reportIDList: `${OTHER_REPORT_ID},${PREEXISTING_REPORT_ID},${OTHER_PREEXISTING_REPORT_ID}`,
            guidedSetupData: JSON.stringify([{parentReportID: PREEXISTING_REPORT_ID}, {parentReportID: PREEXISTING_REPORT_ID}]),
            optimisticReportActions: JSON.stringify({[PREEXISTING_REPORT_ID]: '1'}),
            receipt: file,
        });
        expect(replaced.receipt).toBe(file);
    });

    it('replaces the reports in Onyx data', () => {
        // Given updates of the replaced report, of the stored self DM ID, and of a message in another chat with a thread
        const optimisticData = [
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${OPTIMISTIC_REPORT_ID}`, value: 'Draft'},
            {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SELF_DM_REPORT_ID, value: OPTIMISTIC_REPORT_ID},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${OTHER_REPORT_ID}`, value: {[`1`]: {childReportID: OPTIMISTIC_REPORT_ID}}},
        ];

        // When they are saved
        const replaced = replaceMovedReportIDsInOnyxData({optimisticData}).optimisticData;

        // Then both keys and values use the preexisting report, so nothing points to the removed one
        expect(replaced).toEqual([
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${PREEXISTING_REPORT_ID}`, value: 'Draft'},
            {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.SELF_DM_REPORT_ID, value: PREEXISTING_REPORT_ID},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${OTHER_REPORT_ID}`, value: {[`1`]: {childReportID: PREEXISTING_REPORT_ID}}},
        ]);
    });

    it('removes the preexisting report when the server confirms a deletion, but not when it rejects a request', () => {
        // Given a write that removes the replaced report, like leaving a group chat from a screen that still has the old ID
        const key = `${ONYXKEYS.COLLECTION.REPORT}${OPTIMISTIC_REPORT_ID}`;
        const removal = {onyxMethod: Onyx.METHOD.MERGE, key, value: null};
        const onyxData = {
            optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {reportID: null, statusNum: CONST.REPORT.STATUS_NUM.CLOSED}}],
            successData: [removal],
            failureData: [removal],
        };

        // When it is saved
        const replaced = replaceMovedReportIDsInOnyxData(onyxData);

        // Then success removes the preexisting report, because the optimistic data already closed it and cleared its ID
        const preexistingKey = `${ONYXKEYS.COLLECTION.REPORT}${PREEXISTING_REPORT_ID}`;
        expect(replaced.optimisticData).toEqual([expect.objectContaining({key: preexistingKey})]);
        expect(replaced.successData).toEqual([{...removal, key: preexistingKey}]);

        // Then failure leaves the preexisting report alone, because only the optimistic one may be rolled back
        expect(replaced.failureData).toEqual([removal]);
    });

    it('removes the messages of a deleted report only after the server confirms the deletion', () => {
        // Given a deletion that was built before the report was replaced, and clears its messages right away
        const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${OPTIMISTIC_REPORT_ID}`;
        const removal = {onyxMethod: Onyx.METHOD.SET, key, value: null};
        const onyxData = {
            optimisticData: [removal],
            successData: [{onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT}${OPTIMISTIC_REPORT_ID}`, value: null}],
        };

        // When it is saved
        const replaced = replaceMovedReportIDsInOnyxData(onyxData);

        // Then the messages of the preexisting report stay until then, because the app couldn't bring them back after a rejection
        expect(replaced.optimisticData).toEqual([removal]);
        expect(replaced.successData).toEqual([
            {...removal, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PREEXISTING_REPORT_ID}`},
            {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT}${PREEXISTING_REPORT_ID}`, value: null},
        ]);
    });

    it.each([Onyx.METHOD.SET, Onyx.METHOD.MERGE])('undoes only what a rejected write changed, when its rollback saves a copy of the replaced report with %s', (onyxMethod) => {
        // Given a deletion built before the report was replaced, which puts back its own copy of the report and messages after a rejection
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${OPTIMISTIC_REPORT_ID}`;
        const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${OPTIMISTIC_REPORT_ID}`;
        const reportCopy = {
            reportID: OPTIMISTIC_REPORT_ID,
            reportName: 'Optimistic',
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
        };
        const errorUpdate = {onyxMethod: Onyx.METHOD.MERGE, key: reportKey, value: {errorFields: {preview: {[`1`]: 'Failed'}}}};
        const onyxData = {
            optimisticData: [
                {onyxMethod: Onyx.METHOD.MERGE, key: actionsKey, value: null},
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: reportKey,
                    value: {reportID: null, stateNum: CONST.REPORT.STATE_NUM.APPROVED, pendingFields: {preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
                },
            ],
            failureData: [
                {onyxMethod: Onyx.METHOD.MERGE, key: actionsKey, value: {[`1`]: {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}}},
                {onyxMethod, key: reportKey, value: reportCopy},
                errorUpdate,
            ],
        };

        // When it is saved after the report was replaced
        const replaced = replaceMovedReportIDsInOnyxData(onyxData);

        // Then the name and messages of the preexisting report stay, because the write never changed them, and the error is still shown
        const preexistingKey = `${ONYXKEYS.COLLECTION.REPORT}${PREEXISTING_REPORT_ID}`;
        expect(replaced.failureData).toEqual([
            {onyxMethod: Onyx.METHOD.MERGE, key: preexistingKey, value: {reportID: PREEXISTING_REPORT_ID, stateNum: CONST.REPORT.STATE_NUM.OPEN, pendingFields: {preview: null}}},
            {...errorUpdate, key: preexistingKey},
        ]);
    });

    it('undoes every change of a rejected write once, when one rollback restores the total and another one the report ID', () => {
        // Given a split that changes the total of the replaced report and deletes it, with a separate rollback for each
        const key = `${ONYXKEYS.COLLECTION.REPORT}${OPTIMISTIC_REPORT_ID}`;
        const onyxData = {
            optimisticData: [
                {onyxMethod: Onyx.METHOD.MERGE, key, value: {total: 0}},
                {onyxMethod: Onyx.METHOD.MERGE, key, value: {reportID: null, pendingFields: {preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}},
            ],
            failureData: [
                {onyxMethod: Onyx.METHOD.MERGE, key, value: {total: 100}},
                {onyxMethod: Onyx.METHOD.MERGE, key, value: {reportID: OPTIMISTIC_REPORT_ID, pendingFields: null}},
            ],
        };

        // When it is saved after the report was replaced
        const replaced = replaceMovedReportIDsInOnyxData(onyxData);

        // Then the rollback of the ID leaves the total alone, because clearing it would remove the total that was just restored
        const preexistingKey = `${ONYXKEYS.COLLECTION.REPORT}${PREEXISTING_REPORT_ID}`;
        expect(replaced.failureData).toEqual([
            {onyxMethod: Onyx.METHOD.MERGE, key: preexistingKey, value: {total: 100}},
            {onyxMethod: Onyx.METHOD.MERGE, key: preexistingKey, value: {reportID: PREEXISTING_REPORT_ID, pendingFields: null}},
        ]);
    });

    it('saves no empty message list when a write only adds the created message', () => {
        // Given a write that creates the replaced report, and only has its created message
        const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${OPTIMISTIC_REPORT_ID}`;
        const onyxData = {
            optimisticData: [{onyxMethod: Onyx.METHOD.SET, key, value: {[`1`]: {actionName: CONST.REPORT.ACTIONS.TYPE.CREATED}}}],
            successData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {[`1`]: {pendingAction: null}}}],
        };

        // When it is saved
        const replaced = replaceMovedReportIDsInOnyxData(onyxData);

        // Then nothing is written, because the report screen treats any list as loaded messages
        expect(replaced.optimisticData).toEqual([]);
        expect(replaced.successData).toEqual([]);
    });

    it('leaves out everything that marks the report of a write as a new one', () => {
        // Given a write that creates the replaced report with a merge, as for a thread or the chat of a task assignee
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${OPTIMISTIC_REPORT_ID}`;
        const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${OPTIMISTIC_REPORT_ID}`;
        const onyxData = {
            optimisticData: [
                {onyxMethod: Onyx.METHOD.MERGE, key: reportKey, value: {pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}},
                {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${OPTIMISTIC_REPORT_ID}`, value: {isOptimisticReport: true}},
                {onyxMethod: Onyx.METHOD.MERGE, key: loadingStateKey, value: {hasOnceLoadedReportActions: true}},
            ],
            successData: [{onyxMethod: Onyx.METHOD.MERGE, key: reportKey, value: {pendingFields: {createChat: null}}}],
            failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: reportKey, value: {lastReadTime: '', errorFields: {createChat: {[`1`]: 'Failed'}}}}],
        };

        // When it is saved after the report was replaced
        const replaced = replaceMovedReportIDsInOnyxData(onyxData);

        // Then the preexisting report isn't shown as being created, as loaded, or as failed to create, because it already existed
        expect(replaced.optimisticData).toEqual([]);
        expect(replaced.successData).toEqual([]);
        expect(replaced.failureData).toEqual([]);
    });
});
