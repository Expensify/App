/**
 * Model of a single recent search
 */
type RecentSearchItem = {
    /** Query string for the recent search */
    query: string;

    timestamp: string;
};

// eslint-disable-next-line hosted/prefer-default-export
export type {RecentSearchItem};
