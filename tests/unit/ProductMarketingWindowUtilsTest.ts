import {getActiveProductMarketingAnnouncement, isProductMarketingAnnouncementDismissed} from '@libs/ProductMarketingWindowUtils';

const activeAnnouncement = getActiveProductMarketingAnnouncement(true);
if (!activeAnnouncement) {
    throw new Error('These tests require an active admin announcement.');
}

const OLDER_UPDATE_KEY = 'productUpdateOctober2026';
// A key a future release will add that this client has never heard of, which marks the client as stale.
const UNKNOWN_UPDATE_KEY = 'productUpdateJanuary2027';

describe('ProductMarketingWindowUtils', () => {
    it('excludes non-admins from the active campaign', () => {
        // Given a user without an active admin workspace
        const isAdmin = false;

        // When resolving their marketing announcement
        const announcement = getActiveProductMarketingAnnouncement(isAdmin);

        // Then no older member announcement is used as a fallback
        expect(announcement).toBeNull();
    });

    describe('isProductMarketingAnnouncementDismissed', () => {
        it('returns false when there is no announcement', () => {
            expect(isProductMarketingAnnouncementDismissed(null, activeAnnouncement.updateKey)).toBe(false);
        });

        it('returns false when no update was dismissed yet', () => {
            expect(isProductMarketingAnnouncementDismissed(activeAnnouncement, undefined)).toBe(false);
            expect(isProductMarketingAnnouncementDismissed(activeAnnouncement, '')).toBe(false);
        });

        it('returns true when the active update key matches the last dismissed key', () => {
            expect(isProductMarketingAnnouncementDismissed(activeAnnouncement, activeAnnouncement.updateKey)).toBe(true);
        });

        it('returns false when the last dismissed key belongs to an older update', () => {
            expect(isProductMarketingAnnouncementDismissed(activeAnnouncement, OLDER_UPDATE_KEY)).toBe(false);
        });

        it('returns true when the last dismissed key is unknown to this client', () => {
            expect(isProductMarketingAnnouncementDismissed(activeAnnouncement, UNKNOWN_UPDATE_KEY)).toBe(true);
        });
    });
});
