/**
 * The full-page tax picker of Edit multiple when it opens from the confirmation page, so a refresh keeps the confirmation underneath.
 */
import useDynamicBackPath from '@hooks/useDynamicBackPath';

import SearchEditMultipleTaxPage from '@pages/Search/SearchEditMultiple/SearchEditMultipleTaxPage';

import {DYNAMIC_ROUTES} from '@src/ROUTES';

import React from 'react';

function DynamicIOURequestStepEditMultipleTaxPage() {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_EDIT_MULTIPLE_TAX.path);

    return <SearchEditMultipleTaxPage backPath={backPath} />;
}

export default DynamicIOURequestStepEditMultipleTaxPage;
