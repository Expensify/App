import getDomainMenuItems from '@pages/domain/getDomainMenuItems';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type DomainErrors from '@src/types/onyx/DomainErrors';
import type IconAsset from '@src/types/utils/IconAsset';

const domainAccountID = 123;
const adminAccountID = 1;
const mockIcon: IconAsset = () => null;
const icons = {
    User: mockIcon,
    UserShield: mockIcon,
    Users: mockIcon,
    UserLock: mockIcon,
};

describe('getDomainMenuItems', () => {
    it('preserves the Domain menu order, routes, and icons', () => {
        const items = getDomainMenuItems({domainAccountID, icons});

        expect(items.map((item) => item.translationKey)).toEqual(['domain.domainMembers', 'domain.domainAdmins', 'domain.groups.title', 'domain.saml']);
        expect(items.map((item) => item.route)).toEqual([
            ROUTES.DOMAIN_MEMBERS.getRoute(domainAccountID),
            ROUTES.DOMAIN_ADMINS.getRoute(domainAccountID),
            ROUTES.DOMAIN_GROUPS.getRoute(domainAccountID),
            ROUTES.DOMAIN_SAML.getRoute(domainAccountID),
        ]);
        expect(items.map((item) => item.icon)).toEqual([icons.User, icons.UserShield, icons.Users, icons.UserLock]);
        expect(items.map((item) => item.screenName)).toEqual([SCREENS.DOMAIN.MEMBERS, SCREENS.DOMAIN.ADMINS, SCREENS.DOMAIN.GROUPS, SCREENS.DOMAIN.SAML]);
        expect(items.every((item) => item.brickRoadIndicator === undefined)).toBe(true);
    });

    const securityGroupErrorKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}1` as const;
    const groupErrors: DomainErrors = {
        errors: {},
        [securityGroupErrorKey]: {errors: {groupError: 'Group error'}},
    };

    it.each([
        ['Members', {errors: {}, memberErrors: {member: {errors: {memberError: 'Member error'}}}}, 'domain.domainMembers'],
        ['Admins', {errors: {}, adminErrors: {[adminAccountID]: {errors: {adminError: 'Admin error'}}}}, 'domain.domainAdmins'],
        ['Groups', groupErrors, 'domain.groups.title'],
    ] satisfies Array<[string, DomainErrors, string]>)('preserves the %s error indicator', (_name, domainErrors, expectedTranslationKey) => {
        const items = getDomainMenuItems({domainAccountID, domainErrors, icons});

        expect(items.filter((item) => item.brickRoadIndicator === CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR).map((item) => item.translationKey)).toEqual([expectedTranslationKey]);
    });

    it('marks the Members section for a still-reviewable account merge denial failure', () => {
        // Given a domain whose only error is a failed denial on a request that is still reviewable
        const domainErrors: DomainErrors = {errors: {}, accountMergeRequestErrors: {merge1: {errors: {timestamp1: 'Denial failed'}}}};

        // When the menu is built with that request's ID supplied as reviewable
        const items = getDomainMenuItems({domainAccountID, domainErrors, reviewableMergeRequestIDs: ['merge1'], icons});

        // Then only the Members section is marked, so the domain-level red indicator has a section to drill into
        expect(items.filter((item) => item.brickRoadIndicator === CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR).map((item) => item.translationKey)).toEqual(['domain.domainMembers']);
    });

    it('does not mark the Members section for a denial whose request is no longer reviewable', () => {
        // Given a failed denial whose request another admin already resolved, so it is no longer reviewable
        const domainErrors: DomainErrors = {errors: {}, accountMergeRequestErrors: {merge1: {errors: {timestamp1: 'Denial failed'}}}};

        // When the menu is built with that request absent from the reviewable IDs
        const items = getDomainMenuItems({domainAccountID, domainErrors, reviewableMergeRequestIDs: [], icons});

        // Then no section is marked, so an error that can no longer be retried never points the admin at a row that is gone
        expect(items.every((item) => item.brickRoadIndicator === undefined)).toBe(true);
    });

    it('shows indicators on every erroring Domain section at once', () => {
        const domainErrors: DomainErrors = {
            ...groupErrors,
            memberErrors: {member: {errors: {memberError: 'Member error'}}},
            adminErrors: {[adminAccountID]: {errors: {adminError: 'Admin error'}}},
        };
        const items = getDomainMenuItems({domainAccountID, domainErrors, icons});

        expect(items.filter((item) => item.brickRoadIndicator === CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR).map((item) => item.translationKey)).toEqual([
            'domain.domainMembers',
            'domain.domainAdmins',
            'domain.groups.title',
        ]);
    });

    it('does not show an error indicator on the SAML item when another Domain item has errors', () => {
        const domainErrors: DomainErrors = {errors: {}, memberErrors: {member: {errors: {memberError: 'Member error'}}}};
        const items = getDomainMenuItems({domainAccountID, domainErrors, icons});

        expect(items.find((item) => item.translationKey === 'domain.saml')?.brickRoadIndicator).toBeUndefined();
    });

    it('shows an INFO indicator on the Admins item when there are pending adminship requests', () => {
        const items = getDomainMenuItems({domainAccountID, hasPendingAdminRequests: true, icons});

        expect(items.find((item) => item.translationKey === 'domain.domainAdmins')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.INFO);
    });

    it('shows an ERROR indicator on the Admins item when there are both admin errors and pending adminship requests', () => {
        const domainErrors: DomainErrors = {errors: {}, adminErrors: {[adminAccountID]: {errors: {adminError: 'Admin error'}}}};
        const items = getDomainMenuItems({domainAccountID, domainErrors, hasPendingAdminRequests: true, icons});

        expect(items.find((item) => item.translationKey === 'domain.domainAdmins')?.brickRoadIndicator).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it('shows no indicator on the Admins item when hasPendingAdminRequests is omitted', () => {
        const items = getDomainMenuItems({domainAccountID, icons});

        expect(items.find((item) => item.translationKey === 'domain.domainAdmins')?.brickRoadIndicator).toBeUndefined();
    });
});
