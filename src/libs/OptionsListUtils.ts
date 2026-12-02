/**
 * @format
 */

import type {OnyxCollection} from 'react-native-onyx';
import type {PersonalDetails} from '@types/onyx';

/**
 * Checks if a user is a member of a workspace, considering both primary and secondary logins.
 */
function isUserMemberOfWorkspace(login: string, workspaceMembers: OnyxCollection<PersonalDetails>): boolean {
    if (!login || !workspaceMembers) {
        return false;
    }
    const normalizedLogin = login.trim().toLowerCase();
    return Object.values(workspaceMembers).some((member) => {
        if (!member) {
            return false;
        }
        const memberLogin = member.login?.toLowerCase();
        const memberSecondaryLogins = member.secondaryLogins?.map((l) => l.toLowerCase()) ?? [];
        return memberLogin === normalizedLogin || memberSecondaryLogins.includes(normalizedLogin);
    });
}

export {
    isUserMemberOfWorkspace,
};
