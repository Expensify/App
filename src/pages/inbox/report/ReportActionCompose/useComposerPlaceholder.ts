/**
 * The hint a report's composer shows in its empty input. Expense threads and reports nudge users towards Concierge AI with
 * one of a few prompts, a Concierge DM has its own set, and every other report says "Write something...".
 */
import useIsConciergeInboxDM from '@hooks/useIsConciergeInboxDM';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {canUserPerformWriteAction, chatIncludesConcierge, isMoneyRequestReport, isReportTransactionThread} from '@libs/ReportUtils';

import {isBlockedFromConcierge} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {TupleToUnion} from 'type-fest';

import {useIsFocused} from '@react-navigation/native';
import {useState} from 'react';

import useConciergeComposerPlaceholder from './useConciergeComposerPlaceholder';

const AI_PLACEHOLDER_KEYS = ['reportActionCompose.askConciergeToUpdate', 'reportActionCompose.askConciergeToCorrect', 'reportActionCompose.askConciergeForHelp'] as const;

type AIPlaceholderKey = TupleToUnion<typeof AI_PLACEHOLDER_KEYS>;

/** Picks one of the AI prompts from the report's ID, so every composer drawn for the same report shows the same prompt */
function getAIPlaceholderKeyForReport(reportID: string): AIPlaceholderKey {
    let sum = 0;
    for (const character of reportID) {
        sum += character.charCodeAt(0);
    }
    return AI_PLACEHOLDER_KEYS[sum % AI_PLACEHOLDER_KEYS.length];
}

/**
 * Returns the composer hint for the report, or undefined while the report ID isn't known yet.
 * `aiPlaceholderKey` picks the AI prompt where the report shows one; without it the composer picks one at random when it mounts.
 */
function useComposerPlaceholder(reportID: string | undefined, aiPlaceholderKey?: AIPlaceholderKey): string | undefined {
    const {translate, preferredLocale} = useLocalize();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const [blockedFromConcierge] = useOnyx(ONYXKEYS.NVP_BLOCKED_FROM_CONCIERGE);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const isConciergeInboxDM = useIsConciergeInboxDM(reportID);
    const isScreenFocused = useIsFocused();
    const askConciergePlaceholderKey = useConciergeComposerPlaceholder(isConciergeInboxDM, isScreenFocused);
    const [randomAIPlaceholderKey] = useState(() => AI_PLACEHOLDER_KEYS[Math.floor(Math.random() * AI_PLACEHOLDER_KEYS.length)]);

    if (!reportID) {
        return undefined;
    }
    if (chatIncludesConcierge({participants: report?.participants}) && isBlockedFromConcierge(blockedFromConcierge)) {
        return translate('reportActionCompose.blockedFromConcierge');
    }
    if (isConciergeInboxDM) {
        return translate(askConciergePlaceholderKey);
    }
    const isExpenseRelatedReport = isReportTransactionThread(report) || isMoneyRequestReport(report);
    const isEnglishLocale = (preferredLocale ?? CONST.LOCALES.DEFAULT) === CONST.LOCALES.EN;
    if (isExpenseRelatedReport && !!canUserPerformWriteAction(report, isReportArchived) && isEnglishLocale) {
        return translate(aiPlaceholderKey ?? randomAIPlaceholderKey);
    }
    return translate('reportActionCompose.writeSomething');
}

export default useComposerPlaceholder;
export {getAIPlaceholderKeyForReport};
export type {AIPlaceholderKey};
