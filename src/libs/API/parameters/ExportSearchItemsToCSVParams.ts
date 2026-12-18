import type {SearchQueryString} from '@components/Search/types';

import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type ExportSearchItemsToCSVParams = {
    jsonQuery: SearchQueryString;
    reportIDList: string[];
    transactionIDList: string[];
    excludedTransactionIDList?: string[];
    isBasicExport: boolean;
    exportColumnLabels: string;
    exportName: string;
    isGroupExport?: boolean;
    isGroupsOnly?: boolean;

    /** The violation names the search's own `violation:` filter allows, for a violation group export that also has expenses selected on their own */
    searchViolationNameList?: string[];

    /** Set to run the strict Expensify Card settlement export, using `entryIDs`/`feedCountry`/`policyID` instead of the query scope */
    exportMode?: ValueOf<typeof CONST.EXPORT_MODE>;

    /** The settlement entry IDs to export when `exportMode` is the Expensify Card settlements mode */
    entryIDs?: number[];

    /** The country of the feed the settlements belong to, scoping the settlement export */
    feedCountry?: string;

    /** The workspace to scope the settlement export to, omitted to export the whole settlement */
    policyID?: string;
};

export default ExportSearchItemsToCSVParams;
