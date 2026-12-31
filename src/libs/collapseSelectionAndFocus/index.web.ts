import isHTMLElement from '@libs/isHTMLElement';

import type CollapseSelectionAndFocus from './types';

const collapseSelectionAndFocus: CollapseSelectionAndFocus = (element) => {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) {
        selection.removeAllRanges();
    }
    if (isHTMLElement(element)) {
        element.focus({preventScroll: true});
    }
};

export default collapseSelectionAndFocus;
