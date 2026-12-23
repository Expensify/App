import FormHelpMessage from '@components/FormHelpMessage';

import useThemeStyles from '@hooks/useThemeStyles';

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
    return (
        <FormHelpMessage
            message={messages.join('\n')}
            size={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
            style={[styles.mh4, styles.mt2, styles.mb2]}
        />
    );
}

export default MessageFix;
