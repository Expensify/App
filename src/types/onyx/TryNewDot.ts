/**
 * HybridApp NVP
 */
type TryNewDot = {
    /**
     * Indicates whether the user is locked to NewApp in HybridApp only.
     */
    isLockedToNewApp?: boolean;

    /**
     * This key is mostly used on OldDot. In NewDot, we only use `completedHybridAppOnboarding` and `isLockedToNewDot`.
     */
    classicRedirect?: {
        /**
         * Indicates if transition from OldDot to NewDot should happen in HybridApp.
         */
        dismissed: boolean;
        /**
         * Timestamp of the last classic redirect action, in UTC. The backend writes it as a SQL datetime with no zone (`2026-12-01 08:00:00`, sometimes with `.000`)
         * and the Classic mobile app writes ISO 8601 (`2026-12-01T08:00:00.000Z`). Read it with `getDaysSinceClassicRedirectTimestamp`, because `new Date()`
         * reads the SQL format as local time on web and can return an invalid date on Hermes.
         */
        timestamp: string;

        /**
         * Indicates if explanation modal on NewDot was dismissed.
         */
        completedHybridAppOnboarding: boolean;

        /**
         * Indicates whether the user has access to the OldDot transition.
         */
        isLockedToNewDot?: boolean;

        /**
         * Array of dismissed reasons with timestamps.
         */
        dismissedReasons?: Array<{
            /** The reason for dismissal */
            reason: string;

            /** When the dismissal occurred, in UTC. Parse it with `toDate(timestamp, {timeZone: 'UTC'})`, not `new Date()`, which reads a zone-less datetime as local time. */
            timestamp: string;
        }>;
    };
    /**
     * This key is added when user is migrated from OldDot to NewDot with nudge migration as part of a cohort.
     */
    nudgeMigration?: {
        /** When the account was added to the nudge migration, in UTC. The App only checks that it is set, so it never parses it. */
        timestamp: string;
        cohort?: string;
    };
};

export default TryNewDot;
