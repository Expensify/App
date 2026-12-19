import type {RefObject} from 'react';

type FlatNavAnnouncementProps = {
    /** The navigation bar, which the card is laid out in */
    barRef: RefObject<unknown>;

    /** What wraps the rows of the sections. The card points at the first of them. */
    sectionsRef: RefObject<unknown>;
};

export default FlatNavAnnouncementProps;
