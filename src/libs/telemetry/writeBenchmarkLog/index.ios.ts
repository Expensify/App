// cspell:ignore devicectl

import ensureDirectory from '@libs/ensureDirectory';

import ReactNativeBlobUtil from 'react-native-blob-util';

const BENCHMARK_DIRECTORY_NAME = 'ExpensifyBenchmark';

async function persistBenchmarkMarker(directoryPath: string, markerPath: string, message: string) {
    await ensureDirectory(directoryPath);
    await ReactNativeBlobUtil.fs.writeFile(markerPath, message, 'utf8');
}

function writeBenchmarkLog(message: string, spanName: string): void {
    // Keep the warning for developers inspecting unified device logs manually.
    // eslint-disable-next-line no-console
    console.warn(message);

    // Android can collect the warning from adb logcat for the launched process.
    // CoreDevice does not expose an equivalent app log stream, so iOS also persists a marker that devicectl can copy from the app container.
    const directoryPath = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/${BENCHMARK_DIRECTORY_NAME}`;
    const markerPath = `${directoryPath}/${encodeURIComponent(spanName)}.log`;
    persistBenchmarkMarker(directoryPath, markerPath, message).catch((error: Error) => {
        // The benchmark runner only reads the device console, so a failed marker write is reported there too.
        // eslint-disable-next-line no-console
        console.warn(`Failed to persist benchmark span ${spanName}.`, error);
    });
}

export default writeBenchmarkLog;
