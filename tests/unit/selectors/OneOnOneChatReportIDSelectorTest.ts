import {buildParticipantsFromAccountIDs, getParticipantsChatKey} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {getOneOnOneChatReportID} from '@selectors/OneOnOneChatReportID';

// The participant key sorts as strings, so [2, 10] becomes "10,2". These IDs catch a lookup that sorts numerically.
const ME = 2;
const ALICE = 10;
const BOB = 3;

function chatWith(reportID: string, otherAccountID: number): Report {
    return {
        reportID,
        type: CONST.REPORT.TYPE.CHAT,
        participants: buildParticipantsFromAccountIDs([ME, otherAccountID]),
    };
}

function collection(...reports: Report[]): OnyxCollection<Report> {
    return Object.fromEntries(reports.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report]));
}

const aliceKey = getParticipantsChatKey([ME, ALICE]);
const bobKey = getParticipantsChatKey([ME, BOB]);

describe('getOneOnOneChatReportID', () => {
    it('should find each 1:1 chat by its participants', () => {
        // Given a chat with Alice and a chat with Bob
        const reports = collection(chatWith('10', ALICE), chatWith('20', BOB));

        // When each chat is looked up by its participant key
        const aliceChatID = getOneOnOneChatReportID(reports, ME, aliceKey);
        const bobChatID = getOneOnOneChatReportID(reports, ME, bobKey);

        // Then each key returns its own chat, including Alice's, whose key doesn't match a numeric sort
        expect(aliceChatID).toBe('10');
        expect(bobChatID).toBe('20');
    });

    it('should skip group chats and rooms', () => {
        // Given a group chat with Alice and Bob, and a room with only Alice
        const groupChat: Report = {reportID: '10', type: CONST.REPORT.TYPE.CHAT, participants: buildParticipantsFromAccountIDs([ME, ALICE, BOB])};
        const room: Report = {...chatWith('20', ALICE), chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM};

        // When the chat with Alice is looked up
        const reportID = getOneOnOneChatReportID(collection(groupChat, room), ME, aliceKey);

        // Then neither matches, as in getChatByParticipants without group chats
        expect(reportID).toBeUndefined();
    });

    it('should match a system chat only on its exact participants', () => {
        // Given a system chat with Alice and Bob, then a system chat with only Alice
        const systemChatWithBoth: Report = {
            reportID: '10',
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.SYSTEM,
            participants: buildParticipantsFromAccountIDs([ME, ALICE, BOB]),
        };
        const systemChatWithAlice: Report = {...chatWith('20', ALICE), chatType: CONST.REPORT.CHAT_TYPE.SYSTEM};

        // When the chat with Alice is looked up
        const reportID = getOneOnOneChatReportID(collection(systemChatWithBoth, systemChatWithAlice), ME, aliceKey);

        // Then only the chat with Alice matches, since system chats skip the 1:1 check
        expect(reportID).toBe('20');
    });

    it('should return the first chat in collection order when two have the same participants', () => {
        // Given two chats with Alice, as when an optimistic chat and the server's chat exist together
        const reports = collection(chatWith('20', ALICE), chatWith('10', ALICE));

        // When the chat with Alice is looked up
        const reportID = getOneOnOneChatReportID(reports, ME, aliceKey);

        // Then the first one wins, as in getChatByParticipants
        expect(reportID).toBe('20');
    });

    it('should not scan the same collection twice for the same participants', () => {
        // Given a collection that counts reads of its only report, and one lookup over it
        let reportReads = 0;
        const aliceChat = chatWith('10', ALICE);
        const reports: OnyxCollection<Report> = {};
        Object.defineProperty(reports, `${ONYXKEYS.COLLECTION.REPORT}10`, {
            enumerable: true,
            get: () => {
                reportReads++;
                return aliceChat;
            },
        });
        getOneOnOneChatReportID(reports, ME, aliceKey);
        const readsAfterFirstLookup = reportReads;

        // When the same chat is looked up again without a report write, as on a re-render
        const reportID = getOneOnOneChatReportID(reports, ME, aliceKey);

        // Then the cached answer comes back without reading the collection
        expect(reportID).toBe('10');
        expect(reportReads).toBe(readsAfterFirstLookup);
    });

    it('should scan again for another account', () => {
        // Given a lookup for the current user that found Alice's chat
        const reports = collection(chatWith('10', ALICE));
        getOneOnOneChatReportID(reports, ME, aliceKey);

        // When the same collection is searched for an account that isn't in the chat
        const reportID = getOneOnOneChatReportID(reports, 99, aliceKey);

        // Then the cached answer isn't reused, and the chat doesn't count as 1:1 for that account
        expect(reportID).toBeUndefined();
    });
});
