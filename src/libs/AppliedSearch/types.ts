/** A complete applied search, distinct from a panel's editable draft. */
type AppliedSearchQuery = {
    q: string;
    rawQuery?: string;
    searchKey?: string;
};

type AppliedSearchCommit = AppliedSearchQuery & {
    scope: string;
    revision: number;
    isDeleted?: boolean;
};

type AppliedSearchResult = {
    status: 'applied' | 'failed' | 'superseded';
    isCurrent: () => boolean;
};

export type {AppliedSearchQuery, AppliedSearchCommit, AppliedSearchResult};
