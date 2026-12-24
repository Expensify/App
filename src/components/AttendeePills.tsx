/**
 * Attendees as the avatar pills the expense form's attendees row shows, for a row that holds attendees that aren't saved
 * yet, such as a bulk edit or a violation fix waiting for Next. Names and avatars come from the live personal details.
 */
import useLocalize from '@hooks/useLocalize';
import {usePersonalDetailsForLogins} from '@hooks/usePersonalDetails';

import {enrichAndSortAttendees, getAttendeeLogins} from '@libs/AttendeeUtils';

import type {Attendee} from '@src/types/onyx/IOU';

import React from 'react';

import UserPills from './UserPills';

type AttendeePillsProps = {
    attendees: Attendee[];
};

function AttendeePills({attendees}: AttendeePillsProps) {
    const {localeCompare} = useLocalize();
    const attendeeLogins = getAttendeeLogins(attendees);
    const [attendeePersonalDetails] = usePersonalDetailsForLogins(attendeeLogins);

    // A draft only stores what was picked, so names and avatars are filled in from the live personal details.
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

export default AttendeePills;
