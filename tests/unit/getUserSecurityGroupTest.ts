import getUserSecurityGroup from '@libs/getUserSecurityGroup';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SecurityGroup} from '@src/types/onyx';
import type {DomainSecurityGroupMembership} from '@src/types/onyx/SecurityGroup';

const EMAIL = 'employee@example.com';
const DOMAIN = 'example.com';
const GROUP_ID = '123456';
const OWNER_ACCOUNT_ID = 42;

const group: SecurityGroup = {enableRestrictedPolicyCreation: true, enableRestrictedPrimaryLogin: false};

const sharedNVPCollection = {[`${ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP}${GROUP_ID}_${OWNER_ACCOUNT_ID}`]: group};

describe('getUserSecurityGroup', () => {
    it('returns the sharedNVP group for the membership', () => {
        // Given a membership that carries the owner account ID
        const membership = {[DOMAIN]: {securityGroupID: GROUP_ID, ownerAccountID: OWNER_ACCOUNT_ID}};

        // When the group is resolved
        const securityGroup = getUserSecurityGroup(EMAIL, membership, sharedNVPCollection);

        // Then the sharedNVP group is returned
        expect(securityGroup).toBe(group);
    });

    it('returns undefined when the sharedNVP collection does not hold the group', () => {
        // Given a membership that carries the owner account ID
        const membership = {[DOMAIN]: {securityGroupID: GROUP_ID, ownerAccountID: OWNER_ACCOUNT_ID}};

        // When the sharedNVP collection is empty
        const securityGroup = getUserSecurityGroup(EMAIL, membership, {});

        // Then no group is returned
        expect(securityGroup).toBeUndefined();
    });

    it('returns undefined for a cached string membership', () => {
        // Given a membership cached before the backend sent the owner account ID, which is only the security group ID
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- simulates a string entry cached before the backend sent the object form, which the type no longer allows
        const membership = {[DOMAIN]: GROUP_ID} as unknown as Record<string, DomainSecurityGroupMembership>;

        // When the group is resolved
        const securityGroup = getUserSecurityGroup(EMAIL, membership, sharedNVPCollection);

        // Then no group is returned, since there is no owner account ID to build the sharedNVP key
        expect(securityGroup).toBeUndefined();
    });

    it('returns undefined when the user has no membership for their domain', () => {
        // Given a user with no membership for their domain
        // When the group is resolved
        const securityGroup = getUserSecurityGroup(EMAIL, {}, sharedNVPCollection);

        // Then no group is returned, even though the collection holds one
        expect(securityGroup).toBeUndefined();
    });

    it('returns undefined when there is no email', () => {
        // Given a membership but no email to take the domain from
        const membership = {[DOMAIN]: {securityGroupID: GROUP_ID, ownerAccountID: OWNER_ACCOUNT_ID}};

        // When the group is resolved
        const securityGroup = getUserSecurityGroup(undefined, membership, sharedNVPCollection);

        // Then no group is returned
        expect(securityGroup).toBeUndefined();
    });
});
