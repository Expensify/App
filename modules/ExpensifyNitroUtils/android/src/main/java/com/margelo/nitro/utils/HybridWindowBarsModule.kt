package com.margelo.nitro.utils

/**
 * Android lays no bar out along a side edge, gives no bar region inside the top inset and has no size classes, so none
 * of them is reported and none ever changes.
 */
class HybridWindowBarsModule : HybridWindowBarsModuleSpec() {
    override val memorySize: Long = 0L

    override val verticalBarEdge: VerticalBarEdge = VerticalBarEdge.UNSPECIFIED

    override val topBarRegion: TopBarRegion? = null

    override val horizontalSizeClass: HorizontalSizeClass = HorizontalSizeClass.UNSPECIFIED

    override fun addChangeListener(onChange: () -> Unit): () -> Unit = {}
}
