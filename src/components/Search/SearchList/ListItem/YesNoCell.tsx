import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';

import {COPYABLE_TEXT_DATA_SET} from '@libs/SelectionScraper';

import React from 'react';

type YesNoCellProps = {
    /** Whether the cell shows Yes or No, or `undefined` while that isn't known, which leaves it empty */
    value: boolean | undefined;
};

function YesNoCell({value}: YesNoCellProps) {
    const {translate} = useLocalize();

    if (value === undefined) {
        return null;
    }

    return (
        <Text
            selectable
            dataSet={COPYABLE_TEXT_DATA_SET}
        >
            {value ? translate('common.yes') : translate('common.no')}
        </Text>
    );
}

export default YesNoCell;
