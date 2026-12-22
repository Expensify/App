import type FlatNavAnnouncementProps from './types';

/** Only the web draws the wide flat navigation bar, so elsewhere there is nothing to anchor the announcement to. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Shares the props of the web card, which has nothing to measure here.
function FlatNavAnnouncement(_props: FlatNavAnnouncementProps) {
    return null;
}

export default FlatNavAnnouncement;
