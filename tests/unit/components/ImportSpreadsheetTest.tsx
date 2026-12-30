import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ImportSpreadsheet from '@components/ImportSpreadsheet';

import {setSpreadsheetData} from '@libs/actions/ImportSpreadsheet';
import Navigation from '@libs/Navigation/Navigation';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ImportedSpreadsheet} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';

import React from 'react';
import Onyx from 'react-native-onyx';
import * as XLSX from 'xlsx';

let mockPickedFile: FileObject;

// Keep the real parser while sharing its read spy with the component's dynamic import.
jest.mock('xlsx', () => ({__esModule: true, ...jest.requireActual<typeof XLSX>('xlsx')}));
jest.mock('react-native-blob-util', () => ({fs: {dirs: {DocumentDir: '/Documents'}}}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@libs/actions/ImportSpreadsheet', () => ({setSpreadsheetData: jest.fn(() => Promise.resolve())}));
jest.mock('@libs/actions/Policy/Tag', () => ({setImportedSpreadsheetIsImportingMultiLevelTags: jest.fn()}));
jest.mock('@components/HeaderWithBackButton', () => () => null);
jest.mock('@components/ImageSVG', () => () => null);
jest.mock('@components/RenderHTML', () => () => null);
jest.mock('@components/DragAndDrop/Consumer', () => () => null);
jest.mock(
    '@components/DragAndDrop/Provider',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: (props: {safeAreaPaddingBottomStyle: undefined}) => React.ReactNode}) =>
            children({safeAreaPaddingBottomStyle: undefined}),
);
jest.mock(
    '@components/ScrollView',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/FilePicker',
    () =>
        ({children}: {children: (props: {openPicker: (options: {onPicked: (file: FileObject) => void}) => void}) => React.ReactNode}) =>
            children({openPicker: ({onPicked}) => onPicked(mockPickedFile)}),
);

