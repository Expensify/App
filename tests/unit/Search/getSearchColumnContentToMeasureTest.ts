import type {TransactionListItemType, TripListItemType} from '@components/Search/SearchList/ListItem/types';

import getSearchColumnContentToMeasure from '@libs/getSearchColumnContentToMeasure';
import type {SearchColumnMeasurementContext} from '@libs/getSearchColumnContentToMeasure';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import createRandomPolicy from '../../utils/collections/policies';
import {buildTransactionRow} from '../../utils/collections/searchListItems';
import {translateLocal} from '../../utils/TestHelper';

const FALLBACK_POLICY_ID = 'fallbackPolicy';
const OTHER_POLICY_ID = '2';

const context: SearchColumnMeasurementContext = {
    fallbackPolicyID: FALLBACK_POLICY_ID,
    policyCategories: {
        [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${FALLBACK_POLICY_ID}`]: {
            // eslint-disable-next-line @typescript-eslint/naming-convention
            Food: {name: 'Food', enabled: true, 'GL Code': 'FALLBACK-CAT'},
        },
        [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${OTHER_POLICY_ID}`]: {
            // eslint-disable-next-line @typescript-eslint/naming-convention
            Food: {name: 'Food', enabled: true, 'GL Code': 'OTHER-CAT'},
        },
    },
    policyTags: {
        [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${FALLBACK_POLICY_ID}`]: {
            // eslint-disable-next-line @typescript-eslint/naming-convention
            Department: {
                name: 'Department',
                orderWeight: 0,
                required: false,
                tags: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    Sales: {name: 'Sales', enabled: true, 'GL Code': 'FALLBACK-TAG'},
                },
            },
        },
        [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${OTHER_POLICY_ID}`]: {
            // eslint-disable-next-line @typescript-eslint/naming-convention
            Department: {
                name: 'Department',
                orderWeight: 0,
                required: false,
                tags: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    Sales: {name: 'Sales', enabled: true, 'GL Code': 'OTHER-TAG'},
                },
            },
        },
    },
};

function buildTransactionItem(overrides: Partial<TransactionListItemType> = {}): TransactionListItemType {
    return buildTransactionRow(1, '1', {
        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        category: 'Food',
        tag: 'Sales',
        ...overrides,
    });
}

describe('getSearchColumnContentToMeasure', () => {
    it('measures the localized personal card label instead of the legacy feed key', async () => {
        // Given an expense from a personal Plaid card with server-provided label data.
        await IntlStore.load('en');
        const item = buildTransactionItem({feedName: 'plaid.ins_109508', feedLabel: {type: 'personal'}});

        // When Search measures the Feed column.
        const result = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.FEED, item, translateLocal);

        // Then it uses the same label that renders in the cell.
        expect(result).toEqual([{text: 'Personal card'}]);
    });

    describe('Category GL code', () => {
        it('measures an unreported row with no report or policy against the fallback policy', () => {
            // Given an unreported row that carries neither a report nor a policy
            const item = buildTransactionItem();

            // When the Category GL code column is measured with a fallback policy in the context
            const result = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE, item, translateLocal, context);

            // Then the GL code comes from the fallback policy's categories
            expect(result).toEqual([{text: 'FALLBACK-CAT'}]);
        });

        it('measures an unreported row against its own policy when it has one', () => {
            // Given an unreported row that carries its own policy
            const item = buildTransactionItem({
                policy: createRandomPolicy(Number(OTHER_POLICY_ID)),
            });

            // When the Category GL code column is measured
            const result = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE, item, translateLocal, context);

            // Then the row's own policy wins over the fallback
            expect(result).toEqual([{text: 'OTHER-CAT'}]);
        });

        it('measures a reported row with no report or policy as empty instead of using the fallback policy', () => {
            // Given a reported row that carries neither a report nor a policy
            const item = buildTransactionItem({reportID: '123'});

            // When the Category GL code column is measured
            const result = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE, item, translateLocal, context);

            // Then the fallback policy is not used, since it only applies to unreported expenses
            expect(result).toEqual([{text: ''}]);
        });

        it('measures an unreported row as empty when no fallback policy is provided', () => {
            // Given an unreported row with no report or policy
            const item = buildTransactionItem();

            // When the column is measured with a context that has no fallback policy
            const result = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE, item, translateLocal, {...context, fallbackPolicyID: undefined});

            // Then there is no policy to read a GL code from
            expect(result).toEqual([{text: ''}]);
        });
    });

    describe('Tag GL code', () => {
        it('measures an unreported row with no report or policy against the fallback policy', () => {
            // Given an unreported row that carries neither a report nor a policy
            const item = buildTransactionItem();

            // When the Tag GL code column is measured with a fallback policy in the context
            const result = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE, item, translateLocal, context);

            // Then the GL code comes from the fallback policy's tag lists
            expect(result).toEqual([{text: 'FALLBACK-TAG'}]);
        });

        it('measures an unreported row against its own policy when it has one', () => {
            // Given an unreported row that carries its own policy
            const item = buildTransactionItem({
                policy: createRandomPolicy(Number(OTHER_POLICY_ID)),
            });

            // When the Tag GL code column is measured
            const result = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE, item, translateLocal, context);

            // Then the row's own policy wins over the fallback
            expect(result).toEqual([{text: 'OTHER-TAG'}]);
        });

        it('measures a reported row with no report or policy as empty instead of using the fallback policy', () => {
            // Given a reported row that carries neither a report nor a policy
            const item = buildTransactionItem({reportID: '123'});

            // When the Tag GL code column is measured
            const result = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE, item, translateLocal, context);

            // Then the fallback policy is not used, since it only applies to unreported expenses
            expect(result).toEqual([{text: ''}]);
        });

        it('measures an unreported row as empty when no fallback policy is provided', () => {
            // Given an unreported row with no report or policy
            const item = buildTransactionItem();

            // When the column is measured with a context that has no fallback policy
            const result = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE, item, translateLocal, {...context, fallbackPolicyID: undefined});

            // Then there is no policy to read a GL code from
            expect(result).toEqual([{text: ''}]);
        });
    });

    describe('Trips', () => {
        const trip: TripListItemType = {
            reportID: '1',
            chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM,
            travelerAccountID: 1,
            status: CONST.SEARCH.TRIP_STATUS.UPCOMING,
            tripName: 'Team offsite in Lisbon',
            traveler: {accountID: 1},
            formattedTraveler: 'Alexandra Montgomery',
            formattedApprover: 'Bartholomew Richardson',
            action: CONST.SEARCH.ACTION_TYPES.VIEW,
            keyForList: '1',
        };

        it('measures a trip row from the text its cells render', () => {
            // Given a trip row, whose cells read trip fields rather than transaction or report fields

            // When its trip name, traveler, approver and status columns are measured
            const tripName = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.TRIP_NAME, trip, translateLocal);
            const traveler = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.TRAVELER, trip, translateLocal);
            const approver = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.APPROVER, trip, translateLocal);
            const [status] = getSearchColumnContentToMeasure(CONST.SEARCH.TABLE_COLUMNS.STATUS, trip, translateLocal);

            // Then each one measures what the row shows, so the Trips table sizes and resizes from its own rows
            expect(tripName).toEqual([{text: 'Team offsite in Lisbon'}]);
            expect(traveler).toEqual([{text: 'Alexandra Montgomery'}]);
            expect(approver).toEqual([{text: 'Bartholomew Richardson'}]);
            expect(status?.text).toBe(translateLocal('search.trip.status.upcoming'));
        });
    });
});
