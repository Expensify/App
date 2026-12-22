import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {getCategoryDescriptionHint} from '@libs/CategoryUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getInlineDescriptionErrorMessage} from '@libs/isValidMoneyRequestDescription';
import Parser from '@libs/Parser';
import {arePolicyRulesEnabled} from '@libs/PolicyUtils';
import {getCategory, getDescription} from '@libs/TransactionUtils';

import {getDraftDescription} from '@pages/ViolationFixer/useSaveViolationFixerDraft';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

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
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(data.policy?.id)}`);
    // A category that requires a description says what to write, as on the full expense. It follows a category picked on the card.
    const hint = getCategoryDescriptionHint(policyCategories, draft.category ?? getCategory(data.transaction), arePolicyRulesEnabled(data.policy, policyCategories));
    // The saved description is HTML, so it is edited as markdown, as on the full expense.
    const description = draft.comment ?? Parser.htmlToMarkdown(getDescription(data.transaction));
    const draftDescription = getDraftDescription(draft);
    const inputError = draftDescription ? getInlineDescriptionErrorMessage(translate, draftDescription) : undefined;

    return (
        <ExpenseFieldContainer>
            <View ref={inputContainerRef}>
                <TextInput
                    value={description}
                    onChangeText={(comment) => onDraftChange({comment})}
                    label={translate('common.description')}
                    accessibilityLabel={translate('common.description')}
                    errorText={inputError ?? (description.trim() ? undefined : messages.join('\n'))}
                    errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                    hint={hint}
                    shouldRenderHintAsHTML={!!hint}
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
