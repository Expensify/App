/**
 * Computes the group width
 */
function computeGroupWidth(barWidth: number, barsPerGroup: number, offset: number): number {
    const gapWidth = offset - barWidth;
    const groupWidth = barWidth * barsPerGroup + gapWidth * Math.max(0, barsPerGroup - 1);
    return groupWidth;
}

export default computeGroupWidth;
