import type {SearchQueryString} from '@components/Search/types';

type ExportSearchWithTemplateParams = {
    templateName: string;
    templateType: string;
    jsonQuery: SearchQueryString;
    reportIDList: string[];
    transactionIDList: string[];

    /** Expenses the query matches that are left out of the export, such as rows unchecked inside a group checked through its header */
    excludedTransactionIDList?: string[];
    policyID: string | undefined;
    exportName: string;
};

export default ExportSearchWithTemplateParams;
