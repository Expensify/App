import Header from '@components/Header';

import React from 'react';

type InsightsDetailsHeaderProps = {
    /** Name of the clicked item, or the clicked period on graphs over time */
    title: string;

    /** Name of the graph the item was clicked on */
    subtitle: string | undefined;
};

/** Header of the Details panel, with a back button */
function InsightsDetailsHeader({title, subtitle}: InsightsDetailsHeaderProps) {
    return (
        <Header>
            <Header.BackButton />
            <Header.Title
                title={title}
                subtitle={subtitle}
            />
        </Header>
    );
}

export default InsightsDetailsHeader;
