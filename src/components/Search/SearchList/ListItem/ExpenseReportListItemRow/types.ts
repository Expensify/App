import type {ExpenseReportRowDisplayItem} from '@components/Search/SearchList/ListItem/getExpenseReportRowDisplayValues';
import type {ExpenseReportListItemType} from '@components/Search/SearchList/ListItem/types';
import type {SearchColumnType} from '@components/Search/types';

import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

type ExpenseReportListItemRowNarrowProps = {
    /** Only what the narrow row shows, so a row built from a stored report (merge reports) fits without the search-only fields */
    item: ExpenseReportRowDisplayItem & Partial<Pick<ExpenseReportListItemType, 'reportName'>>;
    canSelectMultiple?: boolean;
    onCheckboxPress?: (shiftKey?: boolean) => void;
    isSelectAllChecked?: boolean;
    isIndeterminate?: boolean;
    isDisabledCheckbox?: boolean;
};

type ExpenseReportListItemRowWideProps = Omit<ExpenseReportListItemRowNarrowProps, 'item'> & {
    item: ExpenseReportListItemType;
    reportActions?: ReportAction[];
    isActionLoading?: boolean;
    onButtonPress?: () => void | Promise<void>;
    chatReport?: OnyxEntry<Report>;
    shouldDisableActionPointerEvents?: boolean;
    columns?: SearchColumnType[];
    shouldShowMarkAsDoneCopy: boolean;
};

type ExpenseReportListItemRowProps = ExpenseReportListItemRowWideProps;

export type {ExpenseReportListItemRowProps, ExpenseReportListItemRowNarrowProps, ExpenseReportListItemRowWideProps};
