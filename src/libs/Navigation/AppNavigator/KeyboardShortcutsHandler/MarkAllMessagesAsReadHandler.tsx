import useMarkAllMessagesAsRead from '@hooks/useMarkAllMessagesAsRead';
import useOnyx from '@hooks/useOnyx';
import useReportAttributes from '@hooks/useReportAttributes';

import KeyboardShortcut from '@libs/KeyboardShortcut';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {reportNameValuePairsArchivedSelector} from '@selectors/ReportNameValuePairs';
import {authTokenTypeSelector} from '@selectors/Session';
import {useEffect, useEffectEvent} from 'react';

function MarkAllMessagesAsReadHandler() {
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {selector: reportNameValuePairsArchivedSelector});
    const reportAttributesDerived = useReportAttributes();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const markAllMessagesAsRead = useMarkAllMessagesAsRead();
    const onMarkAllMessagesAsRead = useEffectEvent(() => {
        markAllMessagesAsRead(reportNameValuePairs, undefined, reportAttributesDerived, session);
    });

    useEffect(() => {
        const shortcutConfig = CONST.KEYBOARD_SHORTCUTS.MARK_ALL_MESSAGES_AS_READ;
        const unsubscribe = KeyboardShortcut.subscribe(shortcutConfig.shortcutKey, onMarkAllMessagesAsRead, shortcutConfig.descriptionKey, shortcutConfig.modifiers, true);

        return () => unsubscribe();
    }, []);

    return null;
}

export default MarkAllMessagesAsReadHandler;
