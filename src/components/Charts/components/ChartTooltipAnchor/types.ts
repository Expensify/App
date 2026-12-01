type ChartTooltipAnchorProps = {
    /** Whether the tooltip is shown, the anchor only tracks its position while it is */
    isShown: boolean;

    /** Called with the position of the chart's top-left corner in the layer the tooltip is drawn in, plus optional viewport coordinates for hover movement tracking */
    onOriginChange: (x: number, y: number, viewportX?: number, viewportY?: number) => void;
};

export default ChartTooltipAnchorProps;
