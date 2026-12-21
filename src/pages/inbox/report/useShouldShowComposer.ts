import {canUserPerformWriteAction} from '@libs/ReportUtils';

import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useShouldShowComposerForActiveEditDraft from './useShouldShowComposerForActiveEditDraft';

function useShouldShowComposer(report: OnyxEntry<OnyxTypes.Report>, isReportArchived: boolean) {
    const shouldShowComposerForActiveEditDraft = useShouldShowComposerForActiveEditDraft();
    return !!canUserPerformWriteAction(report, isReportArchived) || shouldShowComposerForActiveEditDraft;
}

export default useShouldShowComposer;
