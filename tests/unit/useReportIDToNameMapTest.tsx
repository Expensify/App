import {act, renderHook} from '@testing-library/react-native';

import {SearchQueryContext, SearchShouldUseLiveDataContext} from '@components/Search/SearchContextDefinitions';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';

import useReportIDToNameMap, {
    useMentionedReportIDToNameMap,
    useReportIDToNameMapForLiveRooms,
    useReportIDToNameMapForRecentMessages,
    useReportIDToNameMapForReportIDs,
} from '@hooks/useReportIDToNameMap';

import {
    buildMentionedReportIDToNameMapFromReportNames,
    buildMentionedRoomPlaceholderMap,
    buildReportIDToNameMap,
    buildReportIDToNameMapFromReportNames,
    buildRoomIDToNameMap,
    buildRoomPlaceholderMap,
    getMentionedReportIDs,
    getMentionedReportIDsInReportActions,
    getReportIDToNameMapForRoomsInMarkdown,
} from '@libs/ReportIDToNameMapUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {OnyxCollection} from 'react-native-onyx';

import React, {use, useMemo} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

function createReport(reportID: string, overrides: Partial<Report> = {}): Report {
    return {
        reportID,
        reportName: `Report ${reportID}`,
        ...overrides,
    } as Report;
}

const renderReportIDToNameMap = async () => {
    const hook = renderHook(() => useReportIDToNameMap());
    await act(async () => {
        await waitForBatchedUpdates();
    });
    return hook;
};