describe('ImportSpreadsheet file parsing', () => {
    afterEach(async () => {
        jest.restoreAllMocks();
        jest.clearAllMocks();
        await Onyx.clear();
    });

    it.each([false, true])('imports the first worksheet without parsing unused worksheets (hidden: %s)', async (isFirstSheetHidden) => {
        // Given an import sheet with typed values and an unrelated sheet that must not add parsing work.
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(
            workbook,
            XLSX.utils.aoa_to_sheet([
                ['Category', 'Date', 'Amount', 'Enabled'],
                ['Travel', new Date(2026, 0, 15), 42, true],
            ]),
            'Import',
        );
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Unused'], ['Reference data']]), 'Reference');
        if (isFirstSheetHidden) {
            XLSX.utils.book_set_sheet_visibility(workbook, 'Import', 1);
        }
        const buffer: unknown = XLSX.write(workbook, {type: 'array', bookType: 'xlsx'});
        if (!(buffer instanceof ArrayBuffer)) {
            throw new Error('Expected a binary workbook');
        }
        mockPickedFile = {name: 'categories.xlsx', uri: 'file://categories.xlsx', size: buffer.byteLength};
        jest.spyOn(globalThis, 'fetch').mockImplementation(jest.fn().mockResolvedValue({arrayBuffer: () => Promise.resolve(buffer)}));
        const readWorkbook = XLSX.read;
        let parsedWorkbook: XLSX.WorkBook | undefined;
        const readSpy = jest.spyOn(XLSX, 'read').mockImplementation((data: unknown, options) => {
            parsedWorkbook = readWorkbook(data, options);
            return parsedWorkbook;
        });

        // When the user selects the workbook through the component's normal file picker.
        render(<ImportSpreadsheet goTo={ROUTES.HOME} />);
        fireEvent.press(screen.getByLabelText('common.chooseFile'));
        await waitFor(() => expect(Navigation.navigate).toHaveBeenCalled());

        // Then the real parser skips the unused sheet and the mapping data retains first-sheet values and date formatting.
        expect(readSpy).toHaveBeenCalledTimes(1);
        expect(Object.keys(parsedWorkbook?.Sheets ?? {})).toEqual(['Import']);
        const dateCell = parsedWorkbook?.Sheets.Import?.['!data']?.at(1)?.at(1);
        expect(dateCell?.v).toEqual(new Date(2026, 0, 15));
        expect(dateCell).not.toHaveProperty('w');
        expect(setSpreadsheetData).toHaveBeenCalledWith(
            [
                ['Category', 'Date', 'Amount', 'Enabled'],
                ['Travel', '2026-01-15', '42', 'true'],
            ],
            mockPickedFile.uri,
            undefined,
            mockPickedFile.name,
            false,
            undefined,
            undefined,
            false,
        );
    });

    it('preserves literal dates and leading zeros in CSV imports', async () => {
        // Given CSV values that would change if the binary workbook date conversion were applied to text imports.
        mockPickedFile = {name: 'categories.csv', uri: 'file://categories.csv', size: 1};
        jest.spyOn(globalThis, 'fetch').mockImplementation(jest.fn().mockResolvedValue({text: () => Promise.resolve('Category,Date,Code\nTravel,01/02/2026,00123')}));

        // When the same import component reads a CSV file.
        render(<ImportSpreadsheet goTo={ROUTES.HOME} />);
        fireEvent.press(screen.getByLabelText('common.chooseFile'));
        await waitFor(() => expect(Navigation.navigate).toHaveBeenCalled());

        // Then text values reach the mapping screen unchanged.
        expect(setSpreadsheetData).toHaveBeenCalledWith(
            [
                ['Category', 'Date', 'Code'],
                ['Travel', '01/02/2026', '00123'],
            ],
            mockPickedFile.uri,
            undefined,
            mockPickedFile.name,
            false,
            undefined,
            undefined,
            false,
        );
    });

    it.each([false, true])('passes the requested column width behavior to upload preparation (%s)', async (shouldExpandToFitData) => {
        // Given the same file uploaded by a regular importer or an importer that needs unnamed transaction columns.
        mockPickedFile = {name: 'spreadsheet.csv', uri: 'file://spreadsheet.csv', size: 1};
        jest.spyOn(globalThis, 'fetch').mockImplementation(jest.fn().mockResolvedValue({text: () => Promise.resolve('Date,Merchant\n2026-12-09,Cafe,0')}));

        // When the user selects the file through the normal picker.
        render(
            <ImportSpreadsheet
                goTo={ROUTES.HOME}
                shouldExpandToFitData={shouldExpandToFitData}
            />,
        );
        fireEvent.press(screen.getByLabelText('common.chooseFile'));
        await waitFor(() => expect(Navigation.navigate).toHaveBeenCalled());

        // Then preparation receives the caller's explicit choice rather than inferring it from possibly stale transaction settings.
        expect(jest.mocked(setSpreadsheetData).mock.calls.at(0)?.at(-1)).toBe(shouldExpandToFitData);
    });

    it('passes the stored transaction import settings to upload preparation', async () => {
        // Given transaction import settings the user picked before choosing the file
        const importedSpreadsheet: ImportedSpreadsheet = {
            data: [],
            columns: {},
            containsHeader: true,
            isImportingMultiLevelTags: false,
            isImportingIndependentMultiLevelTags: false,
            isGLAdjacent: false,
            importTransactionSettings: {currency: 'EUR', isReimbursable: true, flipAmountSign: true},
        };
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, importedSpreadsheet);
        mockPickedFile = {name: 'transactions.csv', uri: 'file://transactions.csv', size: 1};
        jest.spyOn(globalThis, 'fetch').mockImplementation(jest.fn().mockResolvedValue({text: () => Promise.resolve('Date,Merchant\n2026-12-09,Cafe')}));

        // When the user selects the file through the normal picker
        render(<ImportSpreadsheet goTo={ROUTES.HOME} />);
        fireEvent.press(screen.getByLabelText('common.chooseFile'));
        await waitFor(() => expect(Navigation.navigate).toHaveBeenCalled());

        // Then preparation keeps those settings, so the mapping step imports with them
        // The 6th argument of setSpreadsheetData is importTransactionSettings
        expect(jest.mocked(setSpreadsheetData).mock.lastCall?.[5]).toEqual(importedSpreadsheet.importTransactionSettings);
    });

    describe('releasing the picked file', () => {
        const CSV = 'Category,GL Code\nTravel,100';
        let revokeObjectURLSpy: jest.SpyInstance;

        beforeEach(() => {
            revokeObjectURLSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
        });

        it('releases the blob URL once the spreadsheet has been parsed', async () => {
            // Given a CSV picked on web, whose blob URL is only needed to read the rows
            mockPickedFile = {name: 'categories.csv', uri: 'blob:http://localhost/categories', size: CSV.length};
            jest.spyOn(globalThis, 'fetch').mockImplementation(jest.fn().mockResolvedValue({text: () => Promise.resolve(CSV)}));

            // When the user picks it
            render(<ImportSpreadsheet goTo={ROUTES.HOME} />);
            fireEvent.press(screen.getByLabelText('common.chooseFile'));
            await waitFor(() => expect(Navigation.navigate).toHaveBeenCalled());

            // Then the parsed rows go on to the mapping step and the blob URL is released
            await waitFor(() => expect(revokeObjectURLSpy).toHaveBeenCalledWith(mockPickedFile.uri));
        });

        it('keeps the blob URL of a multi-level tag spreadsheet, which is uploaded later', async () => {
            // Given a multi-level tag CSV picked on web, whose file importMultiLevelTags reads again to upload it
            mockPickedFile = {name: 'tags.csv', uri: 'blob:http://localhost/tags', size: CSV.length};
            jest.spyOn(globalThis, 'fetch').mockImplementation(jest.fn().mockResolvedValue({text: () => Promise.resolve(CSV)}));

            // When the user picks it
            render(
                <ImportSpreadsheet
                    goTo={ROUTES.HOME}
                    isImportingMultiLevelTags
                />,
            );
            fireEvent.press(screen.getByLabelText('common.chooseFile'));
            await waitFor(() => expect(Navigation.navigate).toHaveBeenCalled());
            await new Promise((resolve) => {
                setTimeout(resolve, 0);
            });

            // Then the blob URL stays alive for the upload, and setSpreadsheetData becomes responsible for releasing it
            expect(revokeObjectURLSpy).not.toHaveBeenCalled();
        });

        it('releases the blob URL when the spreadsheet cannot be read, even for multi-level tags', async () => {
            // Given a multi-level tag file that fails to load, so it is never stored for the upload
            mockPickedFile = {name: 'tags.csv', uri: 'blob:http://localhost/broken', size: CSV.length};
            jest.spyOn(globalThis, 'fetch').mockImplementation(jest.fn().mockRejectedValue(new Error('read failed')));

            // When the user picks it
            render(
                <ImportSpreadsheet
                    goTo={ROUTES.HOME}
                    isImportingMultiLevelTags
                />,
            );
            fireEvent.press(screen.getByLabelText('common.chooseFile'));

            // Then nothing will read the file again, so its blob URL is released
            await waitFor(() => expect(revokeObjectURLSpy).toHaveBeenCalledWith(mockPickedFile.uri));
            expect(setSpreadsheetData).not.toHaveBeenCalled();
        });

        it('releases the blob URL of a file that is rejected before reading', async () => {
            // Given a file with an extension the importer doesn't accept
            mockPickedFile = {name: 'notes.pdf', uri: 'blob:http://localhost/notes', size: 10};

            // When the user picks it
            render(<ImportSpreadsheet goTo={ROUTES.HOME} />);
            fireEvent.press(screen.getByLabelText('common.chooseFile'));

            // Then it is rejected without being read, and its blob URL is released
            await waitFor(() => expect(revokeObjectURLSpy).toHaveBeenCalledWith(mockPickedFile.uri));
            expect(setSpreadsheetData).not.toHaveBeenCalled();
        });
    });
});
