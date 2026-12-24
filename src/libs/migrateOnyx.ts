import CONST from '@src/CONST';

import Log from './Log';
import MoveFilesOutOfDocuments from './migrations/MoveFilesOutOfDocuments';
import MoveSearchQueryByHashToSnapshots from './migrations/MoveSearchQueryByHashToSnapshots';
import RemoveHasSentInvoiceReportDerivedValue from './migrations/RemoveHasSentInvoiceReportDerivedValue';
import RemoveNonArrayFrequentlyUsedEmojis from './migrations/RemoveNonArrayFrequentlyUsedEmojis';
import RemoveNonPersonalAndWorkspaceCardList from './migrations/RemoveNonPersonalAndWorkspaceCardList';
import RemoveOneOnOneChatReportIDsDerivedValue from './migrations/RemoveOneOnOneChatReportIDsDerivedValue';
import RemovePersonalAndWorkspaceCardListDerivedValue from './migrations/RemovePersonalAndWorkspaceCardListDerivedValue';
import RemoveReportAttributesDerivedValue from './migrations/RemoveReportAttributesDerivedValue';
import RemoveReportTransactionsAndViolationsDerivedValue from './migrations/RemoveReportTransactionsAndViolationsDerivedValue';
import RemoveSearchRowFieldsFromTransactions from './migrations/RemoveSearchRowFieldsFromTransactions';
import RemoveSpendDataSignatureDerivedValue from './migrations/RemoveSpendDataSignatureDerivedValue';
import RemoveVisibleReportActionsDerivedValue from './migrations/RemoveVisibleReportActionsDerivedValue';
import RenameLegacySageIntacctExportDate from './migrations/RenameLegacySageIntacctExportDate';
import ReplaceShouldUseStagingServerWithActiveServer from './migrations/ReplaceShouldUseStagingServerWithActiveServer';
import SeedSearchSnapshotAccess from './migrations/SeedSearchSnapshotAccess';
import {endSpan, getSpan, startSpan} from './telemetry/activeSpans';

export default function () {
    const startTime = Date.now();
    Log.info('[Migrate Onyx] start');

    return new Promise<void>((resolve) => {
        startSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.ONYX_MIGRATIONS, {
            name: CONST.TELEMETRY.SPAN_BOOTSPLASH.ONYX_MIGRATIONS,
            op: CONST.TELEMETRY.SPAN_BOOTSPLASH.ONYX_MIGRATIONS,
            parentSpan: getSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.ONYX),
        });

        // Add all migrations to an array so they are executed in order
        const migrationPromises: Array<() => Promise<void>> = [
            MoveFilesOutOfDocuments,
            ReplaceShouldUseStagingServerWithActiveServer,
            SeedSearchSnapshotAccess,
            MoveSearchQueryByHashToSnapshots,
            RenameLegacySageIntacctExportDate,
            RemoveSearchRowFieldsFromTransactions,
            RemoveNonArrayFrequentlyUsedEmojis,
            RemoveReportTransactionsAndViolationsDerivedValue,
            RemoveReportAttributesDerivedValue,
            RemoveVisibleReportActionsDerivedValue,
            RemoveNonPersonalAndWorkspaceCardList,
            RemoveOneOnOneChatReportIDsDerivedValue,
            RemovePersonalAndWorkspaceCardListDerivedValue,
            RemoveSpendDataSignatureDerivedValue,
            RemoveHasSentInvoiceReportDerivedValue,
        ];

        // Reduce all promises down to a single promise. All promises run in a linear fashion, waiting for the
        // previous promise to finish before moving onto the next one.

        migrationPromises
            .reduce<Promise<void | void[]>>((previousPromise, migrationPromise) => {
                return previousPromise.then(() => {
                    return migrationPromise();
                });
            }, Promise.resolve())

            // Once all migrations are done, resolve the main promise
            .then(() => {
                const timeElapsed = Date.now() - startTime;
                Log.info(`[Migrate Onyx] finished in ${timeElapsed}ms`);
                resolve();
            })
            .finally(() => {
                endSpan(CONST.TELEMETRY.SPAN_BOOTSPLASH.ONYX_MIGRATIONS);
            });
    });
}
