/**
 * A violation fixer row whose fix is one action on the expense, such as marking a card match as cash or removing a
 * hold. The button only marks the action in the draft, and Next carries it out.
 */
import Button from '@components/Button';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';
import {View} from 'react-native';

import type ViolationFixProps from './types';

import useViolationMessages from './useViolationMessages';
import ViolationMessageList from './ViolationMessageList';

type DraftToggleFixProps = ViolationFixProps &
    WithRequiredSentryLabel & {
        /** The draft flag the button turns on and off */
        draftKey: 'shouldMarkAsCash' | 'shouldRemoveHold';

        /** The button's label */
        labelTranslationKey: TranslationPaths;
    };

function DraftToggleFix({fix, data, draft, onDraftChange, draftKey, labelTranslationKey, sentryLabel}: DraftToggleFixProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    // Worded for the mark-as-cash button, which changes only the card match's message.
    const messages = useViolationMessages(fix.violations, data, true);
    const isSelected = !!draft[draftKey];

    return (
        <View>
            <ViolationMessageList messages={messages} />
            <View style={[styles.flexRow, styles.mh4, styles.mb2]}>
                <Button
                    size={CONST.BUTTON_SIZE.SMALL}
                    variant={isSelected ? CONST.BUTTON_VARIANT.SUCCESS : undefined}
                    onPress={() => onDraftChange({[draftKey]: !isSelected})}
                    accessibilityState={{selected: isSelected}}
                    sentryLabel={sentryLabel}
                >
                    <Button.Text>{translate(labelTranslationKey)}</Button.Text>
                </Button>
            </View>
        </View>
    );
}

export default DraftToggleFix;
