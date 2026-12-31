/** Thrown when Android won't let the app write to the Downloads folder, so callers can point the user to the app's settings. */
export default class MissingStoragePermissionError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'MissingStoragePermissionError';
    }
}
