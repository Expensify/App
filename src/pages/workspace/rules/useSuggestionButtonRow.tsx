/**
 * Puts a green button beside the submit button of a rule form when Concierge suggests something other than the rule as
 * written. The submit button turns neutral, so that the suggestion is the suggested action.
 */
import Button from '@components/Button';

import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

type SuggestionButtonRow = {
    /** Whether the form's submit button has the neutral color */
    isSubmitButtonNeutral: boolean;

    /** The style of the view around the submit button and the suggestion button */
    containerStyles?: StyleProp<ViewStyle>;

    /** The style of the submit button */
    submitButtonStyles?: StyleProp<ViewStyle>;

    /** The suggestion button, for the form's footer */
    footerContent: ReactNode;
};

type SuggestionButton = {
    text: string;

    /** Whether the button needs a connection */
    shouldDisableOffline: boolean;

    sentryLabel: SentryLabel;

    onPress: () => void;
};

/** Returns the row for the suggestion button, or the plain submit button when there is no suggestion */
function useSuggestionButton(button: SuggestionButton | undefined): SuggestionButtonRow {
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();

    if (!button) {
        return {isSubmitButtonNeutral: false, footerContent: null};
    }

    return {
        isSubmitButtonNeutral: true,

        // The buttons share a row and wrap to two rows when a translated label does not fit beside the other one
        containerStyles: [styles.flexRow, styles.flexWrap, styles.gap2],

        // The form puts a bottom margin on the submit button when the footer follows it. Side by side, the buttons must line up.
        submitButtonStyles: [styles.flexGrow1, styles.flexBasisAuto, styles.mb0],
        footerContent: (
            <Button
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.LARGE}
                onPress={button.onPress}
                isDisabled={button.shouldDisableOffline && isOffline}
                style={[styles.flexGrow1, styles.flexBasisAuto]}
                sentryLabel={button.sentryLabel}
            >
                <Button.Text>{button.text}</Button.Text>
            </Button>
        ),
    };
}

/** Returns the row for the Use suggestion button of a refusal that suggests a prompt */
function useSuggestionButtonRow(suggestedPrompt: string | undefined, onUseSuggestion: (suggestedPrompt: string) => void): SuggestionButtonRow {
    const {translate} = useLocalize();
    return useSuggestionButton(
        suggestedPrompt
            ? {
                  text: translate('workspace.rules.newRule.impossible.useSuggestion'),
                  // This button sends GenerateRule, which needs a connection
                  shouldDisableOffline: true,
                  sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.DESCRIBE_RULE_TRY_SUGGESTION,
                  onPress: () => onUseSuggestion(suggestedPrompt),
              }
            : undefined,
    );
}

export default useSuggestionButtonRow;
export {useSuggestionButton};
