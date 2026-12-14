import type {ExpenseReportListItemType} from '@components/Search/SearchList/ListItem/types';
import type {SearchColumnType} from '@components/Search/types';

import type {Report, ReportAction} from '@src/types/onyx';

import type {ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

type ExpenseReportListItemRowNarrowProps = {
    item: ExpenseReportListItemType;
    canSelectMultiple?: boolean;
    onCheckboxPress?: (shiftKey?: boolean) => void;
    isSelectAllChecked?: boolean;
    isIndeterminate?: boolean;
    isDisabledCheckbox?: boolean;
};

type ExpenseReportListItemRowWideProps = ExpenseReportListItemRowNarrowProps & {
    reportActions?: ReportAction[];
    isActionLoading?: boolean;
    onButtonPress?: () => void | Promise<void>;
    chatReport?: OnyxEntry<Report>;
    shouldDisableActionPointerEvents?: boolean;
    columns?: SearchColumnType[];
    shouldShowMarkAsDoneCopy: boolean;

    /** The style that pads the row vertically. The checkbox's click area reaches through that padding */
    rowPaddingStyle?: ViewStyle;
};

type ExpenseReportListItemRowProps = ExpenseReportListItemRowWideProps;

export type {ExpenseReportListItemRowProps, ExpenseReportListItemRowNarrowProps, ExpenseReportListItemRowWideProps};
