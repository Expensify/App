import CONST from '@src/CONST';

/** The Inbox tabs from left to right, in the order InboxTabSelector shows them. The swipe between tabs follows it. */
const INBOX_TAB_ORDER = [CONST.INBOX_TAB.ALL, CONST.INBOX_TAB.UNREAD, CONST.INBOX_TAB.TODO] as const;

export default INBOX_TAB_ORDER;
