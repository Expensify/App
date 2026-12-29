import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {SyntheticEvent} from 'react';

import React, {useState} from 'react';

type PDFFirstPagePreviewProps = {
    /** Local URL of the picture of page 1 */
    uri: string;
};

const PAGE_BORDERS = CONST.RECEIPT.PDF_PAGE_BORDER * 2;
const PAGE_SIDE_SPACING = 40;

// PDFPreviewer pads the list by one border and gives every page a 1px top margin and its own border, so page 1 starts
// 19px from the top.
const containerStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    boxSizing: 'border-box',
    paddingTop: PAGE_BORDERS + 1,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
    overflow: 'hidden',
    pointerEvents: 'none',
};

const pageStyle: React.CSSProperties = {
    flexShrink: 0,
    width: `calc(min(100% - ${PAGE_SIDE_SPACING * 2}px, ${variables.pdfPageMaxWidth}px) + ${PAGE_BORDERS}px)`,
};

const hiddenPageStyle: React.CSSProperties = {...pageStyle, visibility: 'hidden'};

/** A picture of page 1, where PDFPreviewer draws that page on a wide layout. It is a plain img, because its height has to follow from a CSS width. */
function PDFFirstPagePreview({uri}: PDFFirstPagePreviewProps) {
    const [isPagePositionKnown, setIsPagePositionKnown] = useState(false);

    // PDFPreviewer starts a page that fills the viewer at the top. It centers a shorter page only when the PDF has no
    // other pages, and the page count is not known yet, so the picture of a shorter page could stand in the wrong place.
    const showPageThatFillsViewer = ({currentTarget: page}: SyntheticEvent<HTMLImageElement>) => {
        const viewerHeight = page.parentElement?.clientHeight ?? 0;
        setIsPagePositionKnown(page.offsetHeight + PAGE_BORDERS >= viewerHeight);
    };

    return (
        <div style={containerStyle}>
            <img
                src={uri}
                alt=""
                style={isPagePositionKnown ? pageStyle : hiddenPageStyle}
                onLoad={showPageThatFillsViewer}
            />
        </div>
    );
}

export default PDFFirstPagePreview;
