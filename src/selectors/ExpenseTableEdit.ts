import type {ExpenseTableEdit} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

/** recentSearchHash of the search an active edit session belongs to, or undefined when none is active */
const startedQueryHashSelector = (tableEdit: OnyxEntry<ExpenseTableEdit>) => (tableEdit?.isActive ? tableEdit.queryHash : undefined);

export default startedQueryHashSelector;
