import type {TransactionHandledByGroupListItemType} from '@components/Search/SearchList/ListItem/types';

import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {getSections} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import type {SearchResults} from '@src/types/onyx';

import {convertToDisplayString, formatPhoneNumber, translateLocal} from '../../utils/TestHelper';

const GROUP_FIELDS = {currency: CONST.CURRENCY.USD, total: 0};
const {PEOPLE, AGENT} = CONST.INSIGHTS.HANDLED_BY_SOURCE;

function buildHandledBySections(data: SearchResults['data']): TransactionHandledByGroupListItemType[] {
    const queryJSON = buildSearchQueryJSON(`type:expense-report group-by:${CONST.SEARCH.GROUP_BY.HANDLED_BY}`);
    if (!queryJSON) {
        throw new Error('Failed to build the Handled by query');
    }

    const [sections] = getSections({
        dateFnsLocale: undefined,
        // Grouped rows are built on the expense path, as Insights requests them, whatever the query's own type
        type: CONST.SEARCH.DATA_TYPES.EXPENSE,
        data,
        groupBy: CONST.SEARCH.GROUP_BY.HANDLED_BY,
        queryJSON,
        currentAccountID: 1,
        currentUserEmail: 'me@example.com',
        translate: translateLocal,
        formatPhoneNumber,
        bankAccountList: undefined,
        approvalRulesByPolicyID: undefined,
        conciergeReportID: undefined,
        convertToDisplayString,
        reportAttributesDerivedValue: undefined,
    });

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- getSections returns the union of every grouping's rows
    return sections as TransactionHandledByGroupListItemType[];
}

describe('Handled by grouping', () => {
    it('merges every AI agent into one Agents row whose share comes from the combined report count', () => {
        // Given members who handled 110 reports and three agents who handled one each, with the shares the backend rounded per group
        const data: SearchResults['data'] = {
            [`${CONST.SEARCH.GROUP_PREFIX}people` as const]: {...GROUP_FIELDS, handledBy: PEOPLE, count: 110, percentOfTotal: 97.35, averageDuration: 86400},
            [`${CONST.SEARCH.GROUP_PREFIX}agent_1` as const]: {...GROUP_FIELDS, handledBy: AGENT, accountID: 1, count: 1, percentOfTotal: 0.88, averageDuration: 600},
            [`${CONST.SEARCH.GROUP_PREFIX}agent_2` as const]: {...GROUP_FIELDS, handledBy: AGENT, accountID: 2, count: 1, percentOfTotal: 0.88, averageDuration: 600},
            [`${CONST.SEARCH.GROUP_PREFIX}agent_3` as const]: {...GROUP_FIELDS, handledBy: AGENT, accountID: 3, count: 1, percentOfTotal: 0.88, averageDuration: 600},
        };

        // When its rows are built
        const sections = buildHandledBySections(data);

        // Then the table lists Members and a single Agents row counting every agent's reports
        expect(sections.map((section) => section.formattedHandledBy)).toEqual([
            translateLocal('insightsPage.handledBy.source.people'),
            translateLocal('insightsPage.handledBy.source.agent'),
        ]);
        const agents = sections.find((section) => section.handledBy === AGENT);
        expect(agents?.count).toBe(3);

        // And its share is 3 of 113 reports, which reads 2.7%, rather than the rounded shares added up, which would read 2.6%
        expect(agents?.percentOfTotal).toBeCloseTo((3 / 113) * 100, 5);
    });

    it("weights the Agents average time by each agent's reports and skips agents without one", () => {
        // Given an agent that took 10 minutes on 9 reports, one that took 110 minutes on 1, and one whose 2 reports have no average
        const data: SearchResults['data'] = {
            [`${CONST.SEARCH.GROUP_PREFIX}agent_1` as const]: {...GROUP_FIELDS, handledBy: AGENT, accountID: 1, count: 9, percentOfTotal: 75, averageDuration: 600},
            [`${CONST.SEARCH.GROUP_PREFIX}agent_2` as const]: {...GROUP_FIELDS, handledBy: AGENT, accountID: 2, count: 1, percentOfTotal: 8.33, averageDuration: 6600},
            [`${CONST.SEARCH.GROUP_PREFIX}agent_3` as const]: {...GROUP_FIELDS, handledBy: AGENT, accountID: 3, count: 2, percentOfTotal: 16.67, averageDuration: null},
        };

        // When its rows are built
        const [agents] = buildHandledBySections(data);

        // Then the average is 20 minutes: the busier agent counts for more, and the agent without an average doesn't pull it down
        expect(agents.count).toBe(12);
        expect(agents.averageDuration).toBe(1200);
    });

    it('leaves the Agents average empty when no agent has one', () => {
        // Given agents whose reports all came back without an average time
        const data: SearchResults['data'] = {
            [`${CONST.SEARCH.GROUP_PREFIX}agent_1` as const]: {...GROUP_FIELDS, handledBy: AGENT, accountID: 1, count: 2, percentOfTotal: 100, averageDuration: null},
        };

        // When its rows are built
        const [agents] = buildHandledBySections(data);

        // Then the row keeps a null average, so the table shows a dash rather than 0 hours
        expect(agents.averageDuration).toBeNull();
    });
});
