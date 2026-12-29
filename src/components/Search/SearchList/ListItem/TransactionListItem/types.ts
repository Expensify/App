import type {TransactionListItemType} from '@components/Search/SearchList/ListItem/types';
import type {SearchColumnType} from '@components/Search/types';
import type {ListItemFocusEventHandler} from '@components/SelectionList/ListItem/types';

import type {ModifiedMouseEvent} from '@libs/Navigation/helpers/openInternalRouteInNewTab';

import type {CardList, Policy, PolicyCategories, PolicyTagLists, Report, ReportAction, TransactionViolation} from '@src/types/onyx';

type TransactionListItemSharedProps = {
    item: TransactionListItemType;
    isDeletedTransaction: boolean;
    isFocused?: boolean;
    showTooltip: boolean;
    isDisabled?: boolean | null;
    canSelectMultiple?: boolean;
    onSelectRow: (item: TransactionListItemType, shouldSetOptimisticPreviewData?: boolean, event?: ModifiedMouseEvent) => void;
    onCheckboxPress?: (item: TransactionListItemType, itemTransactions?: TransactionListItemType[], shiftKey?: boolean) => void;
    onFocus?: ListItemFocusEventHandler;
    onLongPressRow?: (item: TransactionListItemType) => void;
    shouldSyncFocus?: boolean;
    columns?: SearchColumnType[];
    isLoading?: boolean;
    isActionLoading?: boolean;
    isLastItem?: boolean;
    transactionViolations: TransactionViolation[];
    handleActionButtonPress: (event?: ModifiedMouseEvent) => void | Promise<void>;
    shouldDisableActionPointerEvents?: boolean;
    reportActions: ReportAction[];
    policyCategories?: PolicyCategories;
    policyTagLists?: PolicyTagLists;
    rowPolicy?: Policy;
    nonPersonalAndWorkspaceCards?: CardList;
    isAttendeesEnabledForMovingPolicy?: boolean;
    chatReport?: Report;
};

type TransactionListItemWideProps = TransactionListItemSharedProps & {
    currentSearchHash?: number;
};

type TransactionListItemNarrowProps = TransactionListItemSharedProps & {
    isFirstItem?: boolean;
};

export type {TransactionListItemWideProps, TransactionListItemNarrowProps};