describe('useReportIDToNameMap', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('returns an empty object when reports are not set', async () => {
        const {result} = await renderReportIDToNameMap();
        expect(result.current).toEqual({});
    });

    it('maps reportID to reportName when reportName is present', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, createReport('1', {reportName: 'Expense Report'}));
        const {result} = await renderReportIDToNameMap();
        expect(result.current['1']).toBe('Expense Report');
    });

    it('falls back to reportID when reportName is undefined', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, createReport('2', {reportName: undefined}));
        const {result} = await renderReportIDToNameMap();
        expect(result.current['2']).toBe('2');
    });

    it('maps multiple reports and skips null entries', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}10`, createReport('10', {reportName: 'Trip Report'}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}11`, createReport('11', {reportName: undefined}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}12`, null);

        const {result} = await renderReportIDToNameMap();

        expect(result.current['10']).toBe('Trip Report');
        expect(result.current['11']).toBe('11');
        expect(result.current['12']).toBeUndefined();
    });

    it('reflects updates to reports', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, createReport('1', {reportName: 'Old Name'}));
        const {result} = await renderReportIDToNameMap();
        expect(result.current['1']).toBe('Old Name');

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportName: 'New Name'});
            await waitForBatchedUpdates();
        });

        expect(result.current['1']).toBe('New Name');
    });

    it('keeps a stable reference across re-renders when reports do not change', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, createReport('1', {reportName: 'Stable'}));
        const {result, rerender} = await renderReportIDToNameMap();
        const firstResult = result.current;

        rerender({});
        await act(async () => {
            await waitForBatchedUpdates();
        });

        expect(result.current).toBe(firstResult);
    });
});

describe('getReportIDToNameMapForRoomsInMarkdown', () => {
    const adminsRoomID = '1';
    const announceRoomID = '2';
    const expenseReportID = '3';
    const unnamedReportID = '4';
    const reportIDToName = {[adminsRoomID]: '#admins', [announceRoomID]: '#announce', [expenseReportID]: 'Expense Report', [unnamedReportID]: unnamedReportID};

    it('keeps only the rooms whose name appears in the markdown', () => {
        // Given a draft that mentions one of the rooms
        const markdown = 'hello #admins';

        // When narrowing the map to that draft
        const map = getReportIDToNameMapForRoomsInMarkdown(reportIDToName, markdown);

        // Then only the mentioned room is kept, so a deferred edit does not persist every report name
        expect(map).toEqual({[adminsRoomID]: '#admins'});
    });

    it('skips reports that are not rooms even when their name appears in the markdown', () => {
        // Given a draft that contains the name of an expense report and the reportID used as a fallback name, but no room
        const markdown = 'see Expense Report 4 #';

        // When narrowing the map to that draft
        const map = getReportIDToNameMapForRoomsInMarkdown(reportIDToName, markdown);

        // Then nothing is kept, because only rooms can be mentioned in markdown and their names start with #
        expect(map).toEqual({});
    });

    it('returns undefined when the markdown has no #', () => {
        // Given a draft without any # character, so it cannot mention a room
        const markdown = 'hello admins';

        // When narrowing the map to that draft
        const map = getReportIDToNameMapForRoomsInMarkdown(reportIDToName, markdown);

        // Then no map is returned, so the deferred edit stores nothing
        expect(map).toBeUndefined();
    });

    it('returns undefined when no map is passed', () => {
        // Given a caller that has no reportIDToName map, like tests calling editReportComment without one
        // When narrowing it to a draft that mentions a room
        const map = getReportIDToNameMapForRoomsInMarkdown(undefined, 'hello #admins');

        // Then there is nothing to narrow
        expect(map).toBeUndefined();
    });
});

describe('getMentionedReportIDs', () => {
    it('returns the reportIDs of quoted, unquoted and self-closing room mentions', () => {
        // Given server HTML that uses every form of the ID-based room mention that ExpensiMark accepts
        const html = 'a <mention-report reportID="1"></mention-report> b <mention-report reportID=2></mention-report> c <mention-report reportID="3" />';

        // When reading the mentioned reportIDs
        const reportIDs = getMentionedReportIDs(html);

        // Then all three are found, so none of them is converted to #Hidden for lack of a name
        expect(reportIDs).toEqual(['1', '2', '3']);
    });

    it('returns the reportID when the attribute name is lowercase', () => {
        // Given HTML that went through a DOM serializer, which lowercases attribute names, and that ExpensiMark still accepts
        // cspell:disable-next-line
        const html = 'hello <mention-report reportid="123"></mention-report>';

        // When reading the mentioned reportIDs
        const reportIDs = getMentionedReportIDs(html);

        // Then the room is still found, so ExpensiMark gets its name instead of logging a missing report name
        expect(reportIDs).toEqual(['123']);
    });

    it('returns each reportID once when a room is mentioned several times', () => {
        // Given HTML that mentions the same room twice
        const html = '<mention-report reportID="1"></mention-report> and again <mention-report reportID="1"></mention-report>';

        // When reading the mentioned reportIDs
        const reportIDs = getMentionedReportIDs(html);

        // Then the room is only looked up once
        expect(reportIDs).toEqual(['1']);
    });

    it('ignores room mentions that already hold the room name', () => {
        // Given HTML built by the client, where the mention holds the name instead of a reportID
        const html = 'hello <mention-report>#admins</mention-report>';

        // When reading the mentioned reportIDs
        const reportIDs = getMentionedReportIDs(html);

        // Then nothing needs to be looked up
        expect(reportIDs).toEqual([]);
    });

    it('returns an empty array for missing html', () => {
        // Given no HTML, like a message without a comment fragment
        // When reading the mentioned reportIDs
        const reportIDs = getMentionedReportIDs(undefined);

        // Then nothing needs to be looked up
        expect(reportIDs).toEqual([]);
    });
});

describe('useMentionedReportIDToNameMap', () => {
    const renderMentioned = async (html: string | undefined) => {
        const hook = renderHook(() => useMentionedReportIDToNameMap(html));
        await act(async () => {
            await waitForBatchedUpdates();
        });
        return hook;
    };

    it('maps only the reports mentioned in the HTML', async () => {
        // Given three reports, two of which are mentioned
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, createReport('1', {reportName: '#admins'}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, createReport('2', {reportName: '#announce'}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}3`, createReport('3', {reportName: undefined}));

        // When mapping the mentioned reports
        const {result} = await renderMentioned('<mention-report reportID="1"/> and <mention-report reportID="3"/>');

        // Then the unmentioned report is left out and the fallback name is still the reportID
        const adminsRoomID = '1';
        const unnamedReportID = '3';
        expect(result.current).toEqual({[adminsRoomID]: '#admins', [unnamedReportID]: unnamedReportID});
    });

    it('keeps the same reference when an unrelated report changes', async () => {
        // Given a map scoped to one mentioned report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, createReport('1', {reportName: '#admins'}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}2`, createReport('2', {reportName: '#announce'}));
        const {result} = await renderMentioned('<mention-report reportID="1"/>');
        const firstResult = result.current;

        // When a report that is not mentioned is renamed
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}2`, {reportName: '#renamed'});
            await waitForBatchedUpdates();
        });

        // Then the selector output is unchanged, so the caller does not re-render for that write
        expect(result.current).toBe(firstResult);
    });

    it('updates when a mentioned report is renamed', async () => {
        // Given a map scoped to one mentioned report
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, createReport('1', {reportName: '#admins'}));
        const {result} = await renderMentioned('<mention-report reportID="1"/>');
        expect(result.current['1']).toBe('#admins');

        // When that report is renamed
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportName: '#renamed'});
            await waitForBatchedUpdates();
        });

        // Then the new name is what htmlToMarkdown will see
        expect(result.current['1']).toBe('#renamed');
    });

    it('returns an empty map when nothing is mentioned', async () => {
        // Given reports exist but the HTML mentions none of them
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, createReport('1', {reportName: '#admins'}));

        // When mapping the mentioned reports
        const {result} = await renderMentioned('plain text');

        // Then no report is walked or returned
        expect(result.current).toEqual({});
    });
});

describe('useReportIDToNameMapForReportIDs', () => {
    it('maps only the given reports and updates when one of them is renamed', async () => {
        // Given two reports, of which a description mentions only the first
        const [adminsRoomID, announceRoomID] = ['1', '2'];
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${adminsRoomID}`, createReport(adminsRoomID, {reportName: '#admins'}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${announceRoomID}`, createReport(announceRoomID, {reportName: '#announce'}));
        const {result} = renderHook(() => useReportIDToNameMapForReportIDs([adminsRoomID]));
        await act(async () => {
            await waitForBatchedUpdates();
        });
        expect(result.current).toEqual({[adminsRoomID]: '#admins'});

        // When the mentioned report is renamed
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${adminsRoomID}`, {reportName: '#renamed'});
            await waitForBatchedUpdates();
        });

        // Then the header shows the new name, and the report that isn't mentioned is still left out
        expect(result.current).toEqual({[adminsRoomID]: '#renamed'});
    });
});

