/**
 * Tracks which row of a list with separators is hovered, so the separators touching it can be hidden.
 * The rows' hover background is rounded and inset, and it would otherwise sit between two lines.
 */
import {useState} from 'react';

function useHoveredRowSeparators() {
    const [hoveredRowIndex, setHoveredRowIndex] = useState<number | undefined>();

    /** Whether the separator between the row at this index and the next one is hidden, because one of them is hovered */
    const isSeparatorAfterRowHidden = (index: number) => hoveredRowIndex === index || hoveredRowIndex === index + 1;

    /** Hover handlers for the row at this index. Leaving a row only clears the hover when no other row took it over. */
    const getRowHoverHandlers = (index: number) => ({
        onHoverIn: () => setHoveredRowIndex(index),
        onHoverOut: () => setHoveredRowIndex((current) => (current === index ? undefined : current)),
    });

    return {isSeparatorAfterRowHidden, getRowHoverHandlers};
}

export default useHoveredRowSeparators;
