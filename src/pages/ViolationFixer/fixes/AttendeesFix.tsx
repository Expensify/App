import AttendeePickerModal from '@components/AttendeePicker/AttendeePickerModal';
import DropdownField from '@components/DropdownField';
import FSClassView from '@components/FSClassView';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';
import {SELECTION_LIST_POPOVER_HEADER_HEIGHT} from '@components/SelectionListPopoverHeader';
import UserPills from '@components/UserPills';

import useLocalize from '@hooks/useLocalize';
import {usePersonalDetailsForLogins} from '@hooks/usePersonalDetails';
import useReportOwnerAsAttendee from '@hooks/useReportOwnerAsAttendee';

import {enrichAndSortAttendees, getAttendeeLogins} from '@libs/AttendeeUtils';
import {getAmount, getAttendees, getAttendeesListDisplayString, getCurrency} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import type {Transaction, TransactionViolation} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';

import React, {useState} from 'react';

import type ViolationFixProps from './types';

import useViolationMessages from './useViolationMessages';

/**
 * Whether the expense, split across the picked attendees, is within a per-person limit violation's limit. The server
 * sets the limit in the workspace's currency, so for an expense in another currency the pick counts as the fix.
 */
function isWithinPerPersonLimit(violation: TransactionViolation, transaction: Transaction | undefined, attendees: Attendee[]): boolean {
    const limit = violation.data?.amount;
    if (limit === undefined || violation.data?.currency !== getCurrency(transaction)) {
        return true;
    }
    return Math.abs(getAmount(transaction)) / attendees.length <= limit;
}

/**
 * The attendees row on a violation fixer card, for missing attendees or a per-person limit. It shows the attendees as
 * pills with their avatars, as the create expense form does. The picked attendees wait in the draft until Next.
 */
function AttendeesFix({fix, data, draft, onDraftChange}: ViolationFixProps) {
    const {translate, formatPhoneNumber, localeCompare} = useLocalize();
    const messages = useViolationMessages(fix.violations, data);
    const reportOwnerAsAttendee = useReportOwnerAsAttendee(data.transaction);
    const attendees = draft.attendees ?? getAttendees(data.transaction);
    // As on the full expense, the list for an expense without attendees starts with its owner picked.
    const initialAttendees = draft.attendees ?? getAttendees(data.transaction, reportOwnerAsAttendee);
    // The selection being picked, dropped unless the user applies it.
    const [pickedAttendees, setPickedAttendees] = useState<Attendee[]>();
    const [attendeePersonalDetails] = usePersonalDetailsForLogins(getAttendeeLogins(attendees));
    const sortedAttendees = enrichAndSortAttendees(attendees, attendeePersonalDetails, localeCompare) ?? [];
    const attendeeNames = getAttendeesListDisplayString(attendees, formatPhoneNumber, localeCompare);
    const draftAttendees = draft.attendees;
    const isFixed =
        !!draftAttendees &&
        fix.violations.every((violation) => violation.name !== CONST.VIOLATIONS.OVER_LIMIT_ATTENDEE || isWithinPerPersonLimit(violation, data.transaction, draftAttendees));

    return (
        <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
            <ExpenseFieldContainer>
                <DropdownField
                    name={translate('iou.attendees')}
                    valueComponent={
                        sortedAttendees.length > 0 ? (
                            <UserPills
                                users={sortedAttendees.map((attendee) => ({
                                    avatar: attendee.avatarUrl,
                                    displayName: attendee.displayName ?? attendee.email ?? '',
                                    accountID: attendee.accountID,
                                    email: attendee.email,
                                }))}
                            />
                        ) : undefined
                    }
                    hasValueComponent={sortedAttendees.length > 0}
                    accessibilityLabel={`${translate('iou.attendees')}, ${attendeeNames}`}
                    errorText={isFixed ? undefined : messages.join('\n')}
                    errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                    shouldOpenInDropdown
                    listHeaderHeight={SELECTION_LIST_POPOVER_HEADER_HEIGHT}
                    renderDropdown={({onClose, ...popoverProps}) => (
                        <AttendeePickerModal
                            {...popoverProps}
                            onClose={() => {
                                setPickedAttendees(undefined);
                                onClose();
                            }}
                            shouldShowHeader
                            attendees={pickedAttendees ?? initialAttendees}
                            onAttendeesChanged={setPickedAttendees}
                            onApply={() => {
                                if (pickedAttendees && pickedAttendees.length > 0) {
                                    onDraftChange({attendees: pickedAttendees});
                                }
                                setPickedAttendees(undefined);
                                onClose();
                            }}
                            iouType={CONST.IOU.TYPE.SUBMIT}
                        />
                    )}
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.ATTENDEES_FIELD}
                />
            </ExpenseFieldContainer>
        </FSClassView>
    );
}

export default AttendeesFix;