describe('useReportIDToNameMapForRecentMessages', () => {
    const REPORT_ID = '100';
    const CURRENT_USER_ACCOUNT_ID = 1;
    const [oldestRoomID, previousRoomID, lastRoomID] = ['1', '2', '3'];
    const buildComment = (reportActionID: string, created: string, roomID: string): ReportAction =>
        createMock<ReportAction>({
            reportActionID,
            reportID: REPORT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
            created,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: `see <mention-report reportID="${roomID}"></mention-report>`, text: 'see'}],
        });
    const oldestComment = buildComment('1001', '2026-12-01 09:00:00.000', oldestRoomID);
    const previousComment = buildComment('1002', '2026-12-01 10:00:00.000', previousRoomID);
    const lastComment = buildComment('1003', '2026-12-01 11:00:00.000', lastRoomID);

    const renderRecentMessagesMap = async (reportIDs: Array<string | undefined>) => {
        const hook = renderHook(() => useReportIDToNameMapForRecentMessages(reportIDs, CURRENT_USER_ACCOUNT_ID));
        await act(async () => {
            await waitForBatchedUpdates();
        });
        return hook;
    };

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${oldestRoomID}`, createReport(oldestRoomID, {reportName: '#oldest'}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${previousRoomID}`, createReport(previousRoomID, {reportName: '#previous'}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${lastRoomID}`, createReport(lastRoomID, {reportName: '#last'}));
        await waitForBatchedUpdates();
    });

    it('maps the rooms of the last visible action and of the one that replaces it', async () => {
        // Given a report whose three comments each mention a different room
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            [oldestComment.reportActionID]: oldestComment,
            [previousComment.reportActionID]: previousComment,
            [lastComment.reportActionID]: lastComment,
        });

        // When a handler maps the rooms of the report's recent messages
        const {result} = await renderRecentMessagesMap([REPORT_ID]);

        // Then the last comment's room is named for a message updated in place, and the previous comment's room for a deleted last message,
        // while the oldest comment, which no single change can make the last message, is left out
        expect(result.current).toEqual({[previousRoomID]: '#previous', [lastRoomID]: '#last'});
    });

    it('follows the recent messages when a newer comment arrives', async () => {
        // Given a report with two comments
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[oldestComment.reportActionID]: oldestComment, [previousComment.reportActionID]: previousComment});
        const {result} = await renderRecentMessagesMap([REPORT_ID]);
        expect(result.current).toEqual({[oldestRoomID]: '#oldest', [previousRoomID]: '#previous'});

        // When a newer comment mentioning another room is added to the report
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[lastComment.reportActionID]: lastComment});
            await waitForBatchedUpdates();
        });

        // Then the map moves to the two newest comments, so the next rollback restores the right preview
        expect(result.current).toEqual({[previousRoomID]: '#previous', [lastRoomID]: '#last'});
    });

    it('returns an empty map when no report is passed', async () => {
        // Given a row that can't need the names yet, so it passes no report, or a report that isn't known yet
        // When mapping the rooms of its recent messages
        const {result} = await renderRecentMessagesMap([undefined]);

        // Then nothing is looked up
        expect(result.current).toEqual({});
    });
});

const SEARCH_HASH = 66386;

// A Search screen showing a snapshot that holds an expense report but none of the rooms, like real Search results
function SearchScreen({children}: ChildrenProps) {
    const queryContext = use(SearchQueryContext);
    const queryContextWithHash = useMemo(() => ({...queryContext, currentSearchHash: SEARCH_HASH}), [queryContext]);
    return (
        <SearchScopeProvider>
            <SearchQueryContext.Provider value={queryContextWithHash}>
                <SearchShouldUseLiveDataContext value={false}>{children}</SearchShouldUseLiveDataContext>
            </SearchQueryContext.Provider>
        </SearchScopeProvider>
    );
}

describe('live room names in Search', () => {
    const [roomID, expenseReportID] = ['1', '2'];
    const expenseReportKey = `${ONYXKEYS.COLLECTION.REPORT}2` as const;

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${roomID}`, createReport(roomID, {reportName: '#announce'}));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, createReport(expenseReportID, {reportName: 'Expense Report'}));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {
            data: {[expenseReportKey]: createReport(expenseReportID, {reportName: 'Expense Report'})},
        });
        await waitForBatchedUpdates();
    });

    it('useReportIDToNameMapForLiveRooms maps the live rooms, even though the Search snapshot holds none', async () => {
        // Given a Search screen whose snapshot has only an expense report, while the room exists in live data
        // When a synchronous delete handler on that screen reads the room names
        const {result} = renderHook(() => useReportIDToNameMapForLiveRooms(), {wrapper: SearchScreen});
        await act(async () => {
            await waitForBatchedUpdates();
        });

        // Then the live room is named, and the expense report is left out because a message can only mention rooms
        expect(result.current).toEqual({[roomID]: '#announce'});
    });

    it('useReportIDToNameMapForLiveRooms follows a room rename', async () => {
        // Given the live room names read on a Search screen
        const {result} = renderHook(() => useReportIDToNameMapForLiveRooms(), {wrapper: SearchScreen});
        await act(async () => {
            await waitForBatchedUpdates();
        });

        // When the room is renamed
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${roomID}`, {reportName: '#renamed'});
            await waitForBatchedUpdates();
        });

        // Then the next restored last message uses the new name
        expect(result.current).toEqual({[roomID]: '#renamed'});
    });

    it('useReportIDToNameMapForReportIDs reads live data only when asked to', async () => {
        // Given a merge started from Search, whose self DM mentions a room the snapshot doesn't hold
        // When the names are read from the snapshot and from live data
        const {result: snapshotResult} = renderHook(() => useReportIDToNameMapForReportIDs([roomID]), {wrapper: SearchScreen});
        const {result: liveResult} = renderHook(() => useReportIDToNameMapForReportIDs([roomID], true), {wrapper: SearchScreen});
        await act(async () => {
            await waitForBatchedUpdates();
        });

        // Then only the live read names the room, which is why the merge page asks for live data
        expect(snapshotResult.current).toEqual({});
        expect(liveResult.current).toEqual({[roomID]: '#announce'});
    });
});

describe('buildRoomIDToNameMap', () => {
    it('maps only the reports whose name starts with #', () => {
        // Given a room, an expense report, a report without a name and a missing entry
        const adminsRoomID = '1';
        const reports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${adminsRoomID}`]: createReport(adminsRoomID, {reportName: '#admins'}),
            [`${ONYXKEYS.COLLECTION.REPORT}2`]: createReport('2', {reportName: 'Expense Report'}),
            [`${ONYXKEYS.COLLECTION.REPORT}3`]: createReport('3', {reportName: undefined}),
            [`${ONYXKEYS.COLLECTION.REPORT}4`]: undefined,
        };

        // When building the room name map
        const map = buildRoomIDToNameMap(reports);

        // Then only the room is kept, so callers hold names for what a message can mention and nothing else
        expect(map).toEqual({[adminsRoomID]: '#admins'});
    });
});

