const FLAT_NAV = {
    SECTION: {
        EXPENSES: 'expenses',
        REPORTS: 'reports',
        BILLS: 'bills',
        INVOICES: 'invoices',
        ACCOUNTING: 'accounting',
        TRAVEL: 'travel',
        SAVED: 'saved',
    },
    ACCOUNTING_SUBTAB: {
        MONTH_END_CLOSE: 'monthEndClose',
        EXCEPTIONS: 'exceptions',
        AUDIT: 'audit',
    },
    ITEM_TYPE: {
        CANNED_SEARCH: 'cannedSearch',
        SAVED_SEARCH: 'savedSearch',
    },
} as const;

export default FLAT_NAV;
