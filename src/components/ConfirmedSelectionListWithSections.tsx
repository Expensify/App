/** Owns confirmation drafts separately from the cached option builders. */

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import type {SelectionDraftSaveResult} from '@hooks/useAccountingSelectionDraft';

import React from 'react';

import type {ListItem, SelectionListWithSectionsProps} from './SelectionList/types';

import SelectionListWithSections from './SelectionList/SelectionListWithSections';

type ConfirmedSelectionListWithSectionsProps<T extends ListItem> = Omit<SelectionListWithSectionsProps<T>, 'onSelectRow'> & {
    allData: T[];
    onSave: (row: T) => SelectionDraftSaveResult | Promise<SelectionDraftSaveResult>;
    isSelectionChanged?: (row: T) => boolean;
};

function ConfirmedSelectionListWithSections<T extends ListItem>({allData, onSave, isSelectionChanged, sections, ...props}: ConfirmedSelectionListWithSectionsProps<T>) {
    const draft = useAccountingSelectionDraft(allData, onSave, allData, isSelectionChanged);
    const selectedKeys = new Set(draft.data.filter((row) => row.isSelected).map((row) => row.keyForList));
    return (
        <SelectionListWithSections<T>
            {...props}
            sections={sections.map((section) => ({...section, data: section.data.map((row) => ({...row, isSelected: selectedKeys.has(row.keyForList)}))}))}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
        />
    );
}

export default ConfirmedSelectionListWithSections;