describe('buildReportIDToNameMap', () => {
    const adminsRoomID = '1';
    const announceRoomID = '2';
    const unnamedReportID = '3';
    const reports: OnyxCollection<Report> = {
        [`${ONYXKEYS.COLLECTION.REPORT}${adminsRoomID}`]: createReport(adminsRoomID, {reportName: '#admins'}),
        [`${ONYXKEYS.COLLECTION.REPORT}${announceRoomID}`]: createReport(announceRoomID, {reportName: '#announce'}),
        [`${ONYXKEYS.COLLECTION.REPORT}${unnamedReportID}`]: createReport(unnamedReportID, {reportName: undefined}),
    };

    it('maps every report when no reportIDs are passed', () => {
        // Given a caller that doesn't know which rooms its HTML mentions
        // When building the map
        const map = buildReportIDToNameMap(reports);

        // Then every report is mapped, with the reportID as the fallback name
        expect(map).toEqual({[adminsRoomID]: '#admins', [announceRoomID]: '#announce', [unnamedReportID]: unnamedReportID});
    });

    it('maps only the passed reportIDs', () => {
        // Given HTML that mentions only one of the rooms
        // When building the map for that room
        const map = buildReportIDToNameMap(reports, [announceRoomID]);

        // Then only that room is looked up, so callers don't pay for a pass over every report
        expect(map).toEqual({[announceRoomID]: '#announce'});
    });

    it('skips reportIDs that are not in Onyx', () => {
        // Given a mention of a room the user can't access, so it isn't in Onyx
        // When building the map for it
        const map = buildReportIDToNameMap(reports, [adminsRoomID, '999']);

        // Then the missing room is left out, so ExpensiMark falls back to #Hidden for it
        expect(map).toEqual({[adminsRoomID]: '#admins'});
    });

    it('keys a report cached without its reportID by the reportID it was looked up with', () => {
        // Given a room cached from a partial update that only sent its name, so the report has no reportID
        const partialRoomID = '4';
        const reportsWithPartialRoom: OnyxCollection<Report> = {
            ...reports,
            [`${ONYXKEYS.COLLECTION.REPORT}${partialRoomID}`]: createReport(partialRoomID, {reportID: undefined, reportName: '#partial'}),
        };

        // When building the map for that room, and for every report
        const mentionedMap = buildReportIDToNameMap(reportsWithPartialRoom, [partialRoomID]);
        const fullMap = buildReportIDToNameMap(reportsWithPartialRoom);

        // Then the room is mapped under its reportID instead of undefined, so its mention isn't shown as #Hidden
        expect(mentionedMap).toEqual({[partialRoomID]: '#partial'});
        expect(fullMap[partialRoomID]).toBe('#partial');
    });

    it('returns an empty map when no reportIDs are passed in the list', () => {
        // Given HTML that doesn't mention any room
        // When building the map for an empty list
        const map = buildReportIDToNameMap(reports, []);

        // Then no report is looked up
        expect(map).toEqual({});
    });
});

