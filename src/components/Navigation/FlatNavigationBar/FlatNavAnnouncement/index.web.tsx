/**
 * Announces the flat navigation to a user who sees the wide navigation bar for the first time, with a card that points
 * at the sections the Spend row was split into. It shows until the user dismisses it, and never again after that.
 */
import useFlatNavAnnouncement from '@hooks/useFlatNavAnnouncement';

import isHTMLElement from '@libs/isHTMLElement';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React, {useLayoutEffect, useState} from 'react';

import type FlatNavAnnouncementProps from './types';

import FlatNavAnnouncementCard from './FlatNavAnnouncementCard';

function FlatNavAnnouncement({barRef, sectionsRef}: FlatNavAnnouncementProps) {
    const {shouldShowProductTrainingTooltip: shouldShowAnnouncement, hideProductTrainingTooltip: dismissAnnouncement} = useFlatNavAnnouncement(
        CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.FLAT_NAV_ANNOUNCEMENT,
    );
    const [anchorCenterY, setAnchorCenterY] = useState<number>();

    useLayoutEffect(() => {
        const bar = barRef.current;
        const sections = sectionsRef.current;
        if (!shouldShowAnnouncement || !isHTMLElement(bar) || !isHTMLElement(sections)) {
            return;
        }

        const measureAnchor = () => {
            const sectionsRect = sections.getBoundingClientRect();
            // The sections are not listed yet, so there is no row to point at.
            if (sectionsRect.height === 0) {
                setAnchorCenterY(undefined);
                return;
            }
            setAnchorCenterY(Math.round(sectionsRect.top - bar.getBoundingClientRect().top + variables.flatNavigationBarItemHeight / 2));
        };

        // The rows move when the sections load and when the bar's list scrolls. Scroll events do not bubble, so the
        // listener captures them on the bar.
        const resizeObserver = new ResizeObserver(measureAnchor);
        resizeObserver.observe(sections);
        bar.addEventListener('scroll', measureAnchor, true);

        return () => {
            resizeObserver.disconnect();
            bar.removeEventListener('scroll', measureAnchor, true);
        };
    }, [shouldShowAnnouncement, barRef, sectionsRef]);

    if (!shouldShowAnnouncement || anchorCenterY === undefined) {
        return null;
    }

    return (
        <FlatNavAnnouncementCard
            anchorCenterY={anchorCenterY}
            onDismiss={dismissAnnouncement}
        />
    );
}

export default FlatNavAnnouncement;
