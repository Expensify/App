import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';

import {getDescription} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';

import React, {useRef} from 'react';
import {View} from 'react-native';

import type ViolationFixProps from './types';

import useViolationMessages from './useViolationMessages';

/** The description field on a violation fixer card, for an expense whose policy requires one. */
function DescriptionFix({fix, data, draft, onDraftChange, onInputFocus}: ViolationFixProps) {
    const {translate} = useLocalize();
    const inputContainerRef = useRef<ComponentRef<typeof View>>(null);
    const messages = useViolationMessages(fix.violations, data);
    const description = draft.comment ?? getDescription(data.transaction);

    return (
        <ExpenseFieldContainer>
            <View ref={inputContainerRef}>
                <TextInput
                    value={description}
                    onChangeText={(comment) => onDraftChange({comment})}
                    label={translate('common.description')}
                    accessibilityLabel={translate('common.description')}
                    errorText={description.trim() ? undefined : messages.join('\n')}
                    errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                    autoGrowHeight
                    maxAutoGrowHeight={variables.textInputAutoGrowMaxHeight}
                    type="markdown"
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.DESCRIPTION_FIELD}
                    onFocus={() => onInputFocus(inputContainerRef.current)}
                />
            </View>
        </ExpenseFieldContainer>
    );
}

export default DescriptionFix;
