import FormHelpMessage from '@components/FormHelpMessage';

import useThemeStyles from '@hooks/useThemeStyles';

import Parser from '@libs/Parser';

import CONST from '@src/CONST';

import React from 'react';

import type ViolationFixProps from './types';

import useViolationMessages from './useViolationMessages';

/**
 * A violation the card can't fix in place: one only an admin can resolve, or one the user fixes from the expense itself.
 * Its messages look like the errors under the card's fields.
 */
function MessageFix({fix, data}: ViolationFixProps) {
    const styles = useThemeStyles();
    const messages = useViolationMessages(fix.violations, data);
    // A broken bank connection's message links to where it is reconnected, so it renders as HTML, as on the full expense.
    // Plain messages stay text, so names with markdown characters show as typed.
    const hasHTMLMessage = messages.some((message) => Parser.isHTML(message));
    return (
        <FormHelpMessage
            message={messages.join(hasHTMLMessage ? '<br />' : '\n')}
            shouldRenderMessageAsHTML={hasHTMLMessage}
            size={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
            style={[styles.mh4, styles.mt2, styles.mb2]}
        />
    );
}

export default MessageFix;
