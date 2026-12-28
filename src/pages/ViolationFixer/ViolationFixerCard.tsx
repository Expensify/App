/**
 * One expense in the violation fixer: the to-do card for the expense, with a fix row for each kind of violation it has.
 */
import TodoCard from '@pages/TodoStack/TodoCard';

import CONST from '@src/CONST';

import type {LayoutChangeEvent} from 'react-native';

import noop from 'lodash/noop';
import React from 'react';

import type ViolationFixProps from './fixes/types';
import type {ViolationFix} from './getViolationFixes';
import type {ViolationFixerDraft} from './useSaveViolationFixerDraft';

import CategoryFix from './fixes/CategoryFix';
import MessageFix from './fixes/MessageFix';
import {VIOLATION_FIX_TYPE} from './getViolationFixes';
import useTransactionWithDraft from './useTransactionWithDraft';
import useViolationFixerCardData from './useViolationFixerCardData';

type ViolationFixerCardProps = {
    transactionID: string;
    reportID: string;

    /** The card's unsaved edits */
    draft: ViolationFixerDraft;

    /** Merges an edit into the card's draft. The card behind the top one is a preview and doesn't take edits. */
    onDraftChange?: (changes: Partial<ViolationFixerDraft>) => void;

    onLayout?: (event: LayoutChangeEvent) => void;

    /** Called when the comment composer gains or loses focus, so the screen can keep it above the keyboard */
    onComposerFocusChange?: (isFocused: boolean) => void;
};

function ViolationFixRow(props: ViolationFixProps) {
    switch (props.fix.type) {
        case VIOLATION_FIX_TYPE.CATEGORY:
            return <CategoryFix {...props} />;
        default:
            return <MessageFix {...props} />;
    }
}

function getFixKey(fix: ViolationFix) {
    return `${fix.type}_${fix.tagListIndex ?? ''}`;
}

/** Reads its own expense, so it stays the same component as it moves from behind the top card to the top */
function ViolationFixerCard({transactionID, reportID, draft, onDraftChange, onLayout, onComposerFocusChange}: ViolationFixerCardProps) {
    const data = useViolationFixerCardData(transactionID, reportID);
    // The summary shows the expense as Next will save it.
    const summaryTransaction = useTransactionWithDraft(data, draft);

    return (
        <TodoCard
            data={data}
            summaryTransaction={summaryTransaction}
            isPreview={!onDraftChange}
            onLayout={onLayout}
            onComposerFocusChange={onComposerFocusChange}
            openExpenseSentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.OPEN_EXPENSE}
            togglePreviousCommentsSentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.TOGGLE_PREVIOUS_COMMENTS}
        >
            {data.fixes.map((fix) => (
                <ViolationFixRow
                    key={getFixKey(fix)}
                    fix={fix}
                    data={data}
                    draft={draft}
                    onDraftChange={onDraftChange ?? noop}
                />
            ))}
        </TodoCard>
    );
}

export default ViolationFixerCard;
