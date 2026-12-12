import NitroImage
import NitroModules
import UIKit

final class ReceiptImage: HybridImageSpec, NativeImage {
    let uiImage: UIImage

    // Tells the JS garbage collector how much native memory this object holds, so a straightened receipt is freed promptly.
    var memorySize: Int {
        guard let cgImage = uiImage.cgImage else {
            return 0
        }
        return cgImage.bytesPerRow * cgImage.height
    }

    init(uiImage: UIImage) {
        self.uiImage = uiImage
        super.init()
    }
}
