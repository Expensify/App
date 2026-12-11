/**
 * The full-page attendees picker of Edit multiple when it opens from the confirmation page, so a refresh keeps the confirmation underneath.
 */
import useDynamicBackPath from '@hooks/useDynamicBackPath';

import SearchEditMultipleAttendeesPage from '@pages/Search/SearchEditMultiple/SearchEditMultipleAttendeesPage';

import {DYNAMIC_ROUTES} from '@src/ROUTES';

import React from 'react';

function DynamicIOURequestStepEditMultipleAttendeesPage() {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_EDIT_MULTIPLE_ATTENDEES.path);

    return <SearchEditMultipleAttendeesPage backPath={backPath} />;
}

export default DynamicIOURequestStepEditMultipleAttendeesPage;
