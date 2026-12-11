import {getActiveProductMarketingAnnouncement, isProductMarketingAnnouncementDismissed, isProductMarketingAnnouncementEligibleByAccountAge} from '@libs/ProductMarketingWindowUtils';
import type {ProductMarketingAnnouncement} from '@libs/ProductMarketingWindowUtils';

const activeAnnouncement = getActiveProductMarketingAnnouncement(true);
if (!activeAnnouncement) {
    throw new Error('These tests require an active admin announcement.');
}

// Format a Date as the `yyyy-MM-dd HH:mm:ss` UTC string the backend sends for first-sign-in and release times.
function toUTCMarker(date: Date): string {
    return date.toISOString().slice(0, 19).replace('T', ' ');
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

    describe('isProductMarketingAnnouncementEligibleByAccountAge', () => {
        it('hides the announcement while the first-sign-in marker is missing', () => {
            // Given an active announcement but no first-sign-in marker (undefined or empty)
            // When eligibility by account age is evaluated
            // Then it must hide, because account age can't be proven without the marker
            expect(isProductMarketingAnnouncementEligibleByAccountAge(activeAnnouncement, undefined)).toBe(false);
            expect(isProductMarketingAnnouncementEligibleByAccountAge(activeAnnouncement, '')).toBe(false);
        });

        it('hides the announcement while the first-sign-in marker is unparseable', () => {
            // Given a first-sign-in marker that is not a valid date
            // When eligibility by account age is evaluated
            // Then it must hide, because an unparseable marker can't prove the account is old enough
            expect(isProductMarketingAnnouncementEligibleByAccountAge(activeAnnouncement, 'not-a-date')).toBe(false);
        });

        it('hides the announcement when it was released before first sign-in', () => {
            // Given a first sign-in that happened after the announcement was released
            // When eligibility by account age is evaluated
            // Then it must hide, because the announcement predates the account and isn't relevant to it
            expect(isProductMarketingAnnouncementEligibleByAccountAge(activeAnnouncement, '2026-12-02 00:00:00')).toBe(false);
        });

        it('hides the announcement during the first seven days after sign-in', () => {
            // Given a recently released announcement whose first sign-in is only two days old, so the 168-hour gate is unmet
            const recentAnnouncement: ProductMarketingAnnouncement = {...activeAnnouncement, releasedAt: toUTCMarker(new Date(Date.now() - 24 * 60 * 60 * 1000))};
            const firstSignIn = toUTCMarker(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000));
            // When eligibility by account age is evaluated
            // Then it must hide, because new accounts are shielded from announcements for their first seven days
            expect(isProductMarketingAnnouncementEligibleByAccountAge(recentAnnouncement, firstSignIn)).toBe(false);
        });

        it('shows the announcement once both the release cutoff and the 168-hour gate have passed', () => {
            // Given a first sign-in that is before release and more than seven days ago, so both bounds are in the past
            // When eligibility by account age is evaluated
            // Then it must show, because the account is old enough and the announcement is newer than it
            expect(isProductMarketingAnnouncementEligibleByAccountAge(activeAnnouncement, '2026-09-01 00:00:00')).toBe(true);
        });
    });
});
