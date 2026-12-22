// What a press and hold shows above its context menu on a narrow screen: the chat behind an Inbox row, or the pressed message itself.
import CONST from '@src/CONST';

import React from 'react';

import type ContextMenuPreviewProps from './types';

import ChatPeek from './ChatPeek';
import MessageHighlight from './MessageHighlight';

function ContextMenuPreview({type, reportID, anchor, sheetHeight, openChat}: ContextMenuPreviewProps) {
    if (type === CONST.CONTEXT_MENU_TYPES.REPORT) {
        return (
            <ChatPeek
                reportID={reportID}
                sheetHeight={sheetHeight}
                openChat={openChat}
            />
        );
    }

    if (type === CONST.CONTEXT_MENU_TYPES.REPORT_ACTION) {
        return (
            <MessageHighlight
                anchor={anchor}
                sheetHeight={sheetHeight}
            />
        );
    }

    return null;
}

export default ContextMenuPreview;
