import {isProductMarketingAnnouncementDismissed, isProductMarketingAnnouncementEligibleByAccountAge} from '@libs/ProductMarketingWindowUtils';
import type {ProductMarketingAnnouncement} from '@libs/ProductMarketingWindowUtils';

const activeAnnouncement: ProductMarketingAnnouncement = {
    updateKey: 'productUpdateOctober2026',
    visual: {type: 'illustration', name: 'Rules'},
    heading: 'productMarketingWindow.member.heading',
    body: 'productMarketingWindow.member.body',
    ctaLabel: 'common.learnMore',
    ctaUrl: 'https://help.expensify.com',
    releasedAt: '2026-10-01 00:00:00',
};

// Format a Date as the `yyyy-MM-dd HH:mm:ss` UTC string the backend sends for first-sign-in and release times.
function toUTCMarker(date: Date): string {
    return date.toISOString().slice(0, 19).replace('T', ' ');
}

const OLDER_UPDATE_KEY = 'productUpdateSeptember2026';
// A key a future release will add that this client has never heard of, which marks the client as stale.
const UNKNOWN_UPDATE_KEY = 'productUpdateNovember2026';

describe('ProductMarketingWindowUtils', () => {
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
            expect(isProductMarketingAnnouncementEligibleByAccountAge(activeAnnouncement, undefined)).toBe(false);
            expect(isProductMarketingAnnouncementEligibleByAccountAge(activeAnnouncement, '')).toBe(false);
        });

        it('hides the announcement while the first-sign-in marker is unparseable', () => {
            expect(isProductMarketingAnnouncementEligibleByAccountAge(activeAnnouncement, 'not-a-date')).toBe(false);
        });

        it('hides the announcement when it was released before first sign-in', () => {
            expect(isProductMarketingAnnouncementEligibleByAccountAge(activeAnnouncement, '2026-11-01 00:00:00')).toBe(false);
        });

        it('hides the announcement during the first seven days after sign-in', () => {
            // A recently released announcement whose first sign-in is only two days old, so the 168-hour gate is unmet.
            const recentAnnouncement: ProductMarketingAnnouncement = {...activeAnnouncement, releasedAt: toUTCMarker(new Date(Date.now() - 24 * 60 * 60 * 1000))};
            const firstSignIn = toUTCMarker(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000));
            expect(isProductMarketingAnnouncementEligibleByAccountAge(recentAnnouncement, firstSignIn)).toBe(false);
        });

        it('shows the announcement once both the release cutoff and the 168-hour gate have passed', () => {
            // First sign-in is before release and more than seven days ago, so both bounds are in the past.
            expect(isProductMarketingAnnouncementEligibleByAccountAge(activeAnnouncement, '2026-09-01 00:00:00')).toBe(true);
        });
    });
});
