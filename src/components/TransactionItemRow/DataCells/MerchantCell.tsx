import React from 'react';

import type {InlineMerchantOrDescriptionCellProps} from './InlineMerchantOrDescriptionCell';

import DraftMerchantOrDescriptionCell from './DraftMerchantOrDescriptionCell';
import InlineMerchantOrDescriptionCell from './InlineMerchantOrDescriptionCell';

type MerchantOrDescriptionCellProps = InlineMerchantOrDescriptionCellProps & {
    /** Set while the table is in edit mode, so the cell drafts its edit under this expense instead of saving it */
    draftTransactionID?: string;
};

function MerchantOrDescriptionCell({merchantOrDescription, shouldShowTooltip, shouldUseNarrowLayout, isDescription, canEdit, onSave, draftTransactionID}: MerchantOrDescriptionCellProps) {
    // Edit mode only opens the cells that could be edited inline. The rest stay read-only.
    if (draftTransactionID && canEdit && onSave) {
        return (
            <DraftMerchantOrDescriptionCell
                // The list recycles rows for other expenses, and the cell's typed text and focus state must not follow along.
                key={draftTransactionID}
                merchantOrDescription={merchantOrDescription}
                isDescription={isDescription}
                transactionID={draftTransactionID}
            />
        );
    }
    return (
        <InlineMerchantOrDescriptionCell
            merchantOrDescription={merchantOrDescription}
            shouldShowTooltip={shouldShowTooltip}
            shouldUseNarrowLayout={shouldUseNarrowLayout}
            isDescription={isDescription}
            canEdit={canEdit}
            onSave={onSave}
        />
    );
}

export default MerchantOrDescriptionCell;
