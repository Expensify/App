/**
 * The full-page category picker of Edit multiple when it opens from the confirmation page, so a refresh keeps the confirmation underneath.
 */
import useDynamicBackPath from '@hooks/useDynamicBackPath';

import SearchEditMultipleCategoryPage from '@pages/Search/SearchEditMultiple/SearchEditMultipleCategoryPage';

import {DYNAMIC_ROUTES} from '@src/ROUTES';

import React from 'react';

function DynamicIOURequestStepEditMultipleCategoryPage() {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_EDIT_MULTIPLE_CATEGORY.path);

    return <SearchEditMultipleCategoryPage backPath={backPath} />;
}

export default DynamicIOURequestStepEditMultipleCategoryPage;