describe('buildMentionedRoomPlaceholderMap', () => {
    it('maps every room mentioned by reportID to a room placeholder', () => {
        // Given HTML that mentions two rooms by reportID
        const html = '<mention-report reportID="1"></mention-report> and <mention-report reportID="2" />';

        // When building the placeholder map
        const map = buildMentionedRoomPlaceholderMap(html);

        // Then both rooms get a name that starts with #, so emoji checks on the text behave as for a real room name
        expect(Object.keys(map)).toEqual(['1', '2']);
        expect(Object.values(map).every((name) => name.startsWith('#'))).toBe(true);
    });

    it('returns an empty map when the HTML mentions no room by reportID', () => {
        // Given HTML without any reportID mention
        // When building the placeholder map
        const map = buildMentionedRoomPlaceholderMap('hello <mention-report>#admins</mention-report>');

        // Then nothing is mapped
        expect(map).toEqual({});
    });
});

describe('buildRoomPlaceholderMap', () => {
    it('maps every given reportID to a room placeholder', () => {
        // Given reportIDs collected from descriptions whose text is never shown
        // When building the placeholder map
        const map = buildRoomPlaceholderMap(['1', '2']);

        // Then each room gets a name that starts with #, so converting the descriptions doesn't log a missing report name
        expect(Object.keys(map)).toEqual(['1', '2']);
        expect(Object.values(map).every((name) => name.startsWith('#'))).toBe(true);
    });
});

