import October2026AdminPromoImage from '@assets/images/october2026-admin-promo.png';
import October2026PromoImage from '@assets/images/october2026-promo.png';

import type {IllustrationName} from '@components/Icon/IllustrationLoader';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {SingleImageSource} from '@src/types/utils/ReactNativeCompat';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

type ProductMarketingAnnouncementVisual =
    | {
          type: 'image';
          source: SingleImageSource;
      }
    | {
          type: 'illustration';
          name: IllustrationName;
      };

type ProductMarketingAnnouncementUpdateKey = ValueOf<typeof CONST.MARKETING_WINDOW_UPDATE_KEYS>;

/** A single product marketing announcement, resolved for the user's role. All content is authored by marketing per release. */
type ProductMarketingAnnouncement = {
    /** Stable key for this product update. A later update must use a new key. */
    updateKey: ProductMarketingAnnouncementUpdateKey;

    /** Marketing-supplied product screenshot or fallback illustration shown at the top of the window. */
    visual: ProductMarketingAnnouncementVisual;

    /** Short, bolded heading describing the feature being promoted. */
    heading: TranslationPaths;

    /** 1–2 sentences describing the feature and its benefit. */
    body: TranslationPaths;

    /** Label of the primary CTA button. */
    ctaLabel: TranslationPaths;

    /** External page the primary CTA opens in a new tab. */
    ctaUrl: string;
};

/**
 * Returns the single active product marketing announcement for the user's role, or null when no window should be shown.
 * Only one announcement can be active at a time — there is no stacking or queueing. When the active
 * announcement is dismissed, nothing is shown until a later release replaces it with a new update key.
 * Admins (admin on at least one workspace) see the admin variant, everyone else sees the member variant. Both variants
 * share the same update key so dismissing one also dismisses the other if the user's role changes.
 */
function getActiveProductMarketingAnnouncement(isAdmin: boolean): ProductMarketingAnnouncement | null {
    if (!isAdmin) {
        return null;
    }
    return {
        updateKey: CONST.MARKETING_WINDOW_UPDATE_KEYS.PRODUCT_UPDATE_INSIGHTS,
        visual: {type: 'image', source: October2026AdminPromoImage},
        heading: 'productMarketingWindow.admin.heading',
        body: 'productMarketingWindow.admin.body',
        ctaLabel: 'common.tryItOut',
        ctaUrl: `${CONST.ACTIVE_EXPENSIFY_URL}/insights/spend`,
    };
}

function isProductMarketingAnnouncementDismissed(announcement: ProductMarketingAnnouncement | null, lastDismissedMarketingWindow: OnyxEntry<string>): boolean {
    const isAnnouncementDismissed = !!announcement && announcement.updateKey === lastDismissedMarketingWindow;
    const isStale = !!lastDismissedMarketingWindow && !(Object.values(CONST.MARKETING_WINDOW_UPDATE_KEYS) as string[]).includes(lastDismissedMarketingWindow);
    return isAnnouncementDismissed || isStale;
}

export {getActiveProductMarketingAnnouncement, isProductMarketingAnnouncementDismissed};
export type {ProductMarketingAnnouncement};
