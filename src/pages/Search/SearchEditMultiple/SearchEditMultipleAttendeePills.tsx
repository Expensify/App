/**
 * The attendees the bulk edit draft holds, as the avatar pills the expense form's attendees row shows, so the
 * attendees row on Edit multiple matches every other attendees row in the new field style.
 */
import UserPills from '@components/UserPills';

import useLocalize from '@hooks/useLocalize';
import {usePersonalDetailsForLogins} from '@hooks/usePersonalDetails';

import {enrichAndSortAttendees, getAttendeeLogins} from '@libs/AttendeeUtils';

import type {Attendee} from '@src/types/onyx/IOU';

import React from 'react';

type SearchEditMultipleAttendeePillsProps = {
    /** Attendees the bulk edit draft holds */
    attendees: Attendee[];
};

function SearchEditMultipleAttendeePills({attendees}: SearchEditMultipleAttendeePillsProps) {
    const {localeCompare} = useLocalize();
    const attendeeLogins = getAttendeeLogins(attendees);
    const [attendeePersonalDetails] = usePersonalDetailsForLogins(attendeeLogins);

    // The draft only stores what was picked, so names and avatars are filled in from the live personal details.
    const enrichedAttendees = enrichAndSortAttendees(attendees, attendeePersonalDetails, localeCompare) ?? [];

    return (
        <UserPills
            users={enrichedAttendees.map((attendee) => ({
                avatar: attendee.avatarUrl,
                displayName: attendee.displayName ?? attendee.email ?? '',
                accountID: attendee.accountID,
                email: attendee.email,
            }))}
        />
    );
}

export default SearchEditMultipleAttendeePills;
