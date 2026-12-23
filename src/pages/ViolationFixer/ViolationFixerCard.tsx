/**
 * One expense in the violation fixer: the to-do card for the expense, with a fix row for each kind of violation it has.
 */
import TodoCard from '@pages/TodoStack/TodoCard';

import CONST from '@src/CONST';

import type {ComponentRef} from 'react';
import type {LayoutChangeEvent, View} from 'react-native';

import noop from 'lodash/noop';
import React from 'react';

import type ViolationFixProps from './fixes/types';
import type {ViolationFix} from './getViolationFixes';
import type {ViolationFixerDraft} from './useSaveViolationFixerDraft';

import AmountFix from './fixes/AmountFix';
import AttendeesFix from './fixes/AttendeesFix';
import CategoryFix from './fixes/CategoryFix';
import DateFix from './fixes/DateFix';
import DescriptionFix from './fixes/DescriptionFix';
import DistanceRateFix from './fixes/DistanceRateFix';
import DraftToggleFix from './fixes/DraftToggleFix';
import DuplicateFix from './fixes/DuplicateFix';
import MessageFix from './fixes/MessageFix';
import ReceiptFix from './fixes/ReceiptFix';
import TagFix from './fixes/TagFix';
import TaxFix from './fixes/TaxFix';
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

    /** Called with the view around a fix's text field when the field gains focus, so the screen can scroll it above the keyboard */
    onInputFocus?: (inputContainer: ComponentRef<typeof View> | null) => void;
};

function ViolationFixRow(props: ViolationFixProps) {
    switch (props.fix.type) {
        case VIOLATION_FIX_TYPE.CATEGORY:
            return <CategoryFix {...props} />;
        case VIOLATION_FIX_TYPE.TAG:
            return <TagFix {...props} />;
        case VIOLATION_FIX_TYPE.TAX:
            return <TaxFix {...props} />;
        case VIOLATION_FIX_TYPE.DISTANCE_RATE:
            return <DistanceRateFix {...props} />;
        case VIOLATION_FIX_TYPE.DESCRIPTION:
            return <DescriptionFix {...props} />;
        case VIOLATION_FIX_TYPE.DATE:
        case VIOLATION_FIX_TYPE.SCANNED_DATE:
            return <DateFix {...props} />;
        case VIOLATION_FIX_TYPE.AMOUNT:
        case VIOLATION_FIX_TYPE.SCANNED_AMOUNT:
            return <AmountFix {...props} />;
        case VIOLATION_FIX_TYPE.ATTENDEES:
            return <AttendeesFix {...props} />;
        case VIOLATION_FIX_TYPE.RECEIPT:
            return <ReceiptFix {...props} />;
        case VIOLATION_FIX_TYPE.DUPLICATE:
            return <DuplicateFix {...props} />;
        case VIOLATION_FIX_TYPE.MARK_AS_CASH:
            return (
                <DraftToggleFix
                    {...props}
                    draftKey="shouldMarkAsCash"
                    labelTranslationKey="iou.markAsCash"
                    isLoading={false}
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.MARK_AS_CASH}
                />
            );
        case VIOLATION_FIX_TYPE.REMOVE_HOLD:
            return (
                <DraftToggleFix
                    {...props}
                    draftKey="shouldRemoveHold"
                    labelTranslationKey="iou.unhold"
                    isLoading={props.data.isHoldActionLoading}
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.REMOVE_HOLD}
                />
            );
        default:
            return <MessageFix {...props} />;
    }
}

function getFixKey(fix: ViolationFix) {
    return `${fix.type}_${fix.tagListIndex ?? ''}`;
}

/** Reads its own expense, so it stays the same component as it moves from behind the top card to the top */
function ViolationFixerCard({transactionID, reportID, draft, onDraftChange, onLayout, onComposerFocusChange, onInputFocus}: ViolationFixerCardProps) {
    const data = useViolationFixerCardData(transactionID, reportID);
    // The summary shows the expense as Next will save it, with the amount and merchant a picked distance rate gives.
    const summaryTransaction = useTransactionWithDraft(data, draft);

    return (
        <TodoCard
            data={data}
            summaryTransaction={summaryTransaction}
            canAttachReceipt={data.canEditReceipt}
            isPreview={!onDraftChange}
            onLayout={onLayout}
            onComposerFocusChange={onComposerFocusChange}
            openExpenseSentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.OPEN_EXPENSE}
            receiptPlaceholderSentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.RECEIPT_PLACEHOLDER}
            togglePreviousCommentsSentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.TOGGLE_PREVIOUS_COMMENTS}
        >
            {data.fixes.map((fix) => (
                <ViolationFixRow
                    key={getFixKey(fix)}
                    fix={fix}
                    data={data}
                    draft={draft}
                    onDraftChange={onDraftChange ?? noop}
                    onInputFocus={onInputFocus ?? noop}
                />
            ))}
        </TodoCard>
    );
}

export default ViolationFixerCard;
