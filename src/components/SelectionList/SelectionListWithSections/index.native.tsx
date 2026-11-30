import React from 'react';
import {Keyboard} from 'react-native';

import type {ListItem, SelectionListWithSectionsProps} from './types';

import BaseSelectionList from './BaseSelectionListWithSections';

function SelectionList<TItem extends ListItem>(props: SelectionListWithSectionsProps<TItem>) {
    return (
        <BaseSelectionList
            // Props spreading is necessary here to pass through all SelectionList props while adding native-specific behavior

            {...props}
            onScrollBeginDrag={() => Keyboard.dismiss()}
        />
    );
}

export default SelectionList;
