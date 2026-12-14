import {trackFullstoryEvent} from '@libs/Fullstory/utils';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';

import type {SuggestedItemKey} from './useSuggestedItems';

/* eslint-disable @typescript-eslint/naming-convention -- FullStory schema uses external snake_case keys. */
function getEventProperties(key: SuggestedItemKey) {
    return {screen_name: SCREENS.HOME, location: 'Suggested', component_name: key};
}
/* eslint-enable @typescript-eslint/naming-convention */

function trackSuggestionShown(key: SuggestedItemKey) {
    trackFullstoryEvent(CONST.FULLSTORY.EVENT.COMPONENT_VIEWED, getEventProperties(key));
}

function trackSuggestionUsed(key: SuggestedItemKey) {
    trackFullstoryEvent(CONST.FULLSTORY.EVENT.CLICKABLE_ACTION, getEventProperties(key));
}

function trackSuggestionDismissed(key: SuggestedItemKey) {
    trackFullstoryEvent(CONST.FULLSTORY.EVENT.COMPONENT_CLOSED, getEventProperties(key));
}

export {trackSuggestionShown, trackSuggestionUsed, trackSuggestionDismissed};
