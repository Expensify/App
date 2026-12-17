/**
 * The full-page tag picker of Edit multiple when it opens from the confirmation page, so a refresh keeps the confirmation underneath.
 */
import useDynamicBackPath from '@hooks/useDynamicBackPath';

import SearchEditMultipleTagPage from '@pages/Search/SearchEditMultiple/SearchEditMultipleTagPage';

import {DYNAMIC_ROUTES} from '@src/ROUTES';

import React from 'react';

function DynamicIOURequestStepEditMultipleTagPage() {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_EDIT_MULTIPLE_TAG.path);

    return <SearchEditMultipleTagPage backPath={backPath} />;
}

export default DynamicIOURequestStepEditMultipleTagPage;