describe('getMentionedReportIDsInReportActions', () => {
    it('returns the rooms mentioned in every message fragment of every action, once each', () => {
        // Given two actions, one with several fragments, that mention the same room more than once
        const firstAction = createMock<ReportAction>({
            message: [
                {type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'a <mention-report reportID="1"></mention-report>', text: 'a'},
                {type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'b <mention-report reportID="2"></mention-report>', text: 'b'},
            ],
        });
        const secondAction = createMock<ReportAction>({
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'c <mention-report reportID="1"></mention-report>', text: 'c'}],
        });

        // When reading the mentioned reportIDs, with a missing action as LHN rows pass when there is no swapped action
        const reportIDs = getMentionedReportIDsInReportActions([firstAction, undefined, secondAction]);

        // Then each room is looked up once, so the LHN text and thread names name all of them
        expect(reportIDs).toEqual(['1', '2']);
    });

    it('returns the rooms mentioned in the descriptions that room and workspace description changelogs store', () => {
        // Given a room description changelog and a workspace description changelog, whose message HTML doesn't hold the descriptions
        const roomDescriptionAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION,
            originalMessage: {description: 'see <mention-report reportID="1"></mention-report>'},
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'changed the room description', text: ''}],
        });
        const workspaceDescriptionAction = createMock<ReportAction>({
            actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION,
            originalMessage: {oldDescription: 'was <mention-report reportID="2"></mention-report>', newDescription: 'now <mention-report reportID="3"></mention-report>'},
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'changed the workspace description', text: ''}],
        });

        // When reading the mentioned reportIDs
        const reportIDs = getMentionedReportIDsInReportActions([roomDescriptionAction, workspaceDescriptionAction]);

        // Then the rooms in the descriptions are looked up, because the LHN builds the changelog text from them
        expect(reportIDs).toEqual(['1', '2', '3']);
    });

    it('reads the text of a fragment whose HTML is empty', () => {
        // Given a fragment with empty HTML, which the text helpers replace with its text before converting it
        const reportAction = createMock<ReportAction>({
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '', text: 'see <mention-report reportID="1"></mention-report>'}],
        });

        // When reading the mentioned reportIDs
        const reportIDs = getMentionedReportIDsInReportActions([reportAction]);

        // Then the room in the text is looked up, so the converted text names it instead of showing #Hidden
        expect(reportIDs).toEqual(['1']);
    });
});

