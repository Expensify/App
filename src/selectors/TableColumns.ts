import type {TableColumns} from '@src/types/onyx';
import type {WorkspaceCustomColumnsTableID} from '@src/types/onyx/TableColumns';

import type {OnyxEntry} from 'react-native-onyx';

/** Narrowed to one table, so saving another table's columns doesn't re-render this one. */
const tableColumnsSelector = (tableID: WorkspaceCustomColumnsTableID) => (tableColumns: OnyxEntry<TableColumns>) => tableColumns?.[tableID];

// eslint-disable-next-line import/prefer-default-export -- additional selectors may be added here
export {tableColumnsSelector};
