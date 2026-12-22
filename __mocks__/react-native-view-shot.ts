// The package is published as an ES module that Jest does not transform, and a snapshot needs the native view anyway.
const captureRef = jest.fn(() => Promise.resolve(''));
const releaseCapture = jest.fn();

function ViewShot() {
    return null;
}

export default ViewShot;
export {captureRef, releaseCapture};