describe('buildMentionedReportIDToNameMapFromReportNames', () => {
    it('maps only the mentioned rooms that have a name', () => {
        // Given derived report names for more reports than the action mentions
        const [namedRoomID, otherRoomID, unnamedRoomID, unloadedRoomID] = ['1', '2', '3', '4'];
        const reportNames = {[namedRoomID]: {reportName: '#one', rawReportName: '#one'}, [otherRoomID]: {reportName: '#two', rawReportName: '#two'}, [unnamedRoomID]: {reportName: ''}};
        const reportAction = createMock<ReportAction>({
            message: [
                {
                    type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    html: `<mention-report reportID="${namedRoomID}"></mention-report> <mention-report reportID="${unnamedRoomID}"></mention-report> <mention-report reportID="${unloadedRoomID}"></mention-report>`,
                    text: '',
                },
            ],
        });

        // When building the map for the rooms the action mentions, one of which has no name and one of which isn't loaded
        const map = buildMentionedReportIDToNameMapFromReportNames(reportNames, [reportAction]);

        // Then only the named room is mapped, so rooms the action doesn't mention aren't copied and no room gets an empty name
        expect(map).toEqual({[namedRoomID]: '#one'});
    });

    it('prefers the raw name and falls back to the display name for entries restored without one', () => {
        // Given an archived room whose display name has the archived suffix, and a room whose entry was saved by an older version without a raw name
        const [archivedRoomID, restoredRoomID] = ['1', '2'];
        const reportNames = {[archivedRoomID]: {reportName: '#archived (archived) ', rawReportName: '#archived'}, [restoredRoomID]: {reportName: '#restored'}};
        const reportAction = createMock<ReportAction>({
            message: [
                {
                    type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    html: `<mention-report reportID="${archivedRoomID}"></mention-report> <mention-report reportID="${restoredRoomID}"></mention-report>`,
                    text: '',
                },
            ],
        });

        // When building the map for the rooms the action mentions
        const map = buildMentionedReportIDToNameMapFromReportNames(reportNames, [reportAction]);

        // Then the archived room keeps its raw name, and the restored room is still named instead of being left out, which would render as #Hidden
        expect(map).toEqual({[archivedRoomID]: '#archived', [restoredRoomID]: '#restored'});
    });
});

describe('buildReportIDToNameMapFromReportNames', () => {
    it('maps only the given reportIDs that have a name, preferring the raw name', () => {
        // Given derived report names for an archived room, a room restored without a raw name, an unrelated room and an unnamed report
        const [archivedRoomID, restoredRoomID, otherRoomID, unnamedRoomID, unloadedRoomID] = ['1', '2', '3', '4', '5'];
        const reportNames = {
            [archivedRoomID]: {reportName: '#archived (archived) ', rawReportName: '#archived'},
            [restoredRoomID]: {reportName: '#restored'},
            [otherRoomID]: {reportName: '#other', rawReportName: '#other'},
            [unnamedRoomID]: {reportName: ''},
        };

        // When building the map for the rooms a description mentions
        const map = buildReportIDToNameMapFromReportNames(reportNames, [archivedRoomID, restoredRoomID, unnamedRoomID, unloadedRoomID]);

        // Then the welcome message names the rooms the same way the rendered description does, and no room gets an empty name
        expect(map).toEqual({[archivedRoomID]: '#archived', [restoredRoomID]: '#restored'});
    });
});
