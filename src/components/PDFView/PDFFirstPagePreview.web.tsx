import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';

type PDFFirstPagePreviewProps = {
    /** Local URL of the picture of page 1 */
    uri: string;
};

const PAGE_BORDERS = CONST.RECEIPT.PDF_PAGE_BORDER * 2;
const PAGE_SIDE_SPACING = 40;

// PDFPreviewer pads the list by one border and gives every page a 1px top margin and its own border, so page 1 starts
// 19px from the top. A page that fits is centered, with those same 2px of difference between its top and bottom.
const containerStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    boxSizing: 'border-box',
    padding: `${PAGE_BORDERS + 1}px 0 ${PAGE_BORDERS - 1}px`,
    display: 'flex',
    overflow: 'hidden',
    pointerEvents: 'none',
};

const pageStyle: React.CSSProperties = {
    margin: 'auto',
    flexShrink: 0,
    width: `calc(min(100% - ${PAGE_SIDE_SPACING * 2}px, ${variables.pdfPageMaxWidth}px) + ${PAGE_BORDERS}px)`,
};

/** A picture of page 1, where PDFPreviewer draws that page on a wide layout. It is a plain img, because its height has to follow from a CSS width. */
function PDFFirstPagePreview({uri}: PDFFirstPagePreviewProps) {
    return (
        <div style={containerStyle}>
            <img
                src={uri}
                alt=""
                style={pageStyle}
            />
        </div>
    );
}

export default PDFFirstPagePreview;
