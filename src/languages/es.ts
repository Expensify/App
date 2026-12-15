/**
 *   _____                      __         __
 *  / ___/__ ___  ___ _______ _/ /____ ___/ /
 * / (_ / -_) _ \/ -_) __/ _ \`/ __/ -_) _  /
 * \___/\__/_//_/\__/_/  \_,_/\__/\__/\_,_/
 *
 * This file was automatically generated. Please consider these alternatives before manually editing it:
 *
 * - Improve the prompts in prompts/translation, or
 * - Improve context annotations in src/languages/en.ts
 */
import CONST from '@src/CONST';
import type {OriginalMessageReportPreview, OriginalMessageSettlementAccountLocked, PersonalRulesModifiedFields, PolicyRulesModifiedFields} from '@src/types/onyx/OriginalMessage';

import type {ValueOf} from 'type-fest';

import {CONST as COMMON_CONST, Str} from 'expensify-common';

import type en from './en';
import type {CompanyCardBalanceParams} from './params';
import type {AllConnectionName, ReportNextStepMessageParams, PolicyConnectionSyncStage} from './TranslationTypes';
import type {TranslationDeepObject} from './types';
const translations: TranslationDeepObject<typeof en> = {
    billPay: {
        billCreated: ({sender}) => `creó esta factura en nombre de ${sender}`,
        billSubmitted: ({receiver}) => `envió esta factura a ${receiver}`,
        invoiceCreated: ({sender}) => `creó esta factura en nombre de ${sender}`,
        invoiceSubmitted: ({receiver}) => `envió esta factura a ${receiver}`,
        paymentFailed: 'No pudimos pagar esta factura. Inténtalo de nuevo.',
    },
    common: {
        durationDays: ({count}: {count: number}) => ({
            one: `1 día`,
            other: `${count} días`,
        }),
        durationHours: ({count}: {count: number}) => ({
            one: `1 hora`,
            other: `${count} horas`,
        }),
        durationMinutes: ({count}: {count: number}) => ({
            one: `1 minuto`,
            other: `${count} minutos`,
        }),
        count: 'Contar',
        cancel: 'Cancelar',
        unableToDisplayChart: 'No se puede mostrar el gráfico',
        webGLNotSupported: 'Tu navegador no es compatible con WebGL. Por favor, habilítalo o cambia de navegador.',
        webAssemblyNotSupported: 'WebAssembly no está disponible en tu navegador. Prueba con otro navegador para ver los gráficos.',
        chartFailedToLoad: 'No se pudo cargar el gráfico. Actualiza la página e inténtalo de nuevo.',
        dismiss: 'Descartar',
        resizeColumn: ({columnName}: {columnName: string}) => `Redimensionar la columna ${columnName}`,
        resizePanel: 'Redimensionar el panel',
        widthInPixels: ({width}: {width: number}) => `${width} píxeles`,
        proceed: 'Proceder',
        unshare: 'Dejar de compartir',
        yes: 'Sí',
        no: 'No',
        approve: 'Aprobar',
        deny: 'Rechazar',
        dontChange: 'No cambiar',
        ok: 'OK',
        notNow: 'Ahora no',
        noThanks: 'No, gracias',
        learnMore: 'Más información',
        buttonConfirm: 'Ok, entendido',
        name: 'Nombre',
        attachment: 'Archivo adjunto',
        attachments: 'Archivos adjuntos',
        from: 'De',
        to: 'A',
        in: 'En',
        optional: 'Opcional',
        new: 'Nuevo',
        newFeature: 'Nueva función',
        beta: 'Beta',
        center: 'Centrar',
        resetMapToNorth: 'Restablecer el mapa al norte',
        search: 'Buscar',
        reports: 'Informes',
        spend: 'Gastos',
        insights: 'Información',
        find: 'Encontrar',
        searchWithThreeDots: 'Buscar...',
        select: 'Seleccionar',
        deselect: 'Deseleccionar',
        selectMultiple: 'Seleccionar varios',
        next: 'Siguiente',
        create: 'Crear',
        previous: 'Anterior',
        previousMonth: 'Mes anterior',
        nextMonth: 'Próximo mes',
        previousYear: 'Año anterior',
        nextYear: 'Próximo año',
        goBack: 'Volver',
        add: 'Añadir',
        resend: 'Reenviar',
        save: 'Guardar',
        saveChanges: 'Guardar cambios',
        submit: 'Enviar',
        submitAnyway: 'Enviar de todos modos',
        approveAnyway: 'Aprobar de todos modos',
        markAsDone: 'Marcar como listo',
        markAsDoneAnyway: 'Marcar como listo de todos modos',
        submitted: 'Enviado',
        markedAsDoneStatus: 'Marcado como listo',
        rotate: 'Rotar',
        zoom: 'Zoom',
        password: 'Contraseña',
        securityCode: 'Código de seguridad',
        digits: 'dígitos',
        twoFactorCode: 'Autenticación de dos factores',
        workspaces: 'Espacios de trabajo',
        inbox: 'Recibidos',
        yourReviewIsRequired: 'Se requiere tu revisión',
        actionBadge: {
            submit: 'Enviar',
            approve: 'Aprobar',
            pay: 'Pagar',
            fix: 'Corregir',
            task: 'Tarea',
            add: 'Añadir',
        },
        home: 'Inicio',
        group: 'Grupo',
        profile: 'Perfil',
        referral: 'Remisión',
        payments: 'Pagos',
        approvals: 'Aprobaciones',
        wallet: 'Billetera',
        preferences: 'Preferencias',
        view: 'Ver',
        review: (amount) => `Revisar${amount ? ` ${amount}` : ''}`,
        not: 'No',
        privacyPolicy: 'la Política de Privacidad de Expensify',
        addCardTermsOfService: 'Términos de Servicio',
        perPerson: 'por persona',
        reservationNightsWithNightlyRate: ({count, nightlyRate}: {count: number; nightlyRate: string}) => ({
            one: `1 noche • ${nightlyRate} por noche`,
            other: `${count} noches • ${nightlyRate} por noche`,
        }),
        signIn: 'Conectarse',
        signInWithGoogle: 'Iniciar sesión con Google',
        signInWithApple: 'Iniciar sesión con Apple',
        signInWith: 'Iniciar sesión con',
        continue: 'Continuar',
        firstName: 'Nombre',
        lastName: 'Apellidos',
        scanning: 'Escaneando',
        analyzing: 'Analizando...',
        thinking: 'Concierge está pensando...',
        agentThinking: 'Pensando...',
        phone: 'Teléfono',
        phoneNumber: 'Número de teléfono',
        phoneNumberPlaceholder: '(xxx) xxx-xxxx',
        email: 'Correo electrónico',
        and: 'y',
        or: 'o',
        details: 'Detalles',
        privacy: 'Privacidad',
        hidden: 'Oculto',
        visible: 'Visible',
        delete: 'Eliminar',
        archived: 'archivado',
        contacts: 'Contactos',
        recents: 'Recientes',
        close: 'Cerrar',
        comment: 'Comentario',
        download: 'Descargar',
        downloading: 'Descargando',
        uploading: 'Subiendo',
        pin: 'Fijar',
        unPin: 'Desfijar',
        back: 'Volver',
        saveAndContinue: 'Guardar y continuar',
        settings: 'Configuración',
        termsOfService: 'Términos de Servicio',
        members: 'Miembros',
        invite: 'Invitar',
        here: 'aquí',
        avatar: 'Avatar',
        date: 'Fecha',
        dob: 'Fecha de nacimiento',
        currentYear: 'Año actual',
        currentMonth: 'Mes actual',
        todayDateLabel: (date: string) => `${date}, hoy`,
        ssnLast4: 'Últimos 4 dígitos de tu SSN',
        ssnFull9: 'Los 9 dígitos del SSN',
        addressLine: (lineNumber) => `Dirección línea ${lineNumber}`,
        personalAddress: 'Dirección física personal',
        companyAddress: 'Dirección física de la empresa',
        noPO: 'Nada de apartados de correos ni direcciones de envío, por favor.',
        city: 'Ciudad',
        state: 'Estado',
        streetAddress: 'Dirección',
        stateOrProvince: 'Estado / Provincia',
        country: 'País',
        zip: 'Código postal',
        zipPostCode: 'Código postal',
        whatThis: '¿Qué es esto?',
        iAcceptThe: 'Acepto los ',
        acceptTermsAndPrivacy: `Acepto los <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Términos de Servicio</a> y <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">la Política de Privacidad de Expensify</a>`,
        acceptTermsAndConditions: `Acepto los <a href="${CONST.OLD_DOT_PUBLIC_URLS.ACH_TERMS_URL}">Términos y Condiciones</a>`,
        acceptTermsOfService: `Acepto los <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Términos de Servicio</a>`,
        downloadFailedEmptyReportDescription: () => ({
            one: 'No puedes exportar un informe vacío.',
            other: () => `No puedes exportar informes vacíos.`,
        }),
        remove: 'Eliminar',
        admin: 'Administrador',
        owner: 'Dueño',
        dateFormat: 'AAAA-MM-DD',
        calendarOpened: 'calendario abierto',
        dialogOpened: 'diálogo',
        send: 'Enviar',
        na: 'N/A',
        noResultsFound: 'No se han encontrado resultados',
        noResultsFoundMatching: (searchString: string) => `No se encontraron resultados que coincidan con "${searchString}"`,
        suggestionsAvailableFor: (searchString: string) => (searchString ? `Sugerencias disponibles para "${searchString}".` : 'Sugerencias disponibles.'),
        recentDestinations: 'Destinos recientes',
        timePrefix: 'Son las',
        conjunctionFor: 'para',
        todayAt: 'Hoy a las',
        tomorrowAt: 'Mañana a las',
        yesterdayAt: 'Ayer a las',
        conjunctionAt: 'a',
        conjunctionTo: 'a',
        genericErrorMessage: 'Ups... algo no ha ido bien y la acción no se ha podido completar. Por favor, inténtalo más tarde.',
        genericErrorMessageWithoutRetry: 'Ups... algo no ha ido bien y la acción no se ha podido completar.',
        percentage: 'Porcentaje',
        converted: 'Convertido',
        error: {
            invalidAmount: 'Importe no válido',
            acceptTerms: 'Debes aceptar los Términos de Servicio para continuar',
            phoneNumber: `Por favor, introduce un número de teléfono completo\n(ej. ${CONST.FORMATTED_EXAMPLE_PHONE_NUMBER})`,
            fieldRequired: 'Este campo es obligatorio',
            requestModified: 'Esta solicitud está siendo modificada por otro miembro',
            characterLimitExceedCounter: (length, limit) => `Se superó el límite de caracteres (${length}/${limit})`,
            dateInvalid: 'Por favor, selecciona una fecha válida',
            invalidDateShouldBeFuture: 'Por favor, elige una fecha igual o posterior a hoy',
            invalidTimeShouldBeFuture: 'Por favor, elige una hora al menos un minuto en el futuro',
            invalidCharacter: 'Carácter invalido',
            invalidField: (fieldName) => `Campo no válido: ${fieldName}`,
            enterMerchant: 'Introduce un comerciante',
            enterAmount: 'Introduce un importe',
            enterDate: 'Introduce una fecha',
            missingMerchantName: 'Falta el nombre del comerciante',
            missingAmount: 'Falta el importe',
            missingDate: 'Falta la fecha',
            invalidTimeRange: 'Por favor, introduce una hora entre 1 y 12 (por ejemplo, 2:30 PM)',
            pleaseCompleteForm: 'Por favor complete el formulario de arriba para continuar',
            pleaseSelectOne: 'Seleccione una de las opciones',
            invalidRateError: 'Por favor, introduce una tarifa válida',
            lowRateError: 'La tarifa no puede ser negativa',
            email: 'Por favor, introduzca una dirección de correo electrónico válida',
            login: 'Se produjo un error al iniciar sesión. Por favor intente nuevamente.',
        },
        comma: 'la coma',
        semicolon: 'el punto y coma',
        please: 'Por favor',
        rename: 'Renombrar',
        skip: 'Saltarse',
        contactUs: 'contáctenos',
        pleaseEnterEmailOrPhoneNumber: 'Por favor, escribe un correo electrónico o número de teléfono',
        fixTheErrors: 'corrige los errores',
        inTheFormBeforeContinuing: 'en el formulario antes de continuar',
        confirm: 'Confirmar',
        reset: 'Restablecer',
        done: 'Listo',
        more: 'Más',
        other: 'Otro',
        debitCard: 'Tarjeta de débito',
        bankAccount: 'Cuenta bancaria',
        personalBankAccount: 'Cuenta bancaria personal',
        businessBankAccount: 'Cuenta bancaria comercial',
        join: 'Unirse',
        leave: 'Salir',
        decline: 'Rechazar',
        reject: 'Rechazar',
        transferBalance: 'Transferencia de saldo',
        enterManually: 'Introducir manualmente',
        message: 'Chatear con',
        leaveThread: 'Salir del hilo',
        you: 'Tú',
        me: 'yo',
        youAfterPreposition: 'ti',
        your: 'tu',
        conciergeHelp: 'Por favor, contacta con Concierge para obtener ayuda.',
        youAppearToBeOffline: 'Parece que estás desconectado.',
        thisFeatureRequiresInternet: 'Esta función requiere una conexión a Internet activa.',
        attachmentWillBeAvailableOnceBackOnline: 'El archivo adjunto estará disponible cuando vuelvas a estar en línea.',
        errorOccurredWhileTryingToPlayVideo: 'Se produjo un error al intentar reproducir este video.',
        areYouSure: '¿Estás seguro?',
        verify: 'Verifique',
        yesContinue: 'Sí, continuar',
        websiteExample: 'p. ej. https://www.expensify.com',
        zipCodeExampleFormat: (zipSampleFormat: string) => (zipSampleFormat ? `p. ej. ${zipSampleFormat}` : ''),
        description: 'Descripción',
        title: 'Título',
        assignee: 'Asignado a',
        with: 'con',
        shareCode: 'Compartir código',
        share: 'Compartir',
        per: 'por',
        mi: 'milla',
        km: 'kilómetro',
        milesAbbreviated: 'mi',
        kilometersAbbreviated: 'km',
        copied: '¡Copiado!',
        someone: 'Alguien',
        total: 'Total',
        edit: 'Editar',
        letsDoThis: '¡Hagámoslo!',
        letsStart: 'Empecemos',
        showMore: 'Mostrar más',
        showLess: 'Mostrar menos',
        plusMore: ({count}: {count: number}) => `+${count} más`,
        merchant: 'Comerciante',
        googleThisMerchant: ({merchant}: {merchant: string}) => `Google ${merchant}`,
        searchOnGoogle: ({merchant}: {merchant: string}) => `Busca ${merchant} en Google`,
        change: 'Cambio',
        category: 'Categoría',
        vendor: 'Proveedor',
        report: 'Informe',
        billable: 'Facturable',
        nonBillable: 'No facturable',
        tag: 'Etiqueta',
        violations: 'Infracciones',
        receipt: 'Recibo',
        verified: 'Verificado',
        replace: 'Sustituir',
        distance: 'Distancia',
        mile: 'milla',
        miles: 'millas',
        kilometer: 'kilómetro',
        kilometers: 'kilómetros',
        recent: 'Reciente',
        all: 'Todo',
        am: 'AM',
        pm: 'PM',
        tbd: 'Por determinar',
        selectCurrency: 'Selecciona una moneda',
        any: 'Cualquiera',
        anyCurrency: 'Cualquier moneda',
        selectSymbolOrCurrency: 'Selecciona un símbolo o moneda',
        card: 'Tarjeta',
        mcc: 'MCC',
        categoryGLCode: 'Código de Libro Mayor de categoría',
        whyDoWeAskForThis: '¿Por qué pedimos esto?',
        required: 'Obligatorio',
        automatic: 'Automático',
        showing: 'Mostrando',
        of: 'de',
        default: 'Predeterminado',
        update: 'Actualizar',
        member: 'Miembro',
        success: 'Éxito',
        auditor: 'Auditor',
        role: 'Role',
        roleCannotBeChanged: (workflowsLinkPage: string) => `El rol no se puede cambiar porque este miembro es un <a href="${workflowsLinkPage}">pagador</a> en este espacio de trabajo.`,
        currency: 'Divisa',
        groupCurrency: 'Moneda del grupo',
        rate: 'Tarifa',
        emptyLHN: {
            title: 'Woohoo! Todo al día.',
            subtitleText1: 'Encuentra un chat usando el botón',
            subtitleText2: 'o crea algo usando el botón',
            subtitleText3: '.',
            noUnreadChats: 'No hay chats sin leer',
            noTodos: 'No hay pendientes',
            caughtUp: 'Te has puesto al día. ¡Bien hecho!',
            seeAllChats: 'Ver todos los chats',
        },
        businessName: 'Nombre de la empresa',
        clear: 'Borrar',
        type: 'Tipo',
        reportName: 'Nombre del informe',
        action: 'Acción',
        expenses: 'Gastos',
        totalSpend: 'Gasto total',
        tax: 'Impuesto',
        shared: 'Compartidos',
        drafts: 'Borradores',
        draft: 'Borrador',
        finished: 'Finalizados',
        upgrade: 'Mejora',
        downgradeWorkspace: 'Desmejora tu espacio de trabajo',
        companyID: 'Empresa ID',
        userID: 'Usuario ID',
        tenantID: 'ID de inquilino',
        environmentName: 'Nombre del entorno',
        clientID: 'ID de cliente',
        clientSecret: 'Secreto de cliente',
        disable: 'Deshabilitar',
        export: 'Exportar',
        initialValue: 'Valor inicial',
        currentDate: 'Fecha actual',
        value: 'Valor',
        downloadFailedTitle: 'Error en la descarga',
        downloadFailedDescription: 'No se pudo completar la descarga. Por favor, inténtalo más tarde.',
        filterLogs: 'Registros de filtrado',
        network: 'La red',
        reportID: 'ID del informe',
        longReportID: 'ID de informe largo',
        withdrawalID: 'ID de retiro',
        transactionID: 'ID de transacción',
        withdrawalStatus: 'Estado de retiro',
        paidStatus: 'Estado pagado',
        bankAccounts: 'Cuentas bancarias',
        chooseFile: 'Elegir archivo',
        chooseFiles: 'Elegir archivos',
        dropTitle: 'Suéltalo',
        dropMessage: 'Suelta tu archivo aquí',
        enabled: 'Habilitado',
        disabled: 'Desactivada',
        ignore: 'Ignorar',
        import: 'Importar',
        offlinePrompt: 'No puedes realizar esta acción ahora mismo.',
        outstanding: 'Pendiente',
        chats: 'Chats',
        tasks: 'Tareas',
        unread: 'No leído',
        sent: 'Enviado',
        links: 'Enlaces',
        day: 'día',
        days: 'días',
        address: 'Dirección',
        dayAbbreviation: 'd',
        hourAbbreviation: 'h',
        minuteAbbreviation: 'm',
        secondAbbreviation: 's',
        workEmail: 'correo electrónico de trabajo',
        destination: 'Destino',
        subrate: 'Subtasa',
        perDiem: 'Per diem',
        validate: 'Validar',
        downloadReport: () => ({
            one: 'Descargar informe',
            other: 'Descargar informes',
        }),
        downloadReceipt: () => ({
            one: 'Descargar recibo',
            other: 'Descargar recibos',
        }),
        downloadAsCSV: 'Descargar como CSV',
        submitViaPDF: 'Enviar por PDF',
        print: 'Imprimir',
        help: 'Ayuda',
        collapsed: 'Contraído',
        expand: 'Expandir',
        expanded: 'Expandido',
        expenseReport: 'Informe de Gastos',
        rateOutOfPolicy: 'Tasa fuera de póliza',
        leaveWorkspace: 'Salir del espacio de trabajo',
        leaveWorkspaceTitle: (workspaceName: string) => `¿Salir de ${workspaceName}?`,
        leaveWorkspaceConfirmation: 'Si sales de este espacio de trabajo, no podrás enviar gastos en él.',
        leaveWorkspaceConfirmationAuditor: 'Si sales de este espacio de trabajo, no podrás ver sus informes y configuraciones.',
        leaveWorkspaceConfirmationAdmin: 'Si sales de este espacio de trabajo, no podrás gestionar su configuración.',
        leaveWorkspaceConfirmationApprover: (workspaceOwner: string) =>
            `Si sales de este espacio de trabajo, serás reemplazado en el flujo de aprobación por ${workspaceOwner}, el propietario del espacio de trabajo.`,
        leaveWorkspaceConfirmationExporter: (workspaceOwner: string) =>
            `Si sales de este espacio de trabajo, serás reemplazado como el exportador preferido por ${workspaceOwner}, el propietario del espacio de trabajo.`,
        leaveWorkspaceConfirmationTechContact: (workspaceOwner: string) =>
            `Si dejas este espacio de trabajo, serás reemplazado como el contacto técnico por ${workspaceOwner}, el propietario del espacio de trabajo.`,
        leaveWorkspaceReimburser:
            'No puedes salir de este espacio de trabajo como reembolsador. Por favor, establece un nuevo reembolsador en Espacios de trabajo > Realizar o rastrear pagos y luego inténtalo de nuevo.',
        reimbursable: 'Reembolsable',
        nonReimbursable: 'No reembolsable',
        editYourProfile: 'Edita tu perfil',
        comments: 'Comentarios',
        sharedIn: 'Compartido en',
        unreported: 'No reportado',
        invoice: 'Factura',
        expense: 'Gasto',
        chat: 'Chat',
        task: 'Tarea',
        trip: 'Viaje',
        apply: 'Aplicar',
        status: 'Estado',
        on: 'El',
        before: 'Antes',
        after: 'Después',
        range: 'Rango',
        reschedule: 'Reprogramar',
        general: 'General',
        workspacesTabTitle: 'Espacios',
        headsUp: '¡Atención!',
        submitTo: 'Enviar a',
        forwardTo: 'Reenviar a',
        approvalLimit: 'Límite de aprobación',
        overLimitForwardTo: 'Reenviar si excede el límite',
        merge: 'Fusionar',
        none: 'Ninguno',
        unstableInternetConnection: 'Conexión a internet inestable. Por favor, revisa tu red e inténtalo de nuevo.',
        enableGlobalReimbursements: 'Habilitar Reembolsos Globales',
        corpayPayModalTitle: 'Pagar informe',
        corpayPayModalPrompt:
            'Esta persona que envió el informe tiene una cuenta bancaria que no es en USD. Habilita los reembolsos globales para pagar el informe, o pídele que añada una cuenta bancaria en USD.',
        purchaseAmount: 'Importe de compra',
        convertedAmount: 'Importe convertido',
        originalAmount: 'Importe original',
        frequency: 'Frecuencia',
        link: 'Enlace',
        pinned: 'Fijado',
        read: 'Leído',
        copyToClipboard: 'Copiar al portapapeles',
        thisIsTakingLongerThanExpected: 'Está tardando más de lo esperado...',
        domains: 'Dominios',
        duplicate: 'Duplicar',
        duplicated: 'Duplicado',
        duplicateExpense: 'Duplicar gasto',
        duplicateReport: 'Duplicar informe',
        copyOfReportName: (reportName: string) => `Copia de ${reportName}`,
        exchangeRate: 'Tipo de cambio',
        reimbursableTotal: 'Total reembolsable',
        nonReimbursableTotal: 'Total no reembolsable',
        internationalReimbursementIDs: 'IDs de reembolso internacional',
        amountDebited: 'Importe debitado',
        amountReimbursed: 'Importe reembolsado',
        opensInNewTab: 'Se abre en una nueva pestaña',
        locked: 'Bloqueado',
        month: 'Monat',
        week: 'Semana',
        year: 'Año',
        quarter: 'Trimestre',
        concierge: {
            subtitle: 'Tu asistente de IA personal',
            welcomeDescription: 'Concierge puede responder preguntas, actualizar gastos y mucho más.',
            viewChatHistory: 'Ver historial del chat',
            hideChatHistory: 'Ocultar historial del chat',
            askNewQuestion: 'Haz una nueva pregunta',
            newChat: 'Nuevo chat',
            composerPlaceholders: {
                spendLastMonth: '¿Cuánto gasté el mes pasado?',
                topExpenses: 'Muéstrame mis mayores gastos de este mes',
                spendDrivers: '¿Qué impulsó mi gasto el trimestre pasado?',
                travelSpendChange: '¿Cómo cambió mi gasto en viajes desde el mes pasado?',
                topSpender: '¿Quién gastó más este mes?',
                missingCategory: '¿Qué gastos no tienen categoría?',
                awaitingApproval: '¿Qué informes están esperando mi aprobación?',
                notReimbursed: '¿Qué no se me ha reembolsado todavía?',
                unsubmitted: '¿Cuáles de mis gastos siguen sin enviarse?',
                leftToPay: '¿Qué queda por pagar este mes?',
                createExpense: 'Crea un gasto de $30 por un almuerzo',
                combineExpenses: 'Combina todos mis gastos abiertos en un informe',
                exportPdf: 'Exporta mi último informe a PDF',
                exportCsv: 'Dame un CSV de mis gastos de más de $50',
            },
        },
        vacationDelegate: 'Delegado de vacaciones',
        expensifyLogo: 'Logo de Expensify',
        approver: 'Aprobador',
        goToConcierge: 'Ir a Concierge',
        allSet: '¡Todo listo!',
        enterDigitLabel: ({digitIndex, totalDigits}: {digitIndex: number; totalDigits: number}) => `introducir dígito ${digitIndex} de ${totalDigits}`,
        currentOfTotal: ({current, total}: {current: number; total: number}) => `${current} de ${total}`,
        apiKey: 'Clave API',
        editor: 'Editor',
        restrictions: 'Restricciones',
        tryAgain: 'Inténtalo de nuevo',
        tagGLCode: 'Etiquetar código GL',
        off: 'Desactivado',
        commuter: 'viajero diario',
        noResultsFoundSubtitle: 'Sin resultados. Intenta ajustar tus filtros o la búsqueda.',
        exportsTo: 'Exporta a',
        shareReport: 'Compartir informe',
        reportShared: 'Informe compartido',
        dayCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} día`,
            other: (count: number) => `${formattedCount ?? count} días`,
        }),
        hourCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} hora`,
            other: (count: number) => `${formattedCount ?? count} horas`,
        }),
        minuteCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} minuto`,
            other: (count: number) => `${formattedCount ?? count} minutos`,
        }),
        amount: 'Importe',
        submitter: 'Remitente',
        clearField: (fieldName: string) => `Borrar ${fieldName}`,
        merchants: 'Comercios',
        spenders: 'Gastadores',
        previousExpense: 'Gasto anterior',
        nextExpense: 'Gasto siguiente',
        previousReport: 'Informe anterior',
        nextReport: 'Informe siguiente',
    },
    socials: {
        podcast: 'Síguenos en Podcast',
        twitter: 'Síguenos en Twitter',
        instagram: 'Síguenos en Instagram',
        facebook: 'Síguenos en Facebook',
        linkedin: 'Síguenos en LinkedIn',
    },
    concierge: {
        hasAnAnswer: '¡Concierge tiene una respuesta!',
        collapseReasoning: 'Contraer razonamiento',
        expandReasoning: 'Expandir razonamiento',
        enableNotifications: {
            prompt: '¿Quieres que te avisemos cuando Concierge responda?',
            cta: 'Notificar',
        },
        feedback: {prompt: '¿Te ha sido útil?', useful: 'Respuesta útil', notUseful: 'Respuesta poco útil', thanks: '¡Gracias por tus comentarios!'},
    },
    supportalNoAccess: {
        title: 'No tan rápido',
        descriptionWithCommand: (command) =>
            `No estás autorizado para realizar esta acción cuando el soporte ha iniciado sesión (comando: ${command ?? ''}). Si crees que Success debería poder realizar esta acción, inicia una conversación en Slack.`,
    },
    lockedAccount: {
        title: 'Cuenta Bloqueada',
        description: 'No puedes completar esta acción porque esta cuenta ha sido bloqueada. Para obtener más información, escribe a concierge@expensify.com.',
    },
    connectionComplete: {
        title: 'Conexión completa',
        supportingText: 'Ya puedes cerrar esta página y volver a la App de Expensify.',
    },
    location: {
        useCurrent: 'Usar ubicación actual',
        notFound: 'No pudimos encontrar tu ubicación. Inténtalo de nuevo o introduce una dirección manualmente.',
        permissionDenied: 'Parece que has denegado el permiso a tu ubicación.',
        please: 'Por favor,',
        allowPermission: 'habilita el permiso de ubicación en la configuración',
        tryAgain: 'e inténtalo de nuevo.',
    },
    contact: {
        importContacts: 'Importar contactos',
        importContactsTitle: 'Importa tus contactos',
        importContactsText: 'Importa contactos desde tu teléfono para que tus personas favoritas siempre estén a un toque de distancia.',
        importContactsExplanation: 'para que tus personas favoritas estén siempre a un toque de distancia.',
        importContactsNativeText: '¡Solo un paso más! Danos luz verde para importar tus contactos.',
    },
    anonymousReportFooter: {
        logoTagline: 'Únete a la discusión.',
    },
    attachmentPicker: {
        cameraPermissionRequired: 'Permiso para acceder a la cámara',
        expensifyDoesNotHaveAccessToCamera: 'Expensify no puede tomar fotos sin acceso a la cámara. Haz click en configuración para actualizar los permisos.',
        attachmentError: 'Error al adjuntar archivo',
        errorWhileSelectingAttachment: 'Se ha producido un error al seleccionar un archivo adjunto. Por favor, inténtalo de nuevo.',
        errorWhileSelectingCorruptedAttachment: 'Se ha producido un error al seleccionar un archivo adjunto corrupto. Por favor, inténtalo con otro archivo.',
        errorWhileConvertingImage: 'No hemos podido procesar esta imagen. Inténtalo de nuevo o sube la foto en un formato diferente.',
        takePhoto: 'Hacer una foto',
        retake: 'Repetir',
        usePhoto: 'Usar foto',
        capturedPhotoPreview: 'Vista previa de la foto',
        photoTakenAnnouncement: 'Foto tomada. Elige Repetir o Usar foto.',
        chooseFromGallery: 'Elegir de la galería',
        chooseDocument: 'Elegir un archivo',
        attachmentTooLarge: 'Archivo adjunto demasiado grande',
        sizeExceeded: 'El archivo adjunto supera el límite de 24 MB.',
        sizeExceededWithLimit: (maxUploadSizeInMB) => `El archivo adjunto supera el límite de ${maxUploadSizeInMB} MB.`,
        attachmentTooSmall: 'Archivo adjunto demasiado pequeño',
        sizeNotMet: 'El archivo adjunto debe ser más grande que 240 bytes.',
        wrongFileType: 'Tipo de archivo inválido',
        notAllowedExtension: 'Este tipo de archivo no es compatible',
        folderNotAllowedMessage: 'Subir una carpeta no está permitido. Prueba con otro archivo.',
        protectedPDFNotSupported: 'Los PDFs con contraseña no son compatibles',
        attachmentImageResized: 'Se ha cambiado el tamaño de esta imagen para obtener una vista previa. Descargar para resolución completa.',
        attachmentImageTooLarge: 'Esta imagen es demasiado grande para obtener una vista previa antes de subirla.',
        imageDimensionsTooLarge: 'Las dimensiones de la imagen son demasiado grandes para procesar. Por favor, usa una imagen más pequeña.',
        tooManyFiles: (fileLimit: number) => `Solamente puedes suber ${fileLimit} archivos a la vez.`,
        fileAlreadyAdded: 'Ya se añadió un archivo con el mismo nombre.',
        sizeExceededWithValue: (maxUploadSizeInMB) => `El archivo supera los ${maxUploadSizeInMB} MB. Por favor, vuelve a intentarlo.`,
        someFilesCantBeUploaded: 'Algunos archivos no se pueden subir',
        sizeLimitExceeded: (maxUploadSizeInMB) => `Los archivos deben ser menores a ${maxUploadSizeInMB} MB. Los archivos más grandes no se subirán.`,
        maxFileLimitExceeded: 'Puedes subir hasta 30 recibos a la vez. Los extras no se subirán.',
        unsupportedFileType: (fileType) => `${fileType} archivos no son compatibles. Solo se subirán los archivos compatibles.`,
        learnMoreAboutSupportedFiles: 'Obtén más información sobre los formatos compatibles.',
        passwordProtected: 'Los PDFs con contraseña no son compatibles. Solo se subirán los archivos compatibles',
    },
    dropzone: {
        addAttachments: 'Añadir archivos adjuntos',
        addReceipt: 'Añadir recibo',
        scanReceipts: 'Escanear recibos',
        replaceReceipt: 'Reemplazar recibo',
    },
    filePicker: {
        fileError: 'Error de archivo',
        errorWhileSelectingFile: 'An error occurred while selecting an file. Please try again.',
    },
    avatarCropModal: {
        title: 'Editar foto',
        description: 'Arrastra, haz zoom y rota tu imagen para que quede como te gusta.',
    },
    composer: {
        noExtensionFoundForMimeType: 'No se encontró una extension para este tipo de contenido',
        problemGettingImageYouPasted: 'Ha ocurrido un problema al obtener la imagen que has pegado',
        commentExceededMaxLength: (formattedMaxLength) => `El comentario debe tener máximo ${formattedMaxLength} caracteres.`,
        taskTitleExceededMaxLength: (formattedMaxLength) => `La longitud máxima del título de una tarea es de ${formattedMaxLength} caracteres.`,
    },
    deeplinkWrapper: {
        launching: 'Cargando Expensify',
        expired: 'Tu sesión ha expirado.',
        signIn: 'Por favor, inicia sesión de nuevo.',
        notValid: 'Enlace no válido.',
        sessionMismatch: 'El enlace que has pulsado no es válido para tu sesión actual.',
        switchAccount: {
            title: '¿Cambiar de cuenta?',
            prompt: ({newEmail, currentEmail}: {newEmail: string; currentEmail: string}) =>
                `Has iniciado sesión como ${currentEmail}. Esta acción hará que inicies sesión como ${newEmail} en su lugar.`,
            confirm: 'Cambiar de cuenta',
            staySignedIn: 'No cambies de cuenta',
        },
    },
    multifactorAuthentication: {
        reviewTransaction: {
            reviewTransaction: 'Revisar transacción',
            pleaseReview: 'Por favor revisa esta transacción',
            requiresYourReview: 'Una transacción con la tarjeta Expensify requiere tu revisión a continuación.',
            transactionDetails: 'Detalles de la transacción',
            attemptedTransaction: 'Intento de transacción',
            deny: 'Rechazar',
            approve: 'Aprobar',
            denyTransaction: 'Rechazar transacción',
            transactionDenied: 'Transacción rechazada',
            transactionApproved: '¡Transacción aprobada!',
            areYouSureToDeny: '¿Estás seguro? La transacción será rechazada si cierras esta pantalla.',
            youCanTryAgainAtMerchantOrReachOut: 'Puedes intentarlo de nuevo en el comercio. Si no realizaste esta transacción, comunícate con Concierge para reportar un posible fraude.',
            youNeedToTryAgainAtMerchant: 'Esta transacción no fue verificada, por lo que la hemos rechazado. Necesitarás intentarlo de nuevo en el comercio.',
            goBackToTheMerchant: 'Regresa al sitio del comercio para continuar la transacción.',
            transactionFailed: 'Transacción fallida',
            transactionCouldNotBeCompleted: 'Su transacción no pudo ser completada. Por favor, inténtelo de nuevo en el comercio.',
            transactionCouldNotBeCompletedReachOut:
                'Su transacción no pudo ser completada. Si usted no intentó esta transacción, <concierge-link>póngase en contacto con el Concierge</concierge-link> para reportar un posible fraude.',
            reviewFailed: 'Revisión fallida',
            alreadyReviewedSubtitle:
                'Ya ha revisado esta transacción. Por favor, revise su <transaction-history-link>historial de transacciones</transaction-history-link> o contacte a <concierge-link>Concierge</concierge-link> para reportar cualquier problema.',
        },
        fraudReview: {
            doYouRecognizeTransaction: '¿Reconoces esta transacción?',
            weDeclinedSuspiciousTransaction: 'Hemos rechazado una transacción sospechosa con tu Tarjeta Expensify. Revisa los detalles e indícanos si la reconoces.',
            unrecognizedButton: 'No, no he sido yo',
            recognizedButton: 'Sí, la reconozco',
            tryAgain: 'Inténtalo de nuevo',
            giveItAnotherTry: 'Vuelve a intentarlo',
            thankYouForConfirming: 'Gracias por confirmar que has realizado esta transacción. Inténtalo de nuevo en el comercio.',
            ifYouCloseWeWillFreezeCard: 'Si cierras esta pantalla, tendremos que congelar tu tarjeta. Tendrás que descongelarla para volver a usarla.',
        },
        unsupportedDevice: {
            unsupportedDevice: 'Dispositivo no compatible',
            pleaseDownloadMobileApp: `Esta acción no está soportada en tu dispositivo. Por favor descarga la aplicación de Expensify desde la <a href="${CONST.APP_DOWNLOAD_LINKS.IOS}">App Store</a> o <a href="${CONST.APP_DOWNLOAD_LINKS.ANDROID}">Google Play Store</a> e inténtalo de nuevo.`,
            pleaseUseWebApp: `Esta acción no está soportada en tu dispositivo. Por favor usa la <a href="${CONST.NEW_EXPENSIFY_URL}">aplicación web de Expensify</a> e inténtalo de nuevo.`,
        },
        biometricsTest: {
            biometricsTest: 'Prueba de biometría',
            authenticationSuccessful: 'Autenticación exitosa',
            successfullyAuthenticatedUsing: (authType) => `Te has autenticado exitosamente con ${authType}.`,
            troubleshootBiometricsStatus: ({status}) => `Biometría (${status})`,
            statusNeverRegistered: 'Nunca registrado',
            statusNotRegistered: 'No registrado',
            statusRegisteredThisDevice: 'Registrado',
            statusRegisteredOtherDevice: () => ({one: 'Otro dispositivo registrado', other: 'Otros dispositivos registrados'}),
            yourAttemptWasUnsuccessful: 'Tu intento de autenticación fue fallido.',
            youCouldNotBeAuthenticated: 'No se pudo autenticar',
            areYouSureToReject: '¿Estás seguro? El intento de autenticación será rechazado si cierras esta pantalla.',
            rejectAuthentication: 'Rechazar autenticación',
            test: 'Prueba',
            biometricsAuthentication: 'Autenticación biométrica',
            authType: {
                unknown: 'Desconocido',
                none: 'Ninguno',
                credentials: 'Credenciales',
                biometrics: 'Biometría',
                faceId: 'Face ID',
                touchId: 'Touch ID',
                opticId: 'Optic ID',
                passkey: 'Passkey',
            },
        },
        verificationFailed: 'Verificación fallida',
        pleaseEnableInSystemSettings: {
            start: 'Por favor, activa la verificación de rostro/huella digital o establece un código de acceso en tus ',
            link: 'ajustes del sistema',
            end: '.',
        },
        oops: 'Ups, algo salió mal',
        looksLikeYouRanOutOfTime: '¡Parece que se te acabó el tiempo! Por favor, inténtalo de nuevo en el comercio.',
        youRanOutOfTime: 'Se te acabó el tiempo',
        letsVerifyItsYou: 'Verifiquemos que eres tú',
        nowLetsAuthenticateYou: 'Vamos a validarte...',
        letsAuthenticateYou: 'Validando...',
        verifyYourself: {biometrics: 'Verifícate con tu rostro o huella dactilar', passkeys: 'Verifícate con una passkey'},
        enableQuickVerification: {
            biometrics: 'Activa la verificación rápida y segura usando tu rostro o huella dactilar. No se requieren contraseñas ni códigos.',
            passkeys: 'Habilita una verificación rápida y segura usando una passkey. No se requieren contraseñas ni códigos.',
        },
        revoke: {
            revoke: 'Revocar',
            title: 'Reconocimiento facial/huella digital y claves de acceso',
            explanation:
                'La verificación mediante rostro/huella dactilar o passkey está activada en uno o más dispositivos. Revocar el acceso requerirá un código de seguridad para la próxima verificación en ese dispositivo.',
            confirmationPrompt: '¿Estás seguro? Necesitarás un código de seguridad para la próxima verificación en ese dispositivo.',
            confirmationPromptThisDevice: '¿Estás seguro? Necesitarás un código de seguridad para la próxima verificación en este dispositivo.',
            confirmationPromptMultiple: '¿Seguro? Necesitarás un código de seguridad para la próxima verificación en esos dispositivos.',
            confirmationPromptAll: '¿Estás seguro? Necesitarás un código de seguridad para la próxima verificación en cualquier dispositivo.',
            cta: 'Revocar acceso',
            ctaAll: 'Revocar todo',
            noDevices:
                'No tienes ningún dispositivo registrado para la verificación mediante reconocimiento facial, huella digital o clave de acceso. Si registras alguno, podrás revocar ese acceso aquí.',
            dismiss: 'Entendido',
            error: 'La solicitud ha fallado. Inténtalo de nuevo más tarde.',
            thisDevice: 'Este dispositivo',
            otherDevices: ({count}: {count: number}) => {
                const numberWords = ['un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
                const displayCount = count >= 1 && count <= 9 ? numberWords.at(count - 1) : `${count}`;
                return {
                    one: 'Otro dispositivo',
                    other: `Otros ${displayCount} dispositivos`,
                };
            },
        },
        setPin: {
            didNotShipCard: 'No enviamos tu tarjeta. Por favor, inténtalo de nuevo.',
        },
        revealPin: {
            couldNotReveal: 'No pudimos revelar tu PIN. Por favor, inténtalo de nuevo.',
        },
        changePin: {
            didNotChange: 'No pudimos cambiar tu PIN. Por favor, inténtalo de nuevo.',
        },
        addToWallet: {
            failedHeader: 'No se pudo añadir la tarjeta',
            failedTitle: 'No hemos podido añadir tu tarjeta a tu cartera',
            failedSubtitle: 'Algo salió mal al añadir la tarjeta. Si ya está en tu cartera, puedes usarla allí.',
        },
        revealCardDetail: {couldNotReveal: 'No hemos podido mostrar los datos de tu tarjeta. Por favor, inténtalo de nuevo.'},
    },
    validateCodeModal: {
        successfulSignInTitle: 'Abracadabra,\n¡sesión iniciada!',
        successfulSignInDescription: 'Vuelve a la pestaña original para continuar.',
        title: 'Aquí tienes tu código de seguridad',
        or: ', ¡o',
        doNotShare: '¡No compartas tu código con nadie.\nExpensify nunca te lo pedirá.',
        description: 'Por favor, introduce el código utilizando el dispositivo\nen el que se solicitó originalmente',
        signInHere: 'simplemente inicia sesión aquí',
        expiredCodeTitle: 'El código de seguridad ha caducado',
        expiredCodeDescription: 'Vuelve al dispositivo original y solicita un código nuevo',
        successfulNewCodeRequest: 'Código solicitado. Por favor, comprueba tu dispositivo.',
        tfaRequiredTitle: 'Se requiere autenticación\nde dos factores',
        tfaRequiredDescription: 'Por favor, introduce el código de autenticación de dos factores\ndonde estás intentando iniciar sesión.',
        requestOneHere: 'solicite uno aquí.',
    },
    moneyRequestConfirmationList: {
        paidBy: 'Pagado por',
        whatsItFor: '¿Para qué es?',
    },
    selectionList: {
        nameEmailOrPhoneNumber: 'Nombre, correo electrónico o número de teléfono',
        findMember: 'Encuentra un miembro',
        searchForSomeone: 'Busca a alguien',
        userSelected: (username: string) => `${username} seleccionado`,
    },
    emptyList: {
        [CONST.IOU.TYPE.CREATE]: {
            title: 'Presenta un gasto, recomienda a tu equipo',
            subtitleText: '¿Quieres que tu equipo también use Expensify? Simplemente envíale un gasto y nosotros nos encargaremos del resto.',
        },
    },
    videoChatButtonAndMenu: {
        tooltip: 'Programar una llamada',
    },
    hello: 'Hola',
    phoneCountryCode: '34',
    welcomeText: {
        getStarted: 'Comience a continuación.',
        anotherLoginPageIsOpen: 'Otra página de inicio de sesión está abierta.',
        anotherLoginPageIsOpenExplanation: 'Ha abierto la página de inicio de sesión en una pestaña separada. Inicie sesión desde esa pestaña específica.',
        welcome: '¡Bienvenido!',
        welcomeWithoutExclamation: 'Bienvenido',
        phrase2: 'El dinero habla. Y ahora que chat y pagos están en un mismo lugar, es también fácil.',
        phrase3: 'Tus pagos llegan tan rápido como tus mensajes.',
        enterPassword: 'Por favor, introduce tu contraseña',
        welcomeNewFace: (login) => `${login}, siempre es genial ver una cara nueva por aquí!`,
        welcomeEnterSecurityCode: (login: string) => `Introduce el código de seguridad enviado a ${login}. Debería llegar en uno o dos minutos.`,
    },
    login: {
        hero: {
            header: 'Viajes y gastos, a la velocidad del chat',
            body: 'Bienvenido a la próxima generación de Expensify, donde tus viajes y gastos avanzan más rápido con la ayuda de un chat contextual en tiempo real.',
        },
    },
    samlSignIn: {
        welcomeSAMLEnabled: 'Continua iniciando sesión con el inicio de sesión único:',
        orContinueWithSecurityCode: 'También puedes iniciar sesión con un código de seguridad',
        useSingleSignOn: 'Usar el inicio de sesión único',
        useSecurityCode: 'Usar código de seguridad',
        launching: 'Cargando...',
        oneMoment: 'Un momento mientras te redirigimos al portal de inicio de sesión único de tu empresa.',
    },
    reportActionCompose: {
        dropToUpload: 'Suelta el archivo aquí para compartirlo',
        sendAttachment: 'Enviar adjunto',
        addAttachment: 'Añadir archivo adjunto',
        writeSomething: 'Escribe algo...',
        blockedFromConcierge: 'Comunicación no permitida',
        askConciergeToUpdate: 'Prueba "Actualizar un gasto"...',
        askConciergeToCorrect: 'Prueba "Corregir un gasto"...',
        askConciergeForHelp: 'Pide ayuda a Concierge AI...',
        fileUploadFailed: 'Subida fallida. El archivo no es compatible.',
        localTime: (user, time) => `Son las ${time} para ${user}`,
        edited: '(editado)',
        emoji: 'Emoji',
        collapse: 'Colapsar',
        expand: 'Expandir',
    },
    reportActionContextMenu: {
        copyMessage: 'Copiar mensaje',
        copied: '¡Copiado!',
        copyLink: 'Copiar enlace',
        copyURLToClipboard: 'Copiar URL al portapapeles',
        copyEmailToClipboard: 'Copiar correo electrónico al portapapeles',
        markAsUnread: 'Marcar como no leído',
        markAsRead: 'Marcar como leído',
        editAction: (action) => `Editar ${action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU ? 'gasto' : 'comentario'}`,
        deleteAction: (action) => {
            let type = 'comentario';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'gasto';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'informe';
            }
            return `Eliminar ${type}`;
        },
        deleteConfirmation: (action) => {
            let type = 'comentario';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'gasto';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'informe';
            }
            return `¿Estás seguro de que quieres eliminar este ${type}?${action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW ? ' Todos los gastos de este informe quedarán sin reportar.' : ''}`;
        },
        onlyVisible: 'Visible sólo para',
        explain: 'Explicar',
        explainMessage: 'Por favor explícame esto.',
        replyInThread: 'Responder en el hilo',
        joinThread: 'Unirse al hilo',
        leaveThread: 'Dejar hilo',
        copyOnyxData: 'Copiar datos de Onyx',
        viewAgentZeroTrace: 'Ver rastreo de AgentZero',
        flagAsOffensive: 'Marcar como ofensivo',
        menu: 'Menú',
    },
    emojiReactions: {
        addReactionTooltip: 'Añadir una reacción',
        reactedWith: 'reaccionó con',
    },
    reportActionsView: {
        beginningOfArchivedRoom: (reportName, reportDetailsLink) =>
            `Te perdiste la fiesta en <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>, no hay nada que ver aquí.`,
        beginningOfChatHistoryDomainRoom: (domainRoom) =>
            `Este chat es con todos los miembros de Expensify en el dominio <strong>${domainRoom}</strong>. Úsalo para chatear con colegas, compartir consejos y hacer preguntas.`,
        beginningOfChatHistoryAdminRoom: (workspaceName) =>
            `Este chat es con los administradores del espacio de trabajo <strong>${workspaceName}</strong>. Úsalo para hablar sobre la configuración del espacio de trabajo y más.`,
        beginningOfChatHistoryAnnounceRoom: (workspaceName) =>
            `Este chat es con todos en <strong>${workspaceName}</strong>. Úsalo para hablar sobre la configuración del espacio de trabajo y más.`,
        beginningOfChatHistoryUserRoom: (reportName, reportDetailsLink) =>
            `Esta sala de chat es para cualquier cosa relacionada con <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>.`,
        beginningOfChatHistoryInvoiceRoom: (invoicePayer, invoiceReceiver) =>
            `Este chat es para facturas entre <strong>${invoicePayer}</strong> y <strong>${invoiceReceiver}</strong>. Usa el botón + para enviar una factura.`,
        beginningOfChatHistory: (users) => `Este chat es con ${users}.`,
        beginningOfChatHistoryPolicyExpenseChat: (workspaceName, submitterDisplayName) =>
            `Aquí es donde <strong>${submitterDisplayName}</strong> enviará los gastos al espacio de trabajo <strong>${workspaceName}</strong>. Solo usa el botón +.`,
        beginningOfChatHistoryPolicyExpenseChatTrack: 'Aquí es donde harás seguimiento de los gastos',
        beginningOfChatHistorySelfDM: 'Este es tu espacio personal. Úsalo para notas, tareas, borradores y recordatorios.',
        beginningOfChatHistorySystemDM: '¡Bienvenido! Vamos a configurar tu cuenta.',
        chatWithAccountManager: 'Chatea con tu gestor de cuenta aquí',
        askMeAnything: '¡Pregúntame lo que quieras!',
        sayHello: '¡Saluda!',
        yourSpace: 'Tu espacio',
        welcomeToRoom: (roomName) => `¡Bienvenido a ${roomName}!`,
        usePlusButton: (additionalText) => ` Usa el botón + para ${additionalText} un gasto`,
        askConcierge: 'Concierge puede responder preguntas, actualizar gastos y mucho más.',
        conciergeSupport: 'Tu agente personal de IA',
        create: 'crear',
        iouTypes: {
            pay: 'pagar',
            split: 'dividir',
            submit: 'presentar',
            track: 'rastrear',
            invoice: 'facturar',
        },
    },
    adminOnlyCanPost: 'Solo los administradores pueden enviar mensajes en esta sala.',
    readOnlyConversation: 'Esta conversación es de solo lectura.',
    reportAction: {
        asCopilot: 'como copiloto de',
        assistedBy: (agentName: string) => `asistido por ${agentName}`,
        humanSupportAgent: 'un agente de soporte humano',
        harvestCreatedExpenseReport: (reportUrl, reportName) =>
            `creó este informe para contener todos los gastos de <a href="${reportUrl}">${reportName}</a> que no se pudieron enviar con la frecuencia que elegiste`,
        createdReportForUnapprovedTransactions: (reportUrl, reportName, reportID, isReportDeleted) =>
            isReportDeleted
                ? `creó este informe para cualquier gasto retenido del informe eliminado #${reportID}`
                : `creó este informe para cualquier gasto retenido de <a href="${reportUrl}">${reportName}</a>`,
        createdReportForPartialApproval: (reportUrl, reportName, reportID, isReportDeleted) =>
            isReportDeleted
                ? `creó este informe para los gastos pendientes de revisión del informe eliminado #${reportID}`
                : `creó este informe para los gastos pendientes de revisión de <a href="${reportUrl}">${reportName}</a>`,
    },
    mentionSuggestions: {
        hereAlternateText: 'Notificar a todos en esta conversación',
    },
    newMessages: 'Mensajes nuevos',
    latestMessages: 'Últimos mensajes',
    youHaveBeenBanned: 'Nota: Se te ha prohibido comunicarte en este canal',
    reportTypingIndicator: {
        isTyping: 'está escribiendo...',
        areTyping: 'están escribiendo...',
        multipleMembers: 'Varios miembros',
    },
    reportArchiveReasons: {
        [CONST.REPORT.ARCHIVE_REASON.DEFAULT]: 'Esta sala de chat ha sido eliminada.',
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED]: ({displayName}) => `Este chat está desactivado porque ${displayName} ha cerrado tu cuenta.`,
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_MERGED]: ({displayName, oldDisplayName}) => `Este chat está desactivado porque ${oldDisplayName} ha combinado tu cuenta con ${displayName}`,
        [CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY]: ({displayName, policyName, shouldUseYou = false}) =>
            shouldUseYou
                ? `Este chat ya no está activo porque <strong>tu</strong> ya no eres miembro del espacio de trabajo ${policyName}.`
                : `Este chat está desactivado porque ${displayName} ha dejado de ser miembro del espacio de trabajo ${policyName}.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED]: ({policyName}) => `Este chat está desactivado porque el espacio de trabajo ${policyName} se ha eliminado.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_ARCHIVED]: ({policyName}) => `Este chat está desactivado porque ${policyName} es un espacio de trabajo archivado.`,
        [CONST.REPORT.ARCHIVE_REASON.INVOICE_RECEIVER_POLICY_DELETED]: ({policyName}) => `Este chat está desactivado porque el espacio de trabajo ${policyName} se ha eliminado.`,
        [CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED]: 'Esta reserva está archivada.',
    },
    writeCapabilityPage: {
        label: 'Quién puede postear',
        writeCapability: {
            all: 'Todos los miembros',
            admins: 'Solo administradores',
        },
    },
    supportalSwitcher: {
        title: 'Supportal en otra cuenta',
        navigationLabel: 'Supportal',
        emailLabel: 'Dirección de correo electrónico',
        reasonLabel: 'Motivo de inicio de sesión en soporte',
        reasonHint: 'No se han encontrado tickets recientes para esta cuenta.',
        login: 'Inicia sesión',
    },
    sidebarScreen: {
        buttonFind: 'Encuentre algo...',
        buttonMySettings: 'Mi configuración',
        fabNewChat: 'Iniciar chat',
        fabScanReceiptExplained: 'Escanear recibo',
        chatPinned: 'Chat fijado',
        draftedMessage: 'Mensaje borrador',
        listOfChatMessages: 'Lista de mensajes del chat',
        listOfChats: 'lista de chats',
        saveTheWorld: 'Salvar el mundo',
        tooltip: '¡Comienza aquí!',
    },
    homePage: {
        toDos: 'Tareas pendientes',
        timeSensitiveSection: {
            title: 'Requiere atención inmediata',
            ctaFix: 'Corrige',
            fixCompanyCardConnection: {
                title: ({feedName}: {feedName: string}) => (feedName ? `Reconectar la tarjeta corporativa de ${feedName}` : 'Reconectar la tarjeta corporativa'),
                defaultSubtitle: 'Espacio de trabajo',
                subtitle: ({policyName}: {policyName: string}) => policyName,
            },
            fixPersonalCardConnection: {
                title: ({cardName}: {cardName?: string}) => (cardName ? `Arreglar la conexión de la tarjeta personal de ${cardName}` : 'Arreglar la conexión de la tarjeta personal'),
                subtitle: 'Billetera',
            },
            fixPolicyConnection: {
                title: ({integrationName}: {integrationName: string}) => `Reconectar con ${integrationName}`,
                defaultSubtitle: 'Espacio de trabajo',
                subtitle: ({policyName}: {policyName: string}) => policyName,
            },
            addShippingAddress: {title: 'Necesitamos tu dirección de envío', subtitle: 'Proporciona una dirección para recibir tu Tarjeta Expensify.', cta: 'Añade'},
            addVirtualCardPersonalDetails: {title: 'Añade tus datos para ver y empezar a usar tu Tarjeta Expensify.', subtitle: 'Tarjeta Expensify', cta: 'Añade'},
            addPaymentCard: {
                title: 'Añade una tarjeta de pago para seguir usando Expensify',
                subtitle: 'Cuenta > Suscripción',
                cta: 'Añadir',
            },
            addBankAccount: {title: 'Añade una cuenta bancaria para recibir el reembolso'},
            addDepositAccount: {title: 'Añade una cuenta bancaria para recibir pagos'},
            activateCard: {
                title: 'Activa tu Tarjeta Expensify',
                subtitle: 'Valida tu tarjeta y empieza a gastar.',
                cta: 'Activa',
            },
            confirmDigitalWalletAddition: {
                subtitle: 'Tarjeta Expensify',
            },
            reviewCardFraud: {
                title: 'Revisa un posible fraude en tu tarjeta Expensify',
                titleWithDetails: ({amount, merchant}: {amount: string; merchant: string}) => `Revisa ${amount} en posible fraude en ${merchant}`,
                subtitle: 'Tarjeta Expensify',
                cta: 'Revisar',
            },
            addHomeAddress: {title: 'Añade tu dirección de casa para el seguimiento de distancia', subtitle: 'Cuenta', cta: 'Añade'},
            fixFailedBilling: {
                title: 'No pudimos cobrar a la tarjeta registrada.',
                subtitle: 'Suscripción',
            },
            unlockBankAccount: {
                workspaceTitle: 'Tu cuenta bancaria empresarial ha sido bloqueada',
                personalTitle: 'Tu cuenta bancaria ha sido bloqueada',
                workspaceSubtitle: ({policyName}: {policyName: string}) => policyName,
                personalSubtitle: 'Billetera',
            },
            enterSignerInfo: {title: 'Se necesita la información del firmante', subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Cuenta bancaria ${bankAccountLastFour}`},
            payOverdueInvoice: {
                cta: 'Revisar',
                dueSoonTitle: ({date}: {date: string}) => `Paga tu factura antes del ${date} para evitar la interrupción del servicio`,
                overdueTitle: 'Tu pago está vencido, por favor paga tu factura',
            },
            renewSubscription: {
                title: 'Activa la renovación automática para mantener tu precio actual',
                subtitle: ({date}: {date: string}) => `La suscripción termina el ${date}`,
                cta: 'Gestionar',
            },
            emailDeliveryFailure: {title: 'No podemos enviarte notificaciones por correo electrónico', subtitle: 'Cuenta'},
            upgradeNetSuiteConnection: {title: 'Mejora tu conexión con NetSuite'},
            verifyWiseBankAccount: {
                title: 'Verificar cuenta bancaria',
                subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Cuenta bancaria terminada en ${bankAccountLastFour}`,
            },
        },
        freeTrialSection: {
            title: ({count}: {count: number}) => ({
                one: `Prueba gratuita: 1 día restantes!`,
                other: `Prueba gratuita: ${count} días restantes!`,
            }),
            offer50Body: '¡Obtén 50% de descuento en tu primer año',
            offer25Body: '¡Obtén 25% de descuento en tu primer año',
            addCardBody: 'Añadir una tarjeta de pago',
            ctaClaim: 'Reclamar',
            ctaAdd: 'Añadir tarjeta',
            timeRemaining: ({formattedTime}: {formattedTime: string}) => `Tiempo restante: ${formattedTime}`,
            timeRemainingDays: () => ({
                one: 'Tiempo restante: 1 día',
                other: (pluralCount: number) => `Tiempo restante: ${pluralCount} días`,
            }),
        },
        yourSpend: {
            title: 'Tu gasto',
            awaitingApproval: 'Pendiente de aprobación',
            repaidLast30Days: 'Reembolsado últimos 30 días',
        },
        forYouSection: {
            submit: ({count}: {count: number}) => ({
                one: 'Enviar 1 informe',
                other: `Enviar ${count} informes`,
            }),
            approve: ({count}: {count: number}) => ({
                one: 'Aprobar 1 informe',
                other: `Aprobar ${count} informes`,
            }),
            pay: ({count}: {count: number}) => ({
                one: 'Pagar 1 informe',
                other: `Pagar ${count} informes`,
            }),
            export: ({count}: {count: number}) => ({
                one: 'Exportar 1 informe',
                other: `Exportar ${count} informes`,
            }),
            begin: 'Comenzar',
            emptyStateMessages: {
                thumbsUpStarsTitle: '¡Has terminado!',
                thumbsUpStarsDescription: 'Pulgar arriba, mantente atento a más tareas.',
                smallRocketTitle: 'Todo al día',
                smallRocketDescription: 'Las próximas tareas se lanzarán aquí.',
                cowboyHatTitle: '¡Has terminado!',
                cowboyHatDescription: 'Todas las tareas están domadas, mantente atento a más.',
                trophy1Title: 'Nada que mostrar',
                trophy1Description: '¡Lo lograste! Mantente atento a más tareas.',
                palmTreeTitle: 'Todo al día',
                palmTreeDescription: 'Hora de relajarse, pero mantente atento a futuras tareas.',
                fishbowlBlueTitle: '¡Has terminado!',
                fishbowlBlueDescription: 'Aquí mostraremos las futuras tareas.',
                targetTitle: 'Todo al día',
                targetDescription: 'Justo en el blanco. ¡Vuelve a revisar para más tareas!',
                chairTitle: 'Nada que mostrar',
                chairDescription: 'Relájate, listaremos las próximas tareas aquí.',
                broomTitle: '¡Has terminado!',
                broomDescription: 'Las tareas están limpias, pero mantente atento a más tareas.',
                houseTitle: 'Todo al día',
                houseDescription: 'Esta es tu base para las próximas tareas.',
                conciergeBotTitle: 'Nada que mostrar',
                conciergeBotDescription: '¡Bip bup bip bup, vuelve a revisar para más tareas!',
                checkboxTextTitle: 'Todo al día',
                checkboxTextDescription: 'Marca tus próximas tareas aquí.',
                flashTitle: '¡Has terminado!',
                flashDescription: 'Aquí mostraremos tus futuras tareas.',
                sunglassesTitle: 'Nada que mostrar',
                sunglassesDescription: '¡Hora de relajarse, pero mantente atento a lo que viene!',
                f1FlagsTitle: 'Todo al día',
                f1FlagsDescription: 'Has completado todas las tareas pendientes.',
            },
            reviewExpenses: ({count}: {count: number}) => ({
                one: 'Revisa 1 gasto',
                other: `Revisa ${count} gastos`,
            }),
            reviewDomainAdminRequests: ({count}: {count: number}) => ({
                one: 'Revisa 1 solicitud de administrador de dominio',
                other: `Revisa ${count} solicitudes de administrador de dominio`,
            }),
            approveAccountMergeRequests: ({count}: {count: number}) => ({
                one: 'Aprobar 1 solicitud de fusión de cuenta',
                other: `Aprobar ${count} solicitudes de fusión de cuentas`,
            }),
            reportSubmitted: 'Informe enviado',
            reportApproved: 'Informe aprobado',
            reportPaid: 'Informe pagado',
            reportExported: 'Informe exportado',
            allDone: '¡Todo listo!',
            allReportsSubmitted: 'Completaste todas tus tareas pendientes de envío. Bien hecho.',
            allReportsApproved: 'Completaste todas tus tareas pendientes de aprobación. Bien hecho.',
            allReportsPaid: 'Completaste todas tus tareas pendientes de pago. Bien hecho.',
            allReportsExported: 'Completaste todas tus tareas pendientes de exportación. Bien hecho.',
            reportMarkedAsDone: 'Informe marcado como listo',
            allReportsMarkedAsDone: 'Has marcado todos tus informes como listos, buen trabajo.',
        },
        gettingStartedSection: {
            title: 'Primeros pasos',
            createWorkspace: 'Crear un espacio de trabajo',
            connectAccounting: ({integrationName}: {integrationName: string}) => `Conectar con ${integrationName}`,
            connectAccountingDefault: 'Conectar a contabilidad',
            customizeCategories: 'Personalizar categorías contables',
            inviteAccountant: 'Invita a tu contador',
            linkCompanyCards: 'Vincular tarjetas corporativas',
            issueExpensifyCards: 'Emitir tarjetas Expensify',
            issueExpensifyCardsSubtitle: 'Personaliza los controles y agiliza el gasto',
            setupRules: 'Configurar reglas de gasto',
            customizeSpendCategories: 'Personaliza las categorías de gasto',
            customizeSpendCategoriesSubText: 'Organiza y clasifica gastos',
            customizeExpenseCategories: 'Personaliza tus categorías de gastos',
            customizeExpenseCategoriesSubText: 'Añade las categorías de tu empresa para codificar tus gastos',
            linkPersonalCard: 'Vincular tarjeta personal',
            linkPersonalCardSubText: 'Importa gastos automáticamente',
            configureApprovals: 'Configura el flujo de aprobación',
            talkToAccountExecutive: 'Habla con tu ejecutivo de cuenta',
            begin: 'Empezar',
            done: 'Hecho',
            createWorkspaceSubText: 'Espacio de trabajo listo para la configuración',
            connectAccountingSubText: 'Sincroniza tu plan de cuentas y más',
            customizeCategoriesSubText: 'Añade tu plan de cuentas',
            inviteAccountantSubText: 'Acelera la contabilidad de fin de mes',
            linkCompanyCardsSubText: 'Importa gastos automáticamente',
            setupRulesSubText: 'Solicita recibos, resalta gastos de alto importe y mucho más',
            needHelp: '¿Necesitas ayuda?',
            talkToConcierge: 'Habla con Concierge',
            forGuidedSetup: 'para la configuración guiada.',
            configureApprovalsSubText: 'Definir aprobaciones de informes',
            setupTravel: 'Configurar viajes',
            setupTravelSubText: 'Configura reglas específicas de viaje',
            addFirstReceipt: 'Añade tu primer recibo',
            addFirstReceiptSubText: 'Escanear o introducir manualmente un recibo',
            addName: 'Añade tu nombre',
            addNameSubText: 'Ayuda a tus compañeros de trabajo a reconocerte en Expensify.',
            downloadApp: 'Descarga la app',
            downloadAppSubText: 'Escanea recibos, envía gastos y aprueba informes donde estés.',
        },
        upcomingTravel: 'Próximos viajes',
        upcomingTravelSection: {
            flightTo: ({destination}: {destination: string}) => `Vuelo a ${destination}`,
            trainTo: ({destination}: {destination: string}) => `Tren a ${destination}`,
            hotelIn: ({destination}: {destination: string}) => `Hotel en ${destination}`,
            carRentalIn: ({destination}: {destination: string}) => `Alquiler de coche en ${destination}`,
            inOneWeek: 'En 1 semana',
            inDays: () => ({
                one: 'En 1 día',
                other: (count: number) => `En ${count} días`,
            }),
            today: 'Hoy',
        },
        seeMore: ({count}: {count: number}) => `Ver ${count} más`,
        recentlyAddedSection: {
            title: 'Añadido recientemente',
            viewAll: 'Ver todos los gastos',
            emptyStateTitle: 'No hay gastos recientes',
            emptyStateMessage: 'Crea uno o arrastra un recibo aquí',
        },
        conciergePrompt: {
            goodMorning: ({name}: {name?: string}) => (name ? `Buenos días, ${name}.` : 'Buenos días.'),
            goodAfternoon: ({name}: {name?: string}) => (name ? `Buenas tardes, ${name}.` : 'Buenas tardes.'),
            goodEvening: ({name}: {name?: string}) => (name ? `Buenas noches, ${name}.` : 'Buenas noches.'),
            inputPlaceholder: 'Pídele a Concierge que analice tus gastos o que te ayude',
            inputPlaceholderMobile: 'Pregunta a Concierge cualquier cosa',
        },
    },
    insightsPage: {
        headline: {
            averageExpense: (amount: string) => `${amount} por gasto`,
            flaggedExpenses: ({formattedCount}) => ({one: `En ${formattedCount} gasto`, other: `En ${formattedCount} gastos`}),
            violationCount: ({formattedCount}) => ({one: `${formattedCount} infracción`, other: `${formattedCount} infracciones`}),
            timeToSubmit: (time) => `${time} para enviar`,
            timeToApprove: (time) => `${time} para aprobar`,
            timeToPay: (time) => `${time} para pagar`,
            vsPreviousPeriod: (change) => `${change} respecto al periodo anterior`,
        },
        tagLevel: (level: string) => `Nivel de etiqueta ${level}`,
        tagLevelLabel: 'Nivel de etiqueta',
        parent: 'Principal',
        shareOfTotal: 'Porcentaje del total (%)',
        viewOnSpend: 'Ver en Gastos',
        emptyState: {title: 'Nada que mostrar', subtitle: 'Prueba a ajustar tus criterios de arriba'},
        noExpensesState: {title: 'Ve adónde va tu dinero', subtitle: 'Una vez que tengas gastos, encontrarás tendencias de gasto, principales comercios y mucho más.'},
        compare: {
            label: 'Comparar',
            previousPeriod: 'Periodo anterior',
            average: 'Promedio',
            dayLabel: (day?: number) => (day === undefined ? 'Día' : `Día ${day}`),
            weekLabel: (week?: number) => (week === undefined ? 'Semana' : `Semana ${week}`),
            monthLabel: (month?: number) => (month === undefined ? 'Mes' : `Mes ${month}`),
            quarterLabel: (quarter?: number) => (quarter === undefined ? 'Trimestre' : `Trimestre ${quarter}`),
            yearLabel: (year?: number) => (year === undefined ? 'Año' : `Año ${year}`),
            increase: (percentage: string) => `Sube ${percentage}`,
            decrease: (percentage: string) => `Baja ${percentage}`,
            dailyAverage: 'Promedio diario',
            weeklyAverage: 'Promedio semanal',
            monthlyAverage: 'Promedio mensual',
            quarterlyAverage: 'Promedio trimestral',
            yearlyAverage: 'Promedio anual',
            allSpenderAverage: 'Promedio de todos los que gastan',
            allMerchantAverage: 'Promedio de todos los comercios',
            allCategoryAverage: 'Promedio de todas las categorías',
            tagAverage: 'Media de etiqueta',
            averageValue: (amount: string) => `${amount} prom de media`,
            allViolationAverage: 'Media de todas las infracciones',
            noChange: 'Sin cambios',
            percentChange: '% de cambio',
            allApproverAverage: 'Media de todos los aprobadores',
            allPayerAverage: 'Promedio de todos los pagadores',
            allStageAverage: 'Promedio de todas las etapas',
            dailyAverageValue: (amount: string) => `promedio diario de ${amount}`,
            weeklyAverageValue: (amount: string) => `${amount} promedio semanal`,
            monthlyAverageValue: (amount: string) => `${amount} promedio mensual`,
            quarterlyAverageValue: (amount: string) => `${amount} promedio trimestral`,
            yearlyAverageValue: (amount: string) => `Promedio anual de ${amount}`,
            versusPreviousPeriod: (date: string) => `${date} frente al periodo anterior`,
            versusAverage: (date: string) => `${date} vs promedio`,
        },
        compliance: 'Cumplimiento',
        runningTotal: 'Total acumulado',
        futureExpensesNotShown: (amount: string) => `No se muestran: ${amount} en gastos futuros.`,
        violationsTrackedFrom: (date: string) => `Las infracciones se registran desde el ${date}.`,
        upsellState: {
            title: 'Mejora al plan Controlar para obtener más información',
            subtitle: 'Supervisa las tendencias de cumplimiento de la política de gastos y señala a los infractores reincidentes.',
            button: 'Mejorar a Control',
        },
        explain: 'Explicar',
        explainChartPrompt: (chartTitle: string) => `Explica los datos en ${chartTitle}.`,
        violationsOverTime: 'Infracciones a lo largo del tiempo',
        topViolations: 'Principales infracciones',
        violationsBySubmitter: 'Infracciones por remitente',
        violationsByApprover: 'Infracciones por aprobador',
        viewDetails: 'Ver detalles',
        viewAll: 'Ver todo',
        topExpenses: 'Gastos principales',
        efficiency: 'Eficiencia',
        workflowEfficiency: 'Eficiencia del flujo de trabajo',
        averageProcessingTime: 'Tiempo medio de procesamiento',
        longestToSubmit: 'Más lento en enviar',
        slowestToApprove: 'Más lento en aprobar',
        mostTimeToPay: 'Más tiempo para pagar',
        share: 'Porcentaje de participación',
        averageDays: 'Días promedio',
        summary: {
            shareOfDay: (percentage: string) => `${percentage} del gasto del día`,
            shareOfWeek: (percentage: string) => `${percentage} del gasto de la semana`,
            shareOfMonth: (percentage: string) => `${percentage} del gasto del mes`,
            shareOfQuarter: (percentage: string) => `${percentage} del gasto del trimestre`,
            shareOfYear: (percentage: string) => `${percentage} del gasto del año`,
            averageDay: 'Día promedio',
            averageWeek: 'Semana promedio',
            averageMonth: 'Mes promedio',
            averageQuarter: 'Trimestre promedio',
            inLine: 'En línea',
            withAverage: 'con la media',
            aboveAverage: 'por encima de la media',
            belowAverage: 'por debajo de la media',
            farAbove: 'Muy por encima',
            farBelow: 'Muy por debajo',
            average: 'de la media',
            flaggedExpenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
                one: (count: number) => `${formattedCount ?? count} gasto marcado`,
                other: (count: number) => `${formattedCount ?? count} gastos marcados`,
            }),
            violationRate: (percentage: string) => `Tasa de infracciones del ${percentage}`,
        },
        generatingAIInsights: 'Generando información con IA...',
        generatingAIInsightsSubtitle: 'Esto no debería llevar más de un minuto',
        readingChart: (chartTitle: string) => `Leyendo ${chartTitle}`,
        comparingWithYourAverage: 'Comparando con tu promedio',
        lookingForAnythingUnusual: 'Buscando algo inusual',
        writingYourInsights: 'Redactar tus ideas',
        violationStage: {
            label: 'Infracciones de',
            [CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED]: 'Remitentes',
            [CONST.INSIGHTS.VIOLATION_STAGE.APPROVED]: 'Aprobadores',
            chartTitle: (title: string, stage: string) => `${title} (${stage})`,
        },
        explainChart: (chartTitle: string) => `Explicar ${chartTitle}`,
        moreForChart: (chartTitle: string) => `Más opciones para ${chartTitle}`,
        recentHistory: {
            title: 'Historial reciente',
            dayAverageFor: (count: number, item: string) => `Promedio de ${count} días para ${item}`,
            weekAverageFor: (count: number, item: string) => `Promedio de ${count} semanas para ${item}`,
            monthAverageFor: (count: number, item: string) => `Promedio de ${count} meses para ${item}`,
            quarterAverageFor: (count: number, item: string) => `Promedio de ${count} trimestres para ${item}`,
        },
        flaggedExpenses: 'Gastos marcados',
        noFlaggedExpensesInRange: 'No hay gastos marcados en este intervalo',
        biggestChanges: 'Cambios más importantes',
        noSpenderData: 'No hay datos de gastadores para este periodo.',
        chartEmptyState: {
            noExpenses: 'Sin gastos',
            noTaggedExpenses: 'No hay gastos etiquetados',
            noSubmittedReports: 'No hay informes enviados',
            noApprovedReports: 'No hay informes aprobados',
            noPaidReports: 'No hay informes pagados',
            noViolations: 'Sin infracciones',
            noApprovedViolations: 'No hay infracciones aprobadas',
            tryDifferentDateOrWorkspace: 'Prueba con otra fecha o espacio de trabajo.',
            tryDifferentDate: 'Prueba con otra fecha.',
            noExpensesBrokeRule: 'Ningún gasto infringió una regla.',
            noApprovedExpensesBrokeRule: 'Nadie aprobó gastos que infringieran una regla.',
        },
        exclude: {
            title: 'Excluir',
            titleWithCount: (count: number) => `Excluir (${count})`,
            subtitle: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Elige los usuarios que quieres excluir. Los totales de los otros gráficos no cambian.',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Elige los comercios que quieras excluir. Los totales de los otros gráficos no cambian.',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Elige las categorías que quieras excluir. Los totales de los demás gráficos no cambian.',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Elige las etiquetas que quieras excluir. Los totales de los demás gráficos no cambian.',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Elige los remitentes que quieres excluir. Los totales de otros gráficos no cambian.',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Elige aprobadores para excluir. Los totales en otros gráficos no cambian.',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Elige los pagadores que quieras excluir. Los totales en otros gráficos no cambian.',
            },
            excluding: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: ({count}: {count: number}) => ({one: 'Excluyendo a 1 gastador', other: `Excluyendo a ${count} gastadores`}),
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: ({count}: {count: number}) => ({one: 'Excluyendo 1 comercio', other: `Excluyendo ${count} comercios`}),
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: ({count}: {count: number}) => ({one: 'Excluyendo 1 categoría', other: `Excluyendo ${count} categorías`}),
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: ({count}: {count: number}) => ({one: 'Excluyendo 1 etiqueta', other: `Excluyendo ${count} etiquetas`}),
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: ({count}: {count: number}) => ({one: 'Excluyendo a 1 remitente', other: `Excluyendo a ${count} remitentes`}),
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: ({count}: {count: number}) => ({one: 'Excluyendo a 1 aprobador', other: `Excluyendo a ${count} aprobadores`}),
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: ({count}: {count: number}) => ({one: 'Excluyendo a 1 pagador', other: `Excluyendo a ${count} pagadores`}),
            },
            allExcluded: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Se excluyen todos los gastadores',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Se excluyen todos los comercios',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Todas las categorías están excluidas',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Todas las etiquetas están excluidas',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Se excluye a todos los remitentes',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Todos los aprobadores están excluidos',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Todos los pagadores están excluidos',
            },
            removeAnExclusion: 'Elimina una exclusión para verlos aquí.',
            editExclusions: 'Editar exclusiones',
        },
        handledBy: {
            title: 'Quién hace el trabajo',
            stageLabel: 'Etapa',
            stage: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Aprobar',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Enviar',
            },
            sourceColumn: 'Origen',
            averageTimeColumn: 'Tiempo medio',
            averageHoursColumn: 'Horas promedio',
            source: {
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.PEOPLE]: 'Miembros',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT]: 'Agente de IA',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.RULES]: 'Reglas',
            },
            agentSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Configura un agente personalizado para aprobar informes en minutos, no en días.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Configura un agente personalizado para enviar los informes en cuanto estén listos.',
            },
            ruleSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Crea reglas para automatizar y agilizar tu flujo de aprobación.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Crea reglas para agilizar automáticamente tu flujo de envío.',
            },
            setUp: 'Configurar',
            create: 'Crear',
            lessThanHours: (formattedHours: string) => `<${formattedHours} horas`,
        },
    },
    allSettingsScreen: {
        subscription: 'Suscripcion',
        domains: 'Dominios',
    },
    tabSelector: {
        chat: 'Chat',
        room: 'Sala',
        distance: 'Distancia',
        manual: 'Manual',
        scan: 'Escanear',
        map: 'Map',
        gps: 'GPS',
        odometer: 'Odómetro',
    },
    spreadsheet: {
        upload: 'Importar',
        import: 'Importar hoja de cálculo',
        dragAndDrop: '<muted-link>Arrastra y suelta un archivo de hoja de cálculo aquí</muted-link>',
        dragAndDropMultiLevelTag: `<muted-link>Arrastra y suelta un archivo de hoja de cálculo aquí, o elige un archivo a continuación. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Aprende más</a> sobre los formatos de archivo soportados.</muted-link>`,
        chooseSpreadsheet: '<muted-link>Elige un archivo de hoja de cálculo para importar. Los formatos soportados son .csv, .txt, .xls y .xlsx.</muted-link>',
        chooseSpreadsheetMultiLevelTag: `<muted-link>Elige un archivo de hoja de cálculo para importar. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Aprende más</a> sobre los formatos de archivo soportados.</muted-link>`,
        dragAndDropTransactions:
            '<muted-link>Arrastra y suelta tu hoja de cálculo o extracto bancario aquí, o elige un archivo a continuación. Los formatos soportados son .csv, .txt, .xls, .xlsx, .ofx y .qfx.</muted-link>',
        chooseSpreadsheetTransactions:
            '<muted-link>Elige un archivo de hoja de cálculo o extracto bancario para importar. Los formatos soportados son .csv, .txt, .xls, .xlsx, .ofx y .qfx.</muted-link>',
        fileContainsHeader: 'El archivo contiene encabezados',
        column: (name) => `Columna ${name}`,
        fieldNotMapped: (fieldName) => `¡Vaya! Un campo obligatorio ("${fieldName}") no ha sido mapeado. Por favor, revisa e inténtalo de nuevo.`,
        singleFieldMultipleColumns: (fieldName) => `¡Vaya! Has mapeado un solo campo ("${fieldName}") a varias columnas. Por favor, revisa e inténtalo de nuevo.`,
        emptyMappedField: (fieldName) => `¡Vaya! El campo ("${fieldName}") contiene uno o más valores vacíos. Por favor, revísalo e inténtalo de nuevo.`,
        invalidApprovalLimit: 'Los límites de aprobación deben ser importes válidos en la moneda del espacio de trabajo.',
        invalidOverAmount: 'Los importes superiores deben ser importes válidos para la moneda del espacio de trabajo.',
        approverColumn: (position: number) => `Aprobador ${position}`,
        approverApprovalTypeColumn: (position: number) => `Tipo de aprobación del aprobador ${position}`,
        approverLimitColumn: (position: number) => `Aprobador ${position} por encima del importe`,
        approversOutOfOrder: (rowNumber: number) =>
            `¡Ups! Falta un aprobador en la fila ${rowNumber}. Por favor, indica los aprobadores en orden, empezando por Aprobador 1, e inténtalo de nuevo.`,
        approverRepeated: (rowNumber: number) => `¡Ups! La fila ${rowNumber} indica al mismo aprobador más de una vez. Por favor, revísala e inténtalo de nuevo.`,
        invalidApprovalType: (rowNumber: number) => `¡Ups! La fila ${rowNumber} tiene un tipo de aprobación que no es "Always" ni "Over limit". Por favor, revísala e inténtalo de nuevo.`,
        firstApproverOverLimit: (rowNumber: number) =>
            `¡Ups! La fila ${rowNumber} establece Aprobador 1 como "Over limit", pero todos los informes van al Aprobador 1. Por favor, revísalo e inténtalo de nuevo.`,
        approvalLimitMismatch: `Hay una discrepancia entre el tipo de aprobación y el importe máximo para estos aprobadores. Los aprobadores con tipo “Over limit” necesitan un importe máximo y los aprobadores con tipo “Always” no pueden tenerlo. Por favor, corrígelo e inténtalo de nuevo. <a href="${CONST.IMPORT_SPREADSHEET.APPROVAL_WORKFLOWS_ARTICLE_LINK}">Más información</a>.`,
        decreasingApprovalLimits: (rowNumber: number) =>
            `¡Ups! La fila ${rowNumber} tiene un aprobador de «Over limit» con un importe de exceso menor que el aprobador de «Over limit» inmediatamente anterior. Por favor, revísalo e inténtalo de nuevo.`,
        fieldValueTooLong: (fieldName, limit) => `¡Vaya! El campo ("${fieldName}") contiene uno o más valores de más de ${limit} caracteres. Por favor, revísalo e inténtalo de nuevo.`,
        importFailedTitle: 'Fallo en la importación',
        importFailedDescription: 'Por favor, asegúrate de que todos los campos estén llenos correctamente e inténtalo de nuevo. Si el problema persiste, por favor contacta a Concierge.',
        importCategoriesNoneAddedOrUpdated: 'No se han añadido ni actualizado categorías.',
        importCategoriesAdded: ({count}) => ({
            one: 'Se añadió 1 categoría.',
            other: `Se añadieron ${count} categorías.`,
        }),
        importCategoriesUpdated: ({count}) => ({
            one: 'Se actualizó 1 categoría.',
            other: `Se actualizaron ${count} categorías.`,
        }),
        importCategoriesAddedAndUpdated: ({added, updated}) => `Se añadieron ${added} categoría${added === 1 ? '' : 's'} y se actualizaron ${updated} categoría${updated === 1 ? '' : 's'}.`,
        importMembersNoneAddedOrUpdated: 'No se han añadido ni actualizado miembros.',
        importMembersAdded: ({count}: {count: number}) => ({
            one: 'Se ha agregado 1 miembro.',
            other: `Se han agregado ${count} miembros.`,
        }),
        importMembersUpdated: ({count}: {count: number}) => ({
            one: '1 miembro ha sido actualizado.',
            other: `${count} miembros han sido actualizados.`,
        }),
        importMembersAddedAndUpdated: ({added, updated}) => {
            const getPluralSuffix = (count: number) => (count > 1 ? 's' : '');
            return `${added} miembro${getPluralSuffix(added)} añadido${getPluralSuffix(added)}, ${updated} miembro${getPluralSuffix(updated)} actualizado${getPluralSuffix(updated)}.`;
        },
        importTagsSuccessfulDescription: ({count}) => ({
            one: 'Se ha agregado 1 etiqueta.',
            other: `Se han agregado ${count} etiquetas.`,
        }),
        importMultiLevelTagsSuccessfulDescription: 'Etiquetas de nivel múltiple han sido agregadas.',
        importPerDiemRatesSuccessfulDescription: ({count}) => ({
            one: 'Se ha añadido 1 tasa de per diem.',
            other: `Se han añadido ${count} tasas de per diem.`,
        }),
        importMerchantRulesSuccessfulDescription: ({count, duplicates = 0}: {count: number; duplicates?: number}) => {
            if (count === 0) {
                return duplicates > 0 ? 'No se han añadido reglas de comerciante, ya que todas ya existen.' : 'No se han añadido reglas de comerciante.';
            }
            return {
                one: 'Se ha añadido 1 regla de comerciante.',
                other: `Se han añadido ${count} reglas de comerciante.`,
            };
        },
        importMerchantRulesSkippedCategories: ({count}: {count: number}) => ({
            one: 'Se omitió 1 categoría porque no existe en este espacio de trabajo.',
            other: `Se omitieron ${count} categorías porque no existen en este espacio de trabajo.`,
        }),
        importMerchantRulesRequiredColumns:
            '¡Ups! Debes asignar al menos una columna "El comerciante es" o "El comerciante contiene", además de al menos un campo para actualizar. Por favor, revisa e inténtalo de nuevo.',
        importTransactionsSuccessfulDescription: ({count}) => ({
            one: 'Se ha importado 1 transacción.',
            other: `Se han importado ${count} transacciones.`,
        }),
        importStatementSuccessfulDescription: 'Se ha subido tu extracto bancario.',
        importCompanyCardTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: 'Se ha añadido 1 transacción.',
            other: `Se han añadido ${count} transacciones.`,
        }),
        importCompanyCardTransactionsPendingMessage: 'Las nuevas tarjetas y transacciones pueden tardar un poco en aparecer.',
        importSuccessfulTitle: 'Importar categorías',
        importDescription: 'Elige qué campos mapear desde tu hoja de cálculo haciendo clic en el menú desplegable junto a cada columna importada a continuación.',
        sizeNotMet: 'El archivo adjunto debe ser más grande que 0 bytes.',
        invalidFileMessage:
            'El archivo que subiste está vacío o contiene datos no válidos. Asegúrate de que el archivo esté correctamente formateado y contenga la información necesaria antes de volver a subirlo.',
        importSpreadsheetLibraryError: 'Error al cargar el módulo de hojas de cálculo. Por favor, verifica tu conexión a internet e inténtalo de nuevo.',
        importSpreadsheet: 'Importar hoja de cálculo',
        importWorkflows: 'Importar flujos de trabajo',
        downloadWorkflows: 'Descargar flujos de trabajo',
        downloadCSV: 'Descargar CSV',
        importMemberConfirmation: () => ({
            one: `Por favor confirma los detalles a continuación para un nuevo miembro del espacio de trabajo que se agregará como parte de esta carga. Los miembros existentes no recibirán actualizaciones de rol ni mensajes de invitación.`,
            other: (count: number) =>
                `Por favor confirma los detalles a continuación para los ${count} nuevos miembros del espacio de trabajo que se agregarán como parte de esta carga. Los miembros existentes no recibirán actualizaciones de rol ni mensajes de invitación.`,
        }),
        importMembersRolePermissionWarning: 'No tienes permiso para asignar algunos roles de miembro. Los nuevos miembros afectados se han invitado como miembros.',
        importMerchantRulesSkippedVendors: ({count}: {count: number}) => ({
            one: 'Se omitió 1 proveedor porque no existe en este espacio de trabajo.',
            other: `Se omitieron ${count} proveedores porque no existen en este espacio de trabajo.`,
        }),
    },
    receipt: {
        upload: 'Subir recibo',
        uploadMultiple: 'Subir recibos',
        desktopSubtitleSingle: 'o arrastra y suéltalo aquí',
        desktopSubtitleMultiple: 'o arrástralos y suéltalos aquí',
        alternativeMethodsTitle: 'Otras formas de añadir recibos:',
        alternativeMethodsDownloadApp: ({downloadUrl}) => `<label-text><a href="${downloadUrl}">Descarga la aplicación</a> para escanear desde tu teléfono</label-text>`,
        alternativeMethodsForwardReceipts: ({email}) => `<label-text>Reenvía recibos a <a href="mailto:${email}">${email}</a></label-text>`,
        alternativeMethodsAddPhoneNumber: ({phoneNumber, contactMethodsUrl}) =>
            `<label-text><a href="${contactMethodsUrl}">Añade tu número</a> para enviar recibos por SMS a ${phoneNumber}</label-text>`,
        alternativeMethodsTextReceipts: ({phoneNumber}) => `<label-text>Envía recibos por SMS a ${phoneNumber} (solo números de EE.UU.)</label-text>`,
        takePhoto: 'Haz una foto',
        cameraAccess: 'Se requiere acceso a la cámara para hacer fotos de los recibos.',
        deniedCameraAccess: `No se ha concedido el acceso a la cámara, siga <a href="${CONST.DENIED_CAMERA_ACCESS_INSTRUCTIONS_URL}">estas instrucciones</a>.`,
        cameraErrorTitle: 'Error en la cámara',
        locationAccessTitle: 'Permitir acceso a la ubicación',
        locationAccessMessage: 'El acceso a la ubicación nos ayuda a mantener tu zona horaria y moneda precisas dondequiera que vayas.',
        locationErrorTitle: 'Permitir acceso a la ubicación',
        locationErrorMessage: 'El acceso a la ubicación nos ayuda a mantener tu zona horaria y moneda precisas dondequiera que vayas.',
        allowLocationFromSetting: `El acceso a la ubicación nos ayuda a mantener tu zona horaria y moneda precisas dondequiera que estés. Por favor, permite el acceso a la ubicación en la configuración de permisos de tu dispositivo.`,
        cameraErrorMessage: 'Se ha producido un error al hacer una foto. Por favor, inténtalo de nuevo.',
        dropTitle: 'Suéltalo',
        dropMessage: 'Suelta tu archivo aquí',
        flash: 'Flash',
        flipCamera: 'Cambiar de cámara',
        multiScan: 'Escaneo múltiple',
        receiptEnhancements: 'Mejoras de recibos',
        receiptEnhancementsEnabled: 'Mejoras de recibos activadas',
        processingReceipt: 'Procesando recibo...',
        receiptCaptured: 'Recibo capturado',
        shutter: 'Hacer foto',
        gallery: 'Galería',
        deleteReceipt: 'Eliminar recibo',
        deleteConfirmation: '¿Estás seguro de que quieres borrar este recibo?',
        addReceipt: 'Añadir recibo',
        addAdditionalReceipt: 'Añadir recibo adicional',
        scanFailed: 'El recibo no pudo ser escaneado, ya que falta el comerciante, la fecha o el importe.',
        crop: 'Recortar',
        pageCount: ({page, pageCount}: {page: number; pageCount: number}) => `Página ${page} de ${pageCount}`,
        addImage: 'Añadir imagen',
        addPageHint: 'Haz una foto por página, en orden. Si el recibo es largo, solapa un poco cada parte.',
        deleteImage: 'Eliminar imagen',
        deleteImageConfirmation: '¿Estás seguro de que quieres eliminar esta imagen?',
        addAReceipt: {
            phrase1: 'Añade un recibo',
            phrase2: 'o arrastra y suelta uno aquí',
        },
        translate: 'Traducir',
        viewOriginal: 'Ver original',
        translationDisclaimer: 'La IA puede cometer errores. Por favor, comprueba el original.',
        translationError: {
            unreadable: 'No hemos podido leer este recibo con la suficiente claridad como para traducirlo.',
            alreadyInLanguage: 'Este recibo ya está en tu idioma.',
            generic: 'No pudimos traducir este recibo. Por favor, inténtalo de nuevo.',
        },
        translationCurrency: ({currency}: {currency: string}) => `Moneda: ${currency}`,
    },
    quickAction: {
        scanReceipt: 'Escanear recibo',
        recordDistance: 'Gasto de distancia',
        requestMoney: 'Crear gasto',
        perDiem: 'Crear dietas',
        splitBill: 'Dividir gasto',
        splitScan: 'Dividir recibo',
        splitDistance: 'Dividir distancia',
        paySomeone: (name) => `Pagar a ${name ?? 'alguien'}`,
        assignTask: 'Assignar tarea',
        header: 'Acción rápida',
        noLongerHaveReportAccess: 'Ya no tienes acceso al destino previo de esta acción rápida. Escoge uno nuevo a continuación.',
        updateDestination: 'Actualiza el destino',
        createReport: 'Crear informe',
        createTimeExpense: 'Crear gasto de tiempo',
    },
    iou: {
        homeAddressRequired: {
            title: 'La dirección de domicilio es obligatoria',
            prompt: ({workspaceName}: {workspaceName: string}) =>
                workspaceName
                    ? `Antes de organizar distancias, tienes que añadir tu dirección de casa a tu perfil privado. ${workspaceName} usa esta dirección para las deducciones por desplazamientos al trabajo.`
                    : 'Antes de registrar distancias, tienes que añadir tu dirección de casa a tu perfil privado. Este espacio de trabajo utiliza esta dirección para las deducciones por desplazamientos al trabajo.',
            cta: 'Añadir dirección de domicilio',
        },
        expenseAdded: 'Gasto añadido',
        invoiceSent: 'Factura enviada',
        amount: 'Importe',
        percent: 'Porcentaje',
        date: 'Fecha',
        taxAmount: 'Importe del impuesto',
        taxRate: 'Tasa de impuesto',
        approve: ({formattedAmount} = {}) => (formattedAmount ? `Aprobar ${formattedAmount}` : 'Aprobar'),
        approved: 'Aprobado',
        cash: 'Efectivo',
        card: 'Tarjeta',
        purchase: 'Compra',
        split: 'Dividir',
        splitExpense: 'Dividir gasto',
        splitDates: 'Fechas de división',
        splitDateRange: (startDate, endDate, count) => `${startDate} al ${endDate} (${count} días)`,
        splitExpenseSubtitle: (amount, merchant) => `${amount} de ${merchant}`,
        splitByPercentage: 'Dividir por porcentaje',
        splitByDate: 'Dividir por fecha',
        addSplit: 'Añadir división',
        makeSplitsEven: 'Igualar divisiones',
        editSplits: 'Editar divisiones',
        totalAmountGreaterThanOriginal: (amount) => `El importe total es ${amount} mayor que el gasto original.`,
        totalAmountLessThanOriginal: (amount) => `El importe total es ${amount} menor que el gasto original.`,
        splitExpenseZeroAmount: 'Por favor, introduce un importe válido antes de continuar.',
        splitExpenseZeroDistance: 'Por favor, introduce una distancia válida antes de continuar.',
        splitExpenseOneMoreSplit: 'No se han añadido divisiones. Añade al menos una para guardar.',
        splitExpenseEditTitle: (amount, merchant) => `Editar ${amount} para ${merchant}`,
        removeSplit: 'Eliminar división',
        splitExpenseCannotBeEditedModalTitle: 'Este gasto no se puede editar',
        splitExpenseCannotBeEditedModalDescription: 'Los gastos aprobados o pagados no se pueden editar',
        splitExpenseDistanceErrorModalDescription: 'Corrige el error de la tarifa de distancia e inténtalo de nuevo.',
        splitExpensePerDiemRateErrorModalDescription: 'Por favor, corrige el error de la tasa de viáticos y vuelve a intentarlo.',
        addExpense: 'Agregar gasto',
        createAnExpense: 'Crear un gasto',
        expense: 'Gasto',
        categorize: 'Categorizar',
        share: 'Compartir',
        participants: 'Participantes',
        createExpense: 'Crear gasto',
        trackDistance: 'Gasto de distancia',
        createExpenses: (expensesNumber) => `Crear ${expensesNumber} gastos`,
        removeExpense: 'Eliminar gasto',
        removeThisExpense: 'Eliminar este gasto',
        removeExpenseConfirmation: '¿Estás seguro de que quieres eliminar este recibo? Esta acción no se puede deshacer.',
        paySomeone: (name) => `Pagar a ${name ?? 'alguien'}`,
        chooseRecipient: 'Elige destinatario',
        createExpenseWithAmount: ({amount}) => `Crear un gasto de ${amount}`,
        confirmDetails: 'Confirma los detalles',
        pay: 'Pagar',
        cancelPayment: 'Cancelar el pago',
        cancelPaymentConfirmation: '¿Estás seguro de que quieres cancelar este pago?',
        viewDetails: 'Ver detalles',
        pending: 'Pendiente',
        canceled: 'Canceló',
        posted: 'Contabilizado',
        deleteReceipt: 'Eliminar recibo',
        pendingMatch: 'Pendiente de coincidencia',
        pendingMatchWithCreditCard: 'Recibo pendiente de adjuntar con la transacción de la tarjeta',
        pendingMatchWithCreditCardDescription: 'Recibo pendiente de adjuntar con la transacción de la tarjeta. Márcalo como efectivo para cancelar.',
        markAsCash: 'Marcar como efectivo',
        confirmApproveReportViolations: {
            title: '¿Aprobar de todas formas?',
            description: 'Este informe tiene infracciones de la política. ¿Seguro que quieres aprobarlo sin hacer cambios?',
        },
        confirmSubmitReportViolations: {
            title: '¿Enviar informe?',
            description: 'Este informe tiene infracciones de política. ¿Seguro que quieres enviarlo sin hacer cambios?',
            titleMarkAsDone: '¿Marcar como listo?',
            descriptionMarkAsDone: 'Este informe tiene infracciones de política. ¿Seguro que quieres marcarlo como listo sin hacer cambios?',
            rejectedExpense: 'Gasto rechazado no marcado como resuelto',
            reportRejected: 'Informe rechazado anteriormente',
            pendingCardMatch: 'Gasto pendiente de una posible coincidencia con una transacción de tarjeta',
        },
        routePending: 'Ruta pendiente...',
        findExpense: 'Buscar gasto',
        deletedTransaction: (amount, merchant) => `eliminó un gasto (${amount} para ${merchant})`,
        movedFromReport: (reportName) => `movió un gasto desde ${reportName}`,
        movedFromReportNoName: 'movió un gasto',
        movedTransactionTo: (reportUrl, reportName) => `movió este gasto a <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionToAnotherReport: 'movió este gasto a otro informe',
        movedTransactionFrom: (reportUrl, reportName) => `movió este gasto desde <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionFromAnotherReport: 'movió este gasto desde otro informe',
        mergedReports: ({reportNames}: {reportNames: string}) => ({
            one: `combinó ${reportNames} en este informe`,
            other: (count: number) => `combinó ${count} informes en este informe: ${reportNames}`,
        }),
        unreportedTransaction: (reportUrl) => `movió este gasto a tu <a href="${reportUrl}">espacio personal</a>`,
        movedAction: (shouldHideMovedReportUrl, movedReportUrl, newParentReportUrl, toPolicyName) => {
            if (shouldHideMovedReportUrl) {
                return `movió este informe al espacio de trabajo <a href="${newParentReportUrl}">${toPolicyName}</a>`;
            }
            return `movió este <a href="${movedReportUrl}">informe</a> al espacio de trabajo <a href="${newParentReportUrl}">${toPolicyName}</a>`;
        },
        receiptIssuesFound: () => ({
            one: 'Problema encontrado',
            other: 'Problemas encontrados',
        }),
        fieldPending: 'Pendiente...',
        automaticallyEnterExpenseDetails: 'Concierge completará los detalles por ti.',
        receiptScanning: () => ({
            one: 'Escaneando recibo...',
            other: 'Escaneando recibos...',
        }),
        scanMultipleReceipts: 'Escanea varios recibos',
        scanMultipleReceiptsDescription: 'Haz fotos de todos tus recibos a la vez y confirma los detalles tú mismo o nosotros lo haremos por ti.',
        receiptScanInProgress: 'Escaneado de recibo en proceso',
        receiptScanInProgressDescription: 'Escaneado de recibo en proceso. Vuelve a comprobarlo más tarde o introduce los detalles ahora.',
        removeFromReport: 'Eliminar del informe',
        moveToPersonalSpace: 'Mover gastos a tu espacio personal',
        duplicateTransaction: (isSubmitted) =>
            !isSubmitted
                ? 'Se han identificado posibles gastos duplicados. Revisa los duplicados para habilitar el envío.'
                : 'Se han identificado posibles gastos duplicados. Revisa los duplicados para habilitar la aprobación.',
        defaultRate: 'Tasa predeterminada',
        receiptMissingDetails: 'Recibo con campos vacíos',
        missingAmount: 'Falta importe',
        missingMerchant: 'Falta comerciante',
        receiptStatusTitle: 'Escaneando…',
        receiptStatusText: 'Solo tú puedes ver este recibo cuando se está escaneando. Vuelve más tarde o introduce los detalles ahora.',
        receiptScanningFailed: 'El escaneo de recibo ha fallado. Introduce los detalles manualmente.',
        allTransactionsPendingNextStep: 'Todas las transacciones están pendientes. No puedes enviar este informe hasta que se registren dentro de unos días.',
        companyInfo: 'Información de la empresa',
        companyInfoDescription: 'Necesitamos algunos detalles más antes de que pueda enviar su primera factura.',
        yourCompanyName: 'Nombre de su empresa',
        yourCompanyWebsite: 'Sitio web de su empresa',
        yourCompanyWebsiteNote: 'Si no tiene un sitio web, puede proporcionar el perfil de LinkedIn o de las redes sociales de su empresa.',
        invalidDomainError: 'Ha introducido un dominio no válido. Para continuar, introduzca un dominio válido.',
        publicDomainError: 'Ha introducido un dominio público. Para continuar, introduzca un dominio privado.',
        expenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `gasto de ${formattedCount ?? count}`,
                other: (count: number) => `${formattedCount ?? count} gastos`,
            };
        },
        deleteExpense: () => ({
            one: 'Eliminar gasto',
            other: 'Eliminar gastos',
        }),
        deleteConfirmation: () => ({
            one: '¿Estás seguro de que quieres eliminar esta solicitud?',
            other: '¿Estás seguro de que quieres eliminar estas solicitudes?',
        }),
        deleteReport: () => ({
            one: 'Eliminar informe',
            other: 'Eliminar informes',
        }),
        deleteReportConfirmation: () => ({
            one: '¿Estás seguro de que quieres eliminar este informe?',
            other: '¿Estás seguro de que quieres eliminar estos informes?',
        }),
        deleteExpenseReportConfirmation: '¿Estás seguro de que quieres eliminar este informe? Todos los gastos de este informe quedarán sin reportar.',
        deleteAllSelectedExpensesConfirmation: '¿Seguro que quieres eliminar todos los gastos seleccionados, incluidos los que aún no se han cargado?',
        deleteAllSelectedExpensesSomePendingConfirmation:
            '¿Seguro que quieres eliminar todos los gastos seleccionados, incluidos los que aún no se han cargado? Algunos están pendientes y es posible que los volvamos a importar si se contabilizan.',
        deleteAllSelectedReportsConfirmation: '¿Seguro que quieres eliminar todos los informes seleccionados, incluidos los que aún no se han cargado?',
        settledExpensify: 'Pagado',
        paidStatusMarkedAsPaid: 'Marcado como pagado',
        paidStatusWithdrawing: 'Retirada',
        paidStatusConfirmed: 'Confirmado',
        done: 'Listo',
        deleted: 'Eliminado',
        settledElsewhere: 'Pagado de otra forma',
        individual: 'Individual',
        business: 'Empresa',
        settlePersonal: (formattedAmount) => (formattedAmount ? `Pago ${formattedAmount} como individuo` : `Pago con cuenta personal`),
        settleWallet: (formattedAmount) => (formattedAmount ? `Pagar ${formattedAmount} con billetera` : `con billetera`),
        settlePayment: (formattedAmount) => `Pagar ${formattedAmount}`,
        settleBusiness: (formattedAmount) => (formattedAmount ? `Pagar ${formattedAmount} como negocio` : `Pago con cuenta empresarial`),
        payElsewhere: (formattedAmount) => (formattedAmount ? `Marcar ${formattedAmount} como pagado` : `Marcar como pagado`),
        confirmPaymentReceivedModalTitle: 'Confirmar el pago recibido',
        receivedPayment: 'Pago recibido',
        receivedPaymentReportAction: (payer?: string) => `${payer ? `${payer} ` : ''}pago recibido`,
        receivedPaymentConfirmation: 'Por favor, continúa solo si ya has recibido el pago fuera de Expensify.',
        confirmReceivedPayment: 'Sí, he recibido el pago.',
        settleInvoicePersonal: (amount, last4Digits) => (amount ? `pagado ${amount} con cuenta personal ${last4Digits}` : `Pagado con cuenta personal`),
        settleInvoiceBusiness: (amount, last4Digits) => (amount ? `pagado ${amount} con cuenta de empresa ${last4Digits}` : `Pagado con cuenta de empresa`),
        payWithPolicy: (policyName, formattedAmount) => (formattedAmount ? `Pay ${formattedAmount} via ${policyName}` : `Pay via ${policyName}`),
        bankPaySkippedReportsDescription:
            'Estos informes no se pagaron a través de la cuenta bancaria porque no son reembolsables o tienen un importe total de cero o menos. Puedes marcarlos manualmente como pagados si lo prefieres.',
        bankPayAllReportsSkippedDescription:
            'Los informes seleccionados no son reembolsables o tienen un importe total de cero o menos. Puedes marcar estos informes como pagados manualmente si lo prefieres.',
        bankPayReportSkippedDescription: 'Este informe no es reembolsable o tiene un importe total de cero o menos. Puedes marcarlo manualmente como pagado si lo prefieres.',
        businessBankAccount: (amount, last4Digits) => (amount ? `pagó ${amount} con la cuenta bancaria ${last4Digits}.` : `pagó con la cuenta bancaria ${last4Digits}`),
        automaticallyPaidWithBusinessBankAccount: (amount, last4Digits) =>
            `pagado ${amount ? `${amount} ` : ''}con la cuenta bancaria terminada en ${last4Digits} vía <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">reglas del espacio de trabajo</a>`,
        paymentWithExpectedDate: ({paymentMessage, expectedDateMessage}) => `${paymentMessage}. ${expectedDateMessage}`,
        invoicePersonalBank: (lastFour) => `Cuenta personal • ${lastFour}`,
        invoiceBusinessBank: (lastFour) => `Cuenta de empresa • ${lastFour}`,
        nextStep: 'Pasos siguientes',
        finished: 'Finalizado',
        flip: 'Cambiar',
        sendInvoice: (amount) => `Enviar factura de ${amount}`,
        expenseAmount: (formattedAmount, comment) => `${formattedAmount}${comment ? ` para ${comment}` : ''}`,
        submitted: (memo) => `enviado${memo ? `, dijo ${memo}` : ''}`,
        markedAsDone: (memo) => `marcado como listo${memo ? `, dijo ${memo}` : ''}`,
        automaticallySubmitted: `envió mediante <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">retrasar envíos</a>`,
        queuedToSubmitViaDEW: 'en cola para enviar a través del flujo de aprobación personalizado',
        failedToAutoSubmitViaDEW: (reason: string) => `no ha podido enviar este informe mediante <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">retrasar envíos</a>. ${reason}`,
        failedToSubmitViaDEW: (reason: string) => `no ha podido enviar este informe. ${reason}`,
        failedToAutoApproveViaDEW: (reason: string) =>
            `no ha podido aprobar mediante <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">reglas del espacio de trabajo</a>. ${reason}`,
        failedToApproveViaDEW: (reason: string) => `no ha podido aprobar. ${reason}`,
        queuedToApproveViaDEW: 'en cola para aprobar a través del flujo de aprobación personalizado',
        trackedAmount: (formattedAmount, comment) => `realizó un seguimiento de ${formattedAmount}${comment ? ` para ${comment}` : ''}`,
        splitAmount: (amount) => `dividir ${amount}`,
        didSplitAmount: (formattedAmount, comment) => `dividió ${formattedAmount}${comment ? ` para ${comment}` : ''}`,
        yourSplit: (amount) => `Tu parte ${amount}`,
        payerOwesAmount: (amount, payer, comment) => `${payer} debe ${amount}${comment ? ` para ${comment}` : ''}`,
        payerOwes: (payer) => `${payer} debe: `,
        payerPaidAmount: (amount, payer) => `${payer ? `${payer} ` : ''}pagó ${amount}`,
        payerPaid: (payer) => `${payer} pagó: `,
        payerSpentAmount: (amount, payer) => `${payer} gastó ${amount}`,
        payerSpent: (payer) => `${payer} gastó: `,
        managerApproved: (manager) => `${manager} aprobó:`,
        managerApprovedAmount: (manager, amount) => `${manager} aprobó ${amount}`,
        payerSettled: (amount) => `pagó ${amount}`,
        automaticallyApproved: `aprobó mediante <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">reglas del espacio de trabajo</a>`,
        approvedAmount: (amount) => `aprobó ${amount}`,
        approvedMessage: `aprobado`,
        unapproved: `no aprobado`,
        automaticallyForwarded: `aprobó mediante <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">reglas del espacio de trabajo</a>`,
        forwarded: (memo) => `aprobó${memo ? `, dijo ${memo}` : ''}`,
        rejectedThisReport: 'rechazó',
        waitingOnBankAccount: (submitterDisplayName: string) => `inició el pago, pero está esperando a que ${submitterDisplayName} añada una cuenta bancaria personal.`,
        waitingOnVendorBankAccount: (vendorDisplayName?: string) =>
            vendorDisplayName
                ? `inició el pago, pero está esperando a que ${vendorDisplayName} añada una cuenta bancaria.`
                : 'inició el pago, pero está esperando a que el proveedor añada una cuenta bancaria.',
        adminCanceledRequest: 'canceló el pago',
        canceledRequest: (amount, submitterDisplayName) => `canceló el pago  ${amount}, porque ${submitterDisplayName} no habilitó tu Billetera Expensify en un plazo de 30 días.`,
        settledAfterAddedBankAccount: (submitterDisplayName, amount) => `${submitterDisplayName} añadió una cuenta bancaria. El pago de ${amount} se ha realizado.`,
        paidElsewhere: (payer, comment) => `${payer ? `${payer} ` : ''}marcó como pagado${comment ? `, diciendo "${comment}"` : ''}`,
        paidWithExpensify: (payer) => `${payer ? `${payer} ` : ''}pagó con la billetera`,
        automaticallyPaidWithExpensify: (payer) =>
            `${payer ? `${payer} ` : ''}pagó con Expensify via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">reglas del espacio de trabajo</a>`,
        reimbursedThisReport: 'reembolsó este informe',
        paidThisBill: 'pagó esta factura',
        reimbursedOnBehalfOf: (actor: string) => `en nombre de ${actor}`,
        reimbursedFromBankAccount: (debitBankAccount: string) => `desde la cuenta bancaria terminada en ${debitBankAccount}`,
        reimbursedCrossBorder: ({amount, debitBankAccount, creditBankAccount}: {amount: string; debitBankAccount: string; creditBankAccount: string}) =>
            `pagó ${amount} desde la cuenta ${debitBankAccount} a la cuenta ${creditBankAccount}`,
        reimbursedSubmitterAddedBankAccount: (submitter: string) => `${submitter} añadió una cuenta bancaria, quitando el informe de espera. El reembolso se ha iniciado`,
        reimbursedWithFastACH: ({
            isCurrentUser,
            submitterLogin,
            creditBankAccount,
            expectedDate,
        }: {
            isCurrentUser: boolean;
            submitterLogin: string;
            creditBankAccount: string;
            expectedDate: string;
        }) =>
            isCurrentUser
                ? `. El dinero está en camino a tu${creditBankAccount ? ` cuenta bancaria terminada en ${creditBankAccount}` : ' cuenta'}. Se estima que el reembolso se completará el ${expectedDate}.`
                : `. El dinero está en camino a la cuenta bancaria de ${submitterLogin}${creditBankAccount ? ` terminada en ${creditBankAccount}` : ''}. Se estima que el reembolso se completará el ${expectedDate}.`,
        reimbursedWithCheck: ' mediante cheque.',
        reimbursedWithStripeConnect: ({
            isCurrentUser,
            submitterLogin,
            creditBankAccount,
            isCard,
        }: {
            isCurrentUser: boolean;
            submitterLogin: string;
            creditBankAccount: string;
            isCard: boolean;
        }) => {
            const paymentMethod = isCard ? 'tarjeta' : 'cuenta bancaria';
            return isCurrentUser
                ? `. El dinero va en camino a tu ${creditBankAccount ? `cuenta bancaria terminada en ${creditBankAccount}` : 'cuenta'} (pagado a través de ${paymentMethod}). Normalmente tarda entre 4 y 5 días laborables.`
                : `. El dinero va en camino a la ${creditBankAccount ? `cuenta bancaria terminada en ${creditBankAccount}` : 'cuenta'} de ${submitterLogin} (pagado mediante ${paymentMethod}). Normalmente tarda 4-5 días laborables.`;
        },
        reimbursedWithACH: ({creditBankAccount, expectedDate}: {creditBankAccount?: string; expectedDate?: string}) =>
            ` con depósito directo (ACH)${creditBankAccount ? ` a la cuenta bancaria terminada en ${creditBankAccount}. ` : '. '}${expectedDate ? `Se estima que el reembolso se completará para el ${expectedDate}.` : 'Esto generalmente toma de 4 a 5 días hábiles.'}`,
        noReimbursableExpenses: 'El importe de este informe no es válido',
        pendingConversionMessage: 'El total se actualizará cuando estés online',
        changedTheExpense: 'cambió el gasto',
        addedReceipt: 'añadió un recibo',
        removedReceipt: 'eliminó un recibo',
        setTheRequest: (valueName, newValueToDisplay) =>
            `${valueName === 'comerciante' || valueName === 'importe' || valueName === 'gasto' ? 'el' : 'la'} ${valueName} a ${newValueToDisplay}`,
        setTheDistanceMerchant: (translatedChangedField, newMerchant, newAmountToDisplay) =>
            `estableció la ${translatedChangedField} a ${newMerchant}, lo que estableció el importe a ${newAmountToDisplay}`,
        removedTheRequest: (valueName, oldValueToDisplay) =>
            `${valueName === 'comerciante' || valueName === 'importe' || valueName === 'gasto' ? 'el' : 'la'} ${valueName} (previamente ${oldValueToDisplay})`,
        updatedTheRequest: (valueName, newValueToDisplay, oldValueToDisplay) =>
            `${valueName === 'comerciante' || valueName === 'importe' || valueName === 'gasto' ? 'el' : 'la'} ${valueName} a ${newValueToDisplay} (previamente ${oldValueToDisplay})`,
        updatedTheDistanceMerchant: (translatedChangedField, newMerchant, oldMerchant, newAmountToDisplay, oldAmountToDisplay) =>
            `cambió la ${translatedChangedField} a ${newMerchant} (previamente ${oldMerchant}), lo que cambió el importe a ${newAmountToDisplay} (previamente ${oldAmountToDisplay})`,
        basedOnAI: 'basado en actividad pasada',
        basedOnMCC: ({rulesLink}: {rulesLink: string}) => (rulesLink ? `basado en <a href="${rulesLink}">reglas del espacio de trabajo</a>` : 'basado en regla del espacio de trabajo'),
        threadExpenseReportName: (formattedAmount, comment) => `${comment ? `${formattedAmount} para ${comment}` : `Gasto de ${formattedAmount}`}`,
        invoiceReportName: ({linkedReportID}: OriginalMessageReportPreview) => `Informe de factura n.º ${linkedReportID}`,
        threadPaySomeoneReportName: (formattedAmount, comment) => `${formattedAmount} enviado${comment ? ` para ${comment}` : ''}`,
        movedFromPersonalSpace: (reportName, workspaceName) => `movió el gasto desde su espacio personal a ${workspaceName ?? `un chat con ${reportName}`}`,
        movedToPersonalSpace: 'movió el gasto a su espacio personal',
        error: {
            invalidCategoryLength: 'La longitud de la categoría escogida excede el máximo permitido (255). Por favor, escoge otra categoría o acorta la categoría primero.',
            invalidTagLength: 'La longitud de la etiqueta escogida excede el máximo permitido (255). Por favor, escoge otra etiqueta o acorta la etiqueta primero.',
            invalidAmount: 'Por favor, ingresa un importe válido antes de continuar',
            invalidDistance: 'Por favor, ingresa una distancia válida antes de continuar',
            invalidReadings: 'Por favor ingrese ambas lecturas de inicio y fin para continuar',
            negativeDistanceNotAllowed: 'La lectura final debe ser mayor que la lectura inicial',
            distanceAmountTooLarge: 'El importe total es demasiado alto. Reduce la distancia o disminuye la tarifa.',
            distanceAmountTooLargeReduceDistance: 'El importe total es demasiado alto. Reduce la distancia.',
            distanceAmountTooLargeReduceRate: 'El importe total es demasiado alto. Disminuye la tarifa.',
            odometerReadingTooLarge: (formattedMax: string) => `Las lecturas del odómetro no pueden superar ${formattedMax}.`,
            unableToSubmitReport: 'No se puede enviar el informe',
            unableToMarkAsDone: 'No se puede marcar como listo',
            allTransactionsPendingDescription: 'No puedes enviar este informe porque todas las transacciones están pendientes. Pueden tardar unos días en procesarse.',
            allTransactionsPendingMarkAsDoneDescription: 'No puedes marcar este informe como listo porque todas las transacciones están pendientes. Pueden tardar unos días en procesarse.',
            allExpensesOnHoldDescription: 'No puedes enviar este informe porque todos los gastos están retenidos. Elimina la retención para enviarlo.',
            allExpensesOnHoldMarkAsDoneDescription: 'No puedes marcar este informe como listo porque todos los gastos están retenidos. Elimina la retención para continuar.',
            reportsNotSubmittedTitle: 'Enviar informes',
            reportsNotMarkedAsDoneTitle: 'Marcar informes como listos',
            reportsNotSubmittedDescription: 'No se han podido enviar estos informes. Comprueba que no haya gastos retenidos o pendientes y vuelve a intentarlo.',
            reportsNotMarkedAsDoneDescription: 'No se ha podido marcar estos informes como completados. Comprueba que no haya gastos retenidos o pendientes y vuelve a intentarlo.',
            stitchOdometerImagesFailed: 'No se pudieron combinar las imágenes del odómetro. Por favor, inténtalo de nuevo más tarde.',
            failedToSaveOdometerDraft: 'No se pudo guardar el borrador del odómetro. Por favor, inténtalo de nuevo.',
            invalidIntegerAmount: 'Por favor, introduce un importe entero en dólares antes de continuar',
            invalidTaxAmount: (amount) => `El importe máximo del impuesto es ${amount}`,
            invalidSplit: 'La suma de las partes debe ser igual al importe total',
            invalidSplitParticipants: 'Introduce un importe superior a cero para al menos dos participantes',
            invalidSplitYourself: 'Por favor, introduce un importe distinto de cero para tu parte',
            noParticipantSelected: 'Por favor, selecciona un participante',
            other: 'Error inesperado. Por favor, inténtalo más tarde.',
            genericHoldExpenseFailureMessage: 'Error inesperado al retener el gasto. Por favor, inténtalo de nuevo más tarde.',
            genericMergeDuplicatesFailureMessage: 'Error inesperado al combinar estos gastos. Por favor, inténtalo de nuevo más tarde.',
            genericUnholdExpenseFailureMessage: 'Error inesperado al desbloquear el gasto. Por favor, inténtalo de nuevo más tarde.',
            payFailedExpenseDeleted: 'El pago falló porque el informe de gastos fue eliminado.',
            genericCreateFailureMessage: 'Error inesperado al enviar este gasto. Por favor, inténtalo más tarde.',
            genericCreateInvoiceFailureMessage: 'Error inesperado al enviar la factura. Por favor, inténtalo de nuevo más tarde.',
            receiptDeleteFailureError: 'Error inesperado al borrar este recibo. Por favor, vuelve a intentarlo más tarde.',
            receiptFailureMessage: '<rbr>Hubo un error al cargar tu recibo. Por favor, <a href="download">guarda el recibo</a> e <a href="retry">inténtalo de nuevo</a> más tarde.</rbr>',
            receiptFailureMessageShort: 'Hubo un error al cargar tu recibo.',
            receiptUploadFailedMessage: 'La carga ha fallado. Inténtalo de nuevo o guárdalo para más tarde.',
            saveReceipt: 'Guardar recibo',
            genericDeleteFailureMessage: 'Error inesperado al eliminar este gasto. Por favor, inténtalo más tarde.',
            genericEditFailureMessage: 'Error inesperado al editar este gasto. Por favor, inténtalo más tarde.',
            descriptionTooLong: 'Esta descripción es demasiado larga. Acórtala o elimina parte del formato.',
            genericSplitFailureMessage: 'Error inesperado al dividir este gasto. Por favor, inténtalo más tarde.',
            genericSmartscanFailureMessage: 'La transacción tiene campos vacíos',
            duplicateWaypointsErrorMessage: 'Por favor, elimina los puntos de ruta duplicados',
            atLeastTwoDifferentWaypoints: 'Por favor, introduce al menos dos direcciones diferentes',
            splitExpenseMultipleParticipantsErrorMessage: 'Solo puedes dividir un gasto entre un único espacio de trabajo o con miembros individuales. Por favor, actualiza tu selección.',
            invalidMerchant: 'Por favor, introduce un comerciante válido',
            atLeastOneAttendee: 'Debe seleccionarse al menos un asistente',
            invalidQuantity: 'Por favor, introduce una cantidad válida',
            quantityGreaterThanZero: 'La cantidad debe ser mayor que cero',
            invalidSubrateLength: 'Debe haber al menos una subtasa',
            invalidRate: 'Tasa no válida para este espacio de trabajo. Por favor, selecciona una tasa disponible en el espacio de trabajo.',
            endDateBeforeStartDate: 'La fecha de finalización no puede ser anterior a la fecha de inicio',
            endDateSameAsStartDate: 'La fecha de finalización no puede ser la misma que la fecha de inicio',
            manySplitsProvided: `El número máximo de divisiones permitidas es ${CONST.IOU.SPLITS_LIMIT}.`,
            dateRangeExceedsMaxDays: `El rango de fechas no puede exceder los ${CONST.IOU.SPLITS_LIMIT} días.`,
            receiptUploadFailedSaveOnlyMessage: 'La carga ha fallado. Guarda tu recibo para conservarlo.',
        },
        dismissReceiptError: 'Descartar error',
        dismissReceiptErrorConfirmation: '¡Atención! Descartar este error eliminará completamente tu recibo cargado. ¿Estás seguro?',
        waitingOnEnabledWallet: (submitterDisplayName) => `inició el pago, pero no se procesará hasta que ${submitterDisplayName} active su billetera`,
        enableWallet: 'Habilitar billetera',
        holdExpense: () => ({
            one: 'Retener gasto',
            other: 'Retener gastos',
        }),
        unholdExpense: 'Desbloquear gasto',
        moveUnreportedExpense: 'Mover gasto no reportado',
        addExistingExpense: 'Añadir gasto existente',
        selectExistingExpense: 'Selecciona al menos un gasto para agregar al informe.',
        emptyStateExistingExpenseTitle: 'No hay gastos existentes',
        emptyStateExistingExpenseSubtitle: 'Parece que no tienes gastos existentes. Puedes crear uno a continuación.',
        addExistingExpenseConfirm: 'Añadir al informe',
        heldExpense: 'retuvo este gasto',
        unheldExpense: 'desbloqueó este gasto',
        newReport: 'Nuevo informe',
        explainHold: () => ({
            one: 'Explica la razón para retener esta solicitud.',
            other: 'Explica la razón para retener estas solicitudes.',
        }),
        explainHoldApprover: () => ({
            one: 'Explica qué necesitas antes de aprobar este gasto.',
            other: 'Explica qué necesitas antes de aprobar estos gastos.',
        }),
        retract: 'Retractar',
        reopened: 'reabrir',
        reopenReport: 'Reabrir informe',
        reopenExportedReportConfirmation: ({connectionName}) =>
            `Este informe ya ha sido exportado a ${connectionName}. Cambiarlo puede provocar discrepancias en los datos. ¿Estás seguro de que deseas reabrir este informe?`,
        reason: 'Razón',
        retracted: 'retractado',
        holdReasonRequired: 'Se requiere una razón para retener.',
        expenseWasPutOnHold: 'Este gasto está retenido',
        expenseOnHold: 'Este gasto está retenido. Revisa los comentarios para saber como proceder.',
        expensesOnHold: 'Todos los gastos están retenidos. Revisa los comentarios para saber como proceder.',
        expenseDuplicate: 'Este gasto tiene detalles similares a otro. Por favor, revisa los duplicados para continuar.',
        someDuplicatesArePaid: 'Algunos de estos duplicados ya han sido aprobados o pagados.',
        someDuplicatesAreUnavailable: 'Algunos de estos duplicados no se pudieron cargar, así que solo puedes conservarlos todos.',
        cardDuplicatesCannotBeMerged: 'Los gastos con tarjeta no se pueden combinar entre sí, así que solo puedes conservarlos todos.',
        keepCardDuplicate: 'Los gastos con tarjeta no se pueden eliminar, así que conserva el gasto con tarjeta.',
        reviewDuplicates: 'Revisar duplicados',
        keepAll: 'Mantener todos',
        keepSelected: 'Mantener seleccionado',
        noDuplicatesTitle: '¡Todo listo!',
        noDuplicatesDescription: 'No hay transacciones duplicadas para revisar aquí.',
        confirmApprove: 'Confirmar importe a aprobar',
        confirmApprovalWithHeldAmount: 'El informe contiene gastos retenidos. ¿Quieres aprobar sólo los gastos que cumplen con los requisitos o aprobar todo el informe?',
        confirmApprovalAllHoldAmount: 'Todos los gastos están retenidos. ¿Aprobar de todos modos?',
        confirmPay: 'Confirmar importe de pago',
        wisePaymentSummary: {
            confirmPayment: 'Confirmar pago',
            employeeWillReceive: 'El empleado recibirá',
            companyWillPay: 'La empresa pagará',
            totalFees: 'Comisiones totales',
            fxRate: 'Tipo de cambio',
            paymentDetails: 'Detalles del pago',
            employeeReceived: 'El empleado recibió',
            paymentDisclosure: ({buttonText}: {buttonText: string}) =>
                `<muted-text-micro>El destinatario podría recibir menos debido a las comisiones de su banco y a impuestos extranjeros. Al hacer clic en ${buttonText}, acepto los <a href="${CONST.WISE.TERMS_URL}">Términos de uso</a> y la <a href="${CONST.WISE.PRIVACY_URL}">Política de privacidad</a> de Wise.</muted-text-micro>`,
            payAll: 'Pagar todo',
            fxRateExpiredTitle: 'Tipo de cambio caducado',
            fxRatesExpiredTitle: 'Tipos de cambio caducados',
            fxRateExpiredPrompt: 'Revisa el tipo de cambio más reciente antes de pagar.',
            fxRatesExpiredPrompt: 'Revisa los tipos de cambio más recientes antes de pagar.',
            getLatestRate: 'Obtener el tipo de cambio más reciente',
            getLatestRates: 'Obtener los tipos de cambio más recientes',
            reportCount: ({count}: {count: number}) => ({
                one: '1 informe',
                other: `${count} informes`,
            }),
            amountAboveWiseMaximum: ({limit}: {limit: string}) => `Lo máximo que puedes pagar a través de Wise es ${limit}. Paga de otra forma y marca el informe como pagado.`,
            amountBelowWiseMinimum: ({limit}: {limit: string}) => `Lo mínimo que puedes pagar a través de Wise es ${limit}. Paga de otra forma y marca el informe como pagado.`,
            amountTooSmallForWise: 'Este importe es demasiado bajo para pagarlo a través de Wise. Paga de otra forma y marca el informe como pagado.',
            paymentUnavailable: ({currency}: {currency: string}) =>
                `No pudimos configurar este pago. Nuestro socio de pagos no puede enviar dinero a una cuenta bancaria en ${currency} en este momento, y ya se nos ha notificado. Para pagar ahora, paga de otra forma y marca el informe como pagado.`,
            downloadReceipt: 'Descargar recibo',
            paymentServicesProvidedByWise: 'Servicios de pago proporcionados por Wise',
            companyPaid: 'Pagado por la empresa',
            vet: 'VET (tipo de cambio efectivo)',
            floatingRateNote: ({currency}: {currency: string}) =>
                `El tipo de cambio de ${currency} no está garantizado, por lo que el importe que recibe la persona empleada es una estimación.`,
            amountAboveRecipientMaximum: ({limit}: {limit: string}) => `El máximo que puedes enviar a este destinatario es ${limit}.`,
            amountAboveReportLimit: ({limit}: {limit: string}) =>
                `El límite de reembolso para un solo informe es de ${limit}. Divide el informe en informes más pequeños para poder pagarlo.`,
        },
        confirmPayAmount: 'Paga lo que no está retenido, o paga el informe completo.',
        confirmPayAllHoldAmount: () => ({
            one: 'Este gasto está retenido. ¿Quieres pagarlo de todos modos?',
            other: 'Estos gastos están retenidos. ¿Quieres pagarlos de todos modos?',
        }),
        payOnly: 'Solo pagar',
        approveOnly: 'Solo aprobar',
        hold: 'Retener',
        sendToSomeone: 'Enviar a alguien',
        submitToEmployer: 'Enviar a mi empleador',
        unhold: 'Desbloquear',
        holdEducationalTitle: '¿Deberías retener este gasto?',
        whatIsHoldExplain: 'Retener es como presionar "pausa" en un gasto hasta que estés listo para enviarlo.',
        whatIsHoldExplainDM: 'Retener es como presionar "pausa" en un gasto hasta que estés listo para enviarlo.',
        holdIsLeftBehind: 'Los gastos retenidos se quedan fuera incluso si envías un informe completo.',
        holdIsLeftBehindDM: 'Los gastos retenidos no se enviarán hasta que los desbloquees.',
        unholdWhenReady: 'Desbloquea los gastos cuando estés listo para enviarlos.',
        unholdWhenReadyDM: 'Desbloquea los gastos cuando estés listo para enviarlos.',
        changePolicyEducational: {
            title: '¡Has movido este informe!',
            description: 'Revisa cuidadosamente estos elementos, que tienden a cambiar al trasladar informes a un nuevo espacio de trabajo.',
            reCategorize: '<strong>Vuelve a categorizar los gastos</strong> para cumplir con las reglas del espacio de trabajo.',
            workflows: 'Este informe ahora puede estar sujeto a un <strong>flujo de aprobación</strong> diferente.',
        },
        changeWorkspace: 'Cambiar espacio de trabajo',
        set: 'estableció',
        changed: 'cambió',
        removed: 'eliminó',
        transactionPending: 'Transacción pendiente.',
        transactionPendingDescription: 'Transacción pendiente. Puede tardar unos días en contabilizarse.',
        chooseARate: 'Selecciona una tasa de reembolso por milla o kilómetro para el espacio de trabajo',
        rateValidDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} a ${endDate}`,
        rateValidFrom: ({startDate}: {startDate: string}) => `Válido desde ${startDate}`,
        rateValidUntil: ({endDate}: {endDate: string}) => `Válido hasta ${endDate}`,
        unapprove: 'Desaprobar',
        unapproveReport: 'Anular la aprobación del informe',
        headsUp: 'Atención!',
        unapproveWithIntegrationWarning: (accountingIntegration) =>
            `Este informe ya se ha exportado a ${accountingIntegration}. Modificarlo puede provocar discrepancias en los datos. ¿Estás seguro de que deseas cancelar la aprobación de este informe?`,
        reimbursable: 'reembolsable',
        nonReimbursable: 'no reembolsable',
        bookingPending: 'Esta reserva está pendiente',
        bookingPendingDescription: 'Esta reserva está pendiente porque aún no se ha pagado.',
        bookingArchived: 'Esta reserva está archivada',
        bookingArchivedDescription: 'Esta reserva está archivada porque la fecha del viaje ha pasado. Agregue un gasto por el importe final si es necesario.',
        attendees: 'Asistentes',
        totalPerAttendee: 'Por asistente',
        whoIsYourAccountant: '¿Quién es tu contador?',
        paymentComplete: 'Pago completo',
        time: 'Tiempo',
        startDate: 'Fecha de inicio',
        endDate: 'Fecha de finalización',
        startTime: 'Hora de inicio',
        endTime: 'Hora de finalización',
        deleteSubrate: 'Eliminar subtasa',
        deleteSubrateConfirmation: '¿Estás seguro de que deseas eliminar esta subtasa?',
        quantity: 'Cantidad',
        subrateSelection: 'Selecciona una subtasa e introduce una cantidad.',
        qty: 'Cant',
        firstDayText: () => ({
            one: `Primer día: 1 hora`,
            other: (count: number) => `Primer día: ${count} horas`,
        }),
        lastDayText: () => ({
            one: `Último día: 1 hora`,
            other: (count: number) => `Último día: ${count} horas`,
        }),
        tripLengthText: () => ({
            one: `Viaje: 1 día completo`,
            other: (count: number) => `Viaje: ${count} días completos`,
        }),
        dates: 'Fechas',
        rates: 'Tasas',
        submitsTo: (name) => `Se envía a ${name}`,
        reject: {
            educationalTitle: '¿Debes retener o rechazar?',
            educationalText: 'Si no estás listo para aprobar o pagar un gasto, puedes retenerlo o rechazarlo.',
            holdExpenseTitle: 'Retén un gasto para pedir más detalles antes de aprobarlo o pagarlo.',
            approveExpenseTitle: 'Aprueba otros gastos mientras los gastos retenidos permanecen asignados a ti.',
            heldExpenseLeftBehindTitle: 'Los gastos retenidos se dejan atrás cuando apruebas un informe completo.',
            rejectExpenseTitle: 'Rechaza un gasto que no tengos intención de aprobar o pagar.',
            reasonPageTitle: 'Rechazar gasto',
            reasonPageDescription: 'Explica por qué no aprobarás este gasto.',
            rejectReason: 'Motivo del rechazo',
            markAsResolved: 'Marcar como resuelto',
            rejectedStatus: 'Este gasto fue rechazado. Estamos esperando que soluciones los problemas y lo marques como resuelto para poder enviarlo.',
            reportActions: {
                rejectedExpense: 'rechazó este gasto',
                markedAsResolved: 'marcó el motivo del rechazo como resuelto',
            },
        },
        rejectReport: {
            title: () => ({
                one: 'Rechazar informe',
                other: 'Rechazar informes',
            }),
            description: () => ({
                one: 'Explica por qué rechazas este informe:',
                other: 'Explica por qué rechazas estos informes:',
            }),
            rejectReason: 'Motivo del rechazo',
            selectTarget: 'Elige al miembro al que devolver este informe para su revisión:',
            lastApprover: 'Último aprobador',
            submitter: 'Remitente',
            rejectedReportMessage: 'Este informe fue rechazado.',
            rejectedNextStep: 'Este informe fue rechazado. Esperando a que corrijas los problemas y lo vuelvas a enviar manualmente.',
            selectMemberError: 'Selecciona un miembro al que devolver este informe.',
            couldNotReject: 'No se pudo rechazar el informe. Por favor, inténtalo de nuevo.',
            couldNotRejectExpense: 'No se ha podido rechazar el gasto porque es posible que ya se haya movido o rechazado.',
        },
        moveExpenses: 'Mover a informe',
        autoReport: 'Informe automático',
        autoReportDescription: 'Añadir a los informes borrador en nombre del empleado',
        moveExpensesMaxTransactionsError: `Los informes están limitados a ${CONST.REPORT.MAX_TRANSACTIONS} gastos. Por favor, mueve algunos a otro informe.`,
        moveExpensesError: 'No puedes mover gastos per diem a informes de otros espacios de trabajo, porque las tarifas de dietas pueden diferir entre espacios de trabajo.',
        submitReportTo: {
            sendExpense: 'Envía a cualquiera',
            sendExpenseSubtitle: 'Invita a cualquiera a Expensify usando su dirección de correo electrónico o número de teléfono.',
            selectRecipientError: 'Selecciona o introduce un destinatario para continuar.',
        },
        changeApprover: {
            title: 'Cambiar aprobador',
            header: (workflowSettingLink) =>
                `Elige una opción para cambiar el aprobador de este informe. (Actualiza la <a href="${workflowSettingLink}">configuración del espacio de trabajo</a> para cambiarlo de forma permanente en todos los informes.)`,
            changedApproverMessage: (managerID) => `cambió el aprobador a <mention-user accountID="${managerID}"/>`,
            changedFinalApproverMessage: (managerID) => `cambió el aprobador final a <mention-user accountID="${managerID}"/>`,
            reassignedApproverMessage: (managerID) => `reasignó el aprobador a <mention-user accountID="${managerID}"/> mediante una actualización de flujo de trabajo`,
            reassignedApprovalMessage: (newApproverID, previousApproverID) =>
                previousApproverID
                    ? `cambió el aprobador a <mention-user accountID="${newApproverID}"/>, omitió a <mention-user accountID="${previousApproverID}"/>`
                    : `cambió el aprobador a <mention-user accountID="${newApproverID}"/>`,
            actions: {
                addApprover: 'Añadir aprobador',
                addApproverSubtitle: 'Añade un aprobador adicional al flujo de trabajo existente.',
                bypassApprovers: 'Omitir aprobadores',
                bypassApproversSubtitle: 'Asígnate como aprobador final y omite a los aprobadores restantes.',
                reassignApprover: 'Reasignar aprobador',
                reassignApproverSubtitle: 'Omite al aprobador actual y asigna un nuevo aprobador.',
                reassignApproverPageHeader: 'Elige un aprobador sustituto y luego sigue el resto del flujo de aprobación.',
            },
            addApprover: {
                subtitle: 'Elige un aprobador adicional para este informe antes de que lo enviemos por el resto del flujo de aprobación.',
                bulkSubtitle: 'Elige un aprobador adicional para estos informes antes de que los enviemos por el resto del flujo de aprobación.',
            },
            bulkSubtitle: 'Elige una opción para cambiar el aprobador de estos informes.',
            delegateSubmitNotOnPolicyForWingman: (originalManager: string) =>
                `Este informe se envió a <mention-user>@${originalManager}</mention-user> en lugar de a ti (su sustituto de vacaciones) porque no eres miembro de la política de este informe`,
            delegateSubmitNotOnPolicyAsOriginalManager: (originalManager: string, delegate: string) =>
                `Este informe se te envió a ti en lugar de a tu sustituto de vacaciones <mention-user>@${delegate}</mention-user> porque no es miembro de la política de este informe`,
            delegateSubmitNotOnPolicy: (originalManager: string, delegate: string) =>
                `Este informe se envió a <mention-user>@${originalManager}</mention-user> en lugar de a su delegado de vacaciones <mention-user>@${delegate}</mention-user> porque no es miembro de la política de este informe`,
            delegateSubmitCannotApproveOwnReportForWingman: (originalManager: string) =>
                `Este informe se envió a <mention-user>@${originalManager}</mention-user> para su aprobación, ya que no puedes aprobar tus propios informes`,
            delegateSubmitCannotApproveOwnReportAsOriginalManager: (delegate: string) =>
                `Este informe se te envió para su aprobación porque tu delegado de vacaciones, <mention-user>@${delegate}</mention-user>, no puede aprobar sus propios informes`,
            delegateSubmitCannotApproveOwnReport: (originalManager: string, delegate: string) =>
                `Este informe se envió a <mention-user>@${originalManager}</mention-user> para su aprobación ya que su delegado de vacaciones, <mention-user>@${delegate}</mention-user>, no puede aprobar sus propios informes`,
        },
        chooseWorkspace: 'Elige un espacio de trabajo',
        routedDueToDEW: (to: string, reason?: string) => `informe enviado a ${to}${reason ? ` porque ${reason}` : ''}`,
        timeTracking: {
            hoursAt: ({count, rate}: {count: number; rate: string}) => ({
                one: `1 hora a ${rate} / hora`,
                other: `${count} horas a ${rate} / hora`,
            }),
            hrs: 'h',
            hours: 'Horas',
            ratePreview: (rate: string) => `${rate} / hora`,
            amountTooLargeError: 'El importe total es demasiado alto. Reduce las horas o disminuye la tasa.',
        },
        correctRateError: 'Corrige el error de la tasa y vuelve a intentarlo.',
        AskToExplain: `. <a href="${CONST.CONCIERGE_EXPLAIN_LINK_PATH}">Explicar<sparkles-icon/></a>`,
        conciergeAutoMatchedVendor: ({vendorName}: {vendorName: string}) => `Concierge asoció este gasto con <strong>${vendorName}</strong>`,
        rulesModifiedFields: {
            reimbursable: (value: boolean) => (value ? 'marcó el gasto como "reembolsable"' : 'marcó el gasto como "no reembolsable"'),
            billable: (value: boolean) => (value ? 'marcó el gasto como "facturable"' : 'marcó el gasto como "no facturable"'),
            tax: (value: string, isFirst: boolean) => (isFirst ? `estableció la tasa de impuesto a "${value}"` : `tasa de impuesto a "${value}"`),
            reportName: (value: string) => `movió este gasto al informe "${value}"`,
            common: (key: keyof PolicyRulesModifiedFields | keyof PersonalRulesModifiedFields, value: string, isFirst: boolean) => {
                const field = translations.common[key].toLowerCase();
                return isFirst ? `estableció el ${field} a "${value}"` : `${field} a "${value}"`;
            },
            formatPersonalRules: (fragments: string, route: string) => `${fragments} vía <a href="${route}">reglas de gastos personales</a>`,
            formatPolicyRules: (fragments: string, route: string) => `${fragments} vía <a href="${route}">reglas del espacio de trabajo</a>`,
        },
        duplicateNonDefaultWorkspacePerDiemError: 'No puedes duplicar gastos de viáticos entre espacios de trabajo porque las tarifas pueden variar entre ellos.',
        cannotDuplicateDistanceExpense: 'No puedes duplicar gastos de distancia entre espacios de trabajo porque las tasas pueden diferir entre espacios de trabajo.',
        bulkDuplicateLimit: `Solo puedes duplicar hasta ${CONST.SEARCH.BULK_DUPLICATE_LIMIT} gastos a la vez. Por favor, selecciona menos gastos e inténtalo de nuevo.`,
        taxDisabledAlert: {
            title: 'Impuesto deshabilitado',
            prompt: 'Habilita el seguimiento de impuestos en el espacio de trabajo para editar los detalles del gasto o eliminar el impuesto de este gasto.',
            confirmText: 'Eliminar impuesto',
        },
        deletePendingExpense: 'Eliminar gasto pendiente',
        deleteConfirmationPendingBYOC: '¿Seguro que quieres eliminar este gasto? Está pendiente y es posible que lo volvamos a importar si se contabiliza.',
        deleteConfirmationSomePendingBYOC: '¿Seguro que quieres eliminar estos gastos? Algunos están pendientes y es posible que los volvamos a importar si se contabilizan.',
        categoryDisabledAlert: {
            title: 'Categoría deshabilitada',
            prompt: 'Habilita las categorías en el espacio de trabajo para editar los detalles del gasto o eliminar la categoría de este gasto.',
            confirmText: 'Eliminar categoría',
        },
        tagDisabledAlert: {
            title: 'Etiqueta deshabilitada',
            prompt: 'Habilita las etiquetas en el espacio de trabajo para editar los detalles del gasto o eliminar la etiqueta de este gasto.',
            confirmText: 'Eliminar etiqueta',
        },
        undeletedExpense: 'restauró este gasto',
        conciergeAutoSelectedDistanceRates: ({policyName}: {policyName: string}) => `se han actualizado las tarifas de kilometraje para el nuevo espacio de trabajo: ${policyName}`,
        reportCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} informe`,
                other: (count: number) => `${formattedCount ?? count} informes`,
            };
        },
        payViaABA: 'Pagar mediante ABA',
        missingABADepositAccount: ({name}: {name: string}) => `${name} no tiene una cuenta bancaria en AUD. Pídele que añada una y vuelve a intentarlo.`,
        submittersMissingABADepositAccount: 'Uno o más remitentes no tienen una cuenta bancaria en AUD. Pídeles que añadan una y vuelve a intentarlo.',
        waitForABAFile: 'Espera mientras generamos el archivo ABA.',
        successABAFile: '¡Tu archivo ABA se ha generado! Si no se descargó automáticamente, usa el botón de abajo.',
        reportsWithNothingToPayViaABA: 'Uno o más informes no tienen nada que pagar, por lo que no se incluyeron en el archivo ABA.',
        reportsLeftOutOfABAFile: 'Uno o más informes no se incluyeron en el archivo ABA. Por favor, inténtalo de nuevo más tarde.',
        editMultipleDescription: 'Los cambios se aplicarán a todos los gastos y anularán cualquier valor establecido previamente.',
        updatedExpenses: () => ({
            one: 'Se actualizó 1 gasto',
            other: (count: number) => `Actualizó ${count} gastos`,
        }),
        payViaABADifferentWorkspaces: 'Solo puedes pagar informes dentro del mismo espacio de trabajo.',
        nothingToPayViaABA: 'Los informes seleccionados no tienen nada que pagar, por lo que no se creó ningún archivo ABA.',
    },
    transactionMerge: {
        listPage: {
            header: 'Fusionar gastos',
            noEligibleExpenseFound: 'No se encontraron gastos válidos',
            noEligibleExpenseFoundSubtitle: `<muted-text><centered-text>No tienes ningún gasto que pueda fusionarse con éste. <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">Obtén más información</a> sobre gastos válidos.</centered-text></muted-text>`,
            selectTransactionToMerge: ({reportName}) => `Selecciona un <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">gasto válido</a> con el que fusionar <strong>${reportName}</strong>.`,
        },
        receiptPage: {
            header: 'Selecciona el comprobante',
            pageTitle: 'Selecciona el comprobante que deseas conservar:',
        },
        detailsPage: {
            header: 'Selecciona los detalles',
            pageTitle: 'Selecciona los detalles que deseas conservar:',
            noDifferences: 'No se encontraron diferencias entre las transacciones',
            pleaseSelectError: ({field}: {field: string}) => {
                return `Por favor, selecciona un(a) ${field}`;
            },
            pleaseSelectAttendees: 'Por favor, selecciona asistentes',
            selectAllDetailsError: 'Selecciona todos los detalles antes de continuar.',
        },
        confirmationPage: {
            header: 'Confirma los detalles',
            pageTitle: 'Confirma los detalles que conservarás. Los detalles que no conserves serán eliminados.',
            confirmButton: 'Fusionar gastos',
            sourceExpenseDeleted: 'Uno de estos gastos se eliminó, así que no se pueden combinar.',
        },
    },
    share: {
        shareToExpensify: 'Compartir para Expensify',
        messageInputLabel: 'Mensaje',
    },
    notificationPreferencesPage: {
        header: 'Preferencias de avisos',
        label: 'Avisar sobre nuevos mensajes',
        notificationPreferences: {
            always: 'Inmediatamente',
            daily: 'Cada día',
            mute: 'Nunca',
            hidden: 'Oculto',
        },
    },
    loginField: {
        numberHasNotBeenValidated: 'El número no está validado todavía. Haz click en el botón para reenviar el enlace de confirmación via SMS.',
        emailHasNotBeenValidated: 'El correo electrónico no está validado todavía. Haz click en el botón para reenviar el enlace de confirmación via correo electrónico.',
    },
    avatarWithImagePicker: {
        uploadPhoto: 'Subir foto',
        removePhoto: 'Eliminar foto',
        editImage: 'Editar foto',
        viewPhoto: 'Ver foto',
        imageUploadFailed: 'Error al cargar la imagen',
        deleteWorkspaceError: 'Lo sentimos, hubo un problema eliminando el avatar de tu espacio de trabajo',
        sizeExceeded: ({maxUploadSizeInMB}: {maxUploadSizeInMB: number}) => `La imagen supera el tamaño máximo de ${maxUploadSizeInMB} MB.`,
        resolutionConstraints: ({minHeightInPx, minWidthInPx, maxHeightInPx, maxWidthInPx}: {minHeightInPx: number; minWidthInPx: number; maxHeightInPx: number; maxWidthInPx: number}) =>
            `Por favor, elige una imagen más grande que ${minHeightInPx}x${minWidthInPx} píxeles y más pequeña que ${maxHeightInPx}x${maxWidthInPx} píxeles.`,
        notAllowedExtension: ({allowedExtensions}: {allowedExtensions: string[]}) => `La foto de perfil debe ser de uno de los siguientes tipos: ${allowedExtensions.join(', ')}.`,
    },
    avatarPage: {
        title: 'Editar foto de perfil',
        upload: 'Subir',
        uploadPhoto: 'Subir foto',
        selectAvatar: 'Seleccionar avatar',
        choosePresetAvatar: 'O elige un avatar personalizado',
    },
    modal: {
        backdropLabel: 'Fondo del Modal',
    },
    nextStep: {
        message: {
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Esperando a que <strong>tú</strong> añadas gastos.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Esperando a que <strong>${actor}</strong> añada gastos.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Esperando a que un administrador añada gastos.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Esperando a que <strong>tú</strong> envíes los gastos.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Esperando a que <strong>${actor}</strong> envíe los gastos.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Esperando a que un administrador envíe los gastos.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_MARK_AS_DONE]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Esperando a que <strong>tú</strong> marques esto como hecho.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Esperando a que <strong>${actor}</strong> marque esto como hecho.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Esperando a que un administrador marque esto como hecho.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION]: (params: ReportNextStepMessageParams) => `¡No se requiere ninguna acción adicional!`,
            [CONST.NEXT_STEP.MESSAGE_KEY.CHANGE_WORKSPACE]: (params: ReportNextStepMessageParams) => `Cambia el espacio de trabajo del informe para realizar más acciones.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.APPROVE_ONLY_SUBMIT_BLOCKED]: (params: ReportNextStepMessageParams) =>
                `Solo puedes aprobar en este espacio de trabajo. Mueve este informe a otro para enviarlo.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT]: ({actor, actorType, requiredDepositCurrency}: ReportNextStepMessageParams) => {
                const account = requiredDepositCurrency ? `Cuenta bancaria en ${requiredDepositCurrency}` : 'cuenta bancaria';
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Esperando a que <strong>tú</strong> añadas una ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Esperando a que <strong>${actor}</strong> añada una ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Esperando a que un administrador añada una ${account}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT]: ({actor, actorType, eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `el ${eta} de cada mes` : ` ${eta}`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Esperando a que tus gastos se envíen automáticamente${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Esperando a que los gastos de <strong>${actor}</strong> se envíen automáticamente${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Esperando a que los gastos de un administrador se envíen automáticamente${formattedETA}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Esperando a que <strong>tú</strong> soluciones los problemas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Esperando a que <strong>${actor}</strong> solucione los problemas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Esperando a que un administrador solucione los problemas.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Esperando a que <strong>tú</strong> apruebes la factura.` : `Esperando a que <strong>tú</strong> apruebes los gastos.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Esperando a que <strong>${actor}</strong> apruebe la factura.` : `Esperando a que <strong>${actor}</strong> apruebe los gastos.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Esperando a que un administrador apruebe la factura.` : `Esperando a que un administrador apruebe los gastos.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_EXPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Esperando a que <strong>tú</strong> exportes este informe.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Esperando a que <strong>${actor}</strong> exporte este informe.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Esperando a que un administrador exporte este informe.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Esperando a que <strong>tú</strong> pagues esta factura.` : `Esperando a que <strong>tú</strong> pagues los gastos.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Esperando a que <strong>${actor}</strong> pague esta factura.` : `Esperando a que <strong>${actor}</strong> pague los gastos.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Esperando a que un administrador pague esta factura.` : `Esperando a que un administrador pague los gastos.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `para el ${eta}` : ` ${eta}`;
                }
                return `Esperando a que se complete el pago${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_CANCELLED_REIMBURSEMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `para el ${eta}` : ` ${eta}`;
                }
                return `Esperando a que el pago cancelado termine de procesarse${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT_REVIEW]: (params: ReportNextStepMessageParams) => `Pago en espera, recibirás otra actualización.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.SUBMITTING_TO_SELF]: (params: ReportNextStepMessageParams) =>
                `¡Ups! Parece que estás enviando este informe a <strong>ti mismo</strong>. Aprobar tus propios informes está <strong>prohibido</strong> por tu espacio de trabajo. Envía este informe a otra persona o contacta con tu administrador para cambiar la persona a la que lo envías.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Este informe fue rechazado. Se está esperando a <strong>ti</strong> para que soluciones los problemas y lo vuelvas a enviar manualmente.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Este informe fue rechazado. Se está esperando a que <strong>${actor}</strong> solucione los problemas y lo envíe de nuevo manualmente.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Este informe fue rechazado. Se está esperando a que un administrador solucione los problemas y lo vuelva a enviar manualmente.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.STRICT_POLICY_RULE_VIOLATIONS]: (params: ReportNextStepMessageParams) =>
                `Esperando a que soluciones los problemas. Tus administradores han restringido el envío de gastos con incumplimientos.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_SUBMIT_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Este informe no se puede enviar. Revisa los comentarios para resolverlo.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_APPROVE_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Este informe no se puede aprobar. Revisa los comentarios para resolverlo.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_OFFLINE]: (params: ReportNextStepMessageParams) =>
                `Esperando a que vuelvas a conectarte para determinar los siguientes pasos.`,
        },
        eta: {
            [CONST.NEXT_STEP.ETA_KEY.SHORTLY]: 'en breve',
            [CONST.NEXT_STEP.ETA_KEY.TODAY]: 'más tarde hoy',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK]: 'el domingo',
            [CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY]: 'el 1 y el 16 de cada mes',
            [CONST.NEXT_STEP.ETA_KEY.LAST_BUSINESS_DAY_OF_MONTH]: 'el último día hábil del mes',
            [CONST.NEXT_STEP.ETA_KEY.LAST_DAY_OF_MONTH]: 'el último día del mes',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_TRIP]: 'al final de tu viaje',
        },
        scheduleEta: {
            weekly: {monday: 'el lunes', tuesday: 'el martes', wednesday: 'el miércoles', thursday: 'el jueves', friday: 'el viernes', saturday: 'el sábado', sunday: 'el domingo'},
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `el ${firstDay} y el ${secondDay} de cada mes`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `el ${firstDay} y el último día de cada mes`,
            monthlyLastWeekday: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'el último lunes del mes',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'el último martes del mes',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'el último miércoles del mes',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'el último jueves del mes',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'el último viernes del mes',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'el último sábado del mes',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'el último domingo del mes',
            },
        },
        autoExport: {
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL]: 'Este informe se exportará después de la aprobación final.',
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID]: 'Los gastos reembolsables se exportarán cuando se pague este informe.',
        },
    },
    profilePage: {
        profile: 'Perfil',
        preferredPronouns: 'Pronombres preferidos',
        selectYourPronouns: 'Selecciona tus pronombres',
        selfSelectYourPronoun: 'Auto-selecciona tu pronombre',
        emailAddress: 'Dirección de correo electrónico',
        setMyTimezoneAutomatically: 'Configura mi zona horaria automáticamente',
        timezone: 'Zona horaria',
        invalidFileMessage: 'Archivo inválido. Pruebe con una imagen diferente.',
        avatarUploadFailureMessage: 'No se pudo subir el avatar. Por favor, inténtalo de nuevo.',
        online: 'En línea',
        offline: 'Desconectado',
        syncing: 'Sincronizando',
        profileAvatar: 'Perfil avatar',
        customInstructions: 'Instrucciones personalizadas',
        copilotIntoAccount: 'Copilot a la cuenta',
        seeChatHistory: 'Ver historial del chat',
        viewAgentHistory: 'Ver historial del agente',
        publicSection: {
            title: 'Público',
            subtitle: 'Estos detalles se muestran en tu perfil público, a disposición de los demás.',
        },
        privateSection: {
            title: 'Privado',
            subtitle: 'Estos detalles se utilizan para viajes y pagos. Nunca se mostrarán en tu perfil público.',
        },
        aiPromptSection: {
            title: 'Indicaciones de IA',
            subtitle: 'Escribe instrucciones personalizadas',
            prompt: 'Indicador',
            editPrompt: 'Editar mensaje',
            promptCannotBeEmpty: 'El campo de indicaciones no puede estar vacío',
            saved: 'Guardado',
        },
    },
    securityPage: {title: 'Seguridad', subtitle: 'Mantén tu cuenta segura.', goToSecurity: 'Volver a la página de seguridad'},
    shareCodePage: {
        title: 'Tu código',
        subtitle: 'Invita a miembros a Expensify compartiendo tu código QR personal o enlace de invitación.',
    },
    pronounsPage: {
        pronouns: 'Pronombres',
        isShownOnProfile: 'Tus pronombres se muestran en tu perfil.',
        placeholderText: 'Buscar para ver opciones',
    },
    contacts: {
        contactMethods: 'Métodos de contacto',
        featureRequiresValidate: 'Esta función requiere que valides tu cuenta.',
        validateAccount: 'Valida tu cuenta',
        helpText: ({email}: {email: string}) =>
            `Agrega más formas de iniciar sesión y enviar recibos a Expensify.<br/><br/>Agrega una dirección de correo electrónico para reenviar recibos a <a href="mailto:${email}">${email}</a> o agrega un número de teléfono para enviar recibos por mensaje de texto al 47777 (solo números de EE. UU.).`,
        pleaseVerify: 'Por favor, verifica este método de contacto.',
        getInTouch: 'Usaremos este método para comunicarnos contigo.',
        enterSecurityCode: (contactMethod: string) => `Introduce el código de seguridad enviado a ${contactMethod}. Debería llegar en uno o dos minutos.`,
        setAsDefault: 'Establecer como predeterminado',
        yourDefaultContactMethod:
            'Este es tu método de contacto predeterminado. Antes de poder eliminarlo, tendrás que elegir otro método de contacto y haz clic en "Establecer como predeterminado".',
        yourDefaultContactMethodRestrictedSwitch: 'Este es tu método de contacto predeterminado actual. Tu empresa ha restringido su eliminación o modificación.',
        removeContactMethod: 'Eliminar método de contacto',
        removeAreYouSure: '¿Estás seguro de que quieres eliminar este método de contacto? Esta acción no se puede deshacer.',
        failedNewContact: 'Se ha producido un error al añadir este método de contacto.',
        genericFailureMessages: {
            requestContactMethodValidateCode: 'No se ha podido enviar un nuevo código de seguridad. Por favor, espera un momento y vuelve a intentarlo.',
            validateSecondaryLogin: 'Código de seguridad incorrecto o no válido. Inténtalo de nuevo o solicita un código nuevo.',
            deleteContactMethod: 'No se ha podido eliminar este método de contacto. Por favor, contacta con Concierge para obtener ayuda.',
            setDefaultContactMethod: 'No se pudo establecer un nuevo método de contacto predeterminado. Por favor contacta con Concierge para obtener ayuda.',
            setAlertContactMethod: 'Error al actualizar el método de contacto. Por favor, inténtalo de nuevo.',
            addContactMethod: 'Se ha producido un error al añadir este método de contacto. Por favor, contacta con Concierge para obtener ayuda.',
            enteredMethodIsAlreadySubmitted: 'El método de contacto ingresado ya existe',
            passwordRequired: 'Se requiere contraseña',
            contactMethodRequired: 'Se requiere método de contacto',
            invalidContactMethod: 'Método de contacto no válido',
        },
        newContactMethod: 'Nuevo método de contacto',
        yourContactMethods: 'Tus métodos de contacto',
        alerts: 'Alertas',
        usedForNotifications: 'Usado para notificaciones',
        usedForAlerts: `Usado para <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">alertas urgentes</a>`,
        usedForNotificationsAndAlerts: `Usado para notificaciones y <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">alertas urgentes</a>`,
        useForAlerts: 'Usar para alertas',
        goBackContactMethods: 'Volver a métodos de contacto',
        integrationServerLogin: {
            title: 'Integraciones',
            description: 'Se usa para la API de Integration Server.',
            removeDescription: 'Si eliminas este inicio de sesión, se revocará el acceso de la API de Integration Server.',
            partnerDescription: ({partnerName}: {partnerName: string}) => `Se usa para la integración con ${partnerName}.`,
            partnerRemoveDescription: ({partnerName}: {partnerName: string}) => `Si eliminas este inicio de sesión, se revocará el acceso de la integración con ${partnerName}.`,
        },
    },
    pronouns: {
        coCos: 'Co / Cos',
        eEyEmEir: 'E / Ey / Em / Eir',
        faeFaer: 'Fae / Faer',
        heHimHis: 'Él',
        heHimHisTheyThemTheirs: 'Él / Ellos',
        sheHerHers: 'Ella',
        sheHerHersTheyThemTheirs: 'Ella / Ellos',
        merMers: 'Mer / Mers',
        neNirNirs: 'Ne / Nir / Nirs',
        neeNerNers: 'Nee / Ner / Ners',
        perPers: 'Per / Pers',
        theyThemTheirs: 'Ellos',
        thonThons: 'Thon / Thons',
        veVerVis: 'Ve / Ver / Vis',
        viVir: 'Vi / Vir',
        xeXemXyr: 'Xe / Xem / Xyr',
        zeZieZirHir: 'Ze / Zie / Zir / Hir',
        zeHirHirs: 'Ze / Hir',
        callMeByMyName: 'Llámame por mi nombre',
    },
    displayNamePage: {
        headerTitle: 'Nombre',
        isShownOnProfile: 'Este nombre es visible en tu perfil.',
        isShownOnMemberProfile: 'El nombre para mostrar aparecerá en el perfil del miembro. Una vez guardado, solo el miembro podrá editarlo.',
    },
    timezonePage: {
        timezone: 'Zona horaria',
        isShownOnProfile: 'Tu zona horaria se muestra en tu perfil.',
        getLocationAutomatically: 'Detecta tu ubicación automáticamente',
    },
    updateRequiredView: {
        updateRequired: 'Actualización requerida',
        pleaseInstall: 'Por favor, actualiza a la última versión de New Expensify',
        pleaseInstallExpensifyClassic: 'Por favor, instala la última versión de Expensify',
        toGetLatestChanges: 'Para móvil, descarga e instala la última versión. Para la web, actualiza tu navegador.',
        newAppNotAvailable: 'Actualiza ahora y nos lo agradecerás más tarde.',
        updateAvailable: 'Actualización disponible',
        pleaseRefresh: 'Por favor, actualiza esta página para obtener la última versión de Expensify.',
        refreshPage: 'Actualizar página',
    },
    initialSettingsPage: {
        about: 'Acerca de',
        aboutPage: {
            description: 'New Expensify está creada por una comunidad de desarrolladores de código abierto de todo el mundo. Ayúdanos a construir el futuro de Expensify.',
            appDownloadLinks: 'Enlaces para descargar la App',
            viewKeyboardShortcuts: 'Ver atajos de teclado',
            viewTheCode: 'Ver código',
            viewOpenJobs: 'Ver trabajos disponibles',
            reportABug: 'Reportar un error',
            troubleshoot: 'Solución de problemas',
        },
        appDownloadLinks: {
            android: {
                label: 'Android',
            },
            ios: {
                label: 'iOS',
            },
        },
        troubleshoot: {
            clearCacheAndRestart: 'Borrar caché y reiniciar',
            description:
                '<muted-text>Utilice las herramientas que aparecen a continuación para solucionar los problemas de Expensify. Si tiene algún problema, por favor <concierge-link>envíe un informe de error</concierge-link>.</muted-text>',
            confirmResetDescription: 'Todos los borradores no enviados se perderán, pero el resto de tus datos estarán a salvo.',
            resetAndRefresh: 'Restablecer y actualizar',
            clientSideLogging: 'Registro a nivel cliente',
            noLogsToShare: 'No hay logs que compartir',
            useProfiling: 'Usar el trazado',
            profileTrace: 'Traza de ejecución',
            results: 'Resultados',
            testingPreferences: 'Preferencias para Tests',
            server: 'Servidor',
            servers: {
                production: {label: 'Producción', description: 'El entorno en vivo que ven los usuarios reales'},
                staging: {label: 'Staging', description: 'Réplica de producción. Se usa para la validación final'},
                qa: {label: 'QA', description: 'Entorno experimental usado para pruebas'},
            },
            serverPinnedDescription: 'Esta versión siempre se conecta a un solo servidor, por lo que no se puede cambiar aquí.',
            forceOffline: 'Forzar desconexión',
            simulatePoorConnection: 'Simular una conexión a internet deficiente',
            simulateFailingNetworkRequests: 'Simular fallos en solicitudes de red',
            authenticationStatus: 'Estado de autenticación',
            deviceCredentials: 'Credenciales del dispositivo',
            invalidate: 'Invalidar',
            destroy: 'Destruir',
            maskExportOnyxStateData: 'Enmascare los datos frágiles del miembro mientras exporta el estado Onyx',
            exportOnyxState: 'Exportar estado Onyx',
            importOnyxState: 'Importar estado Onyx',
            testCrash: 'Prueba de fallo',
            resetToOriginalState: 'Restablecer al estado original',
            usingImportedState: 'Estás utilizando el estado importado. Pulsa aquí para borrarlo.',
            debugMode: 'Modo depuración',
            invalidFile: 'Archivo inválido',
            invalidFileDescription: 'El archivo que ests intentando importar no es válido. Por favor, inténtalo de nuevo.',
            invalidateWithDelay: 'Invalidar con retraso',
            leftHandNavCache: 'Caché del menú de navegación izquierdo',
            clearleftHandNavCache: 'borrar',
            softKillTheApp: 'Desactivar la aplicación',
            testBusinessBankAccount: 'Probar cuenta bancaria empresarial en USD',
            testPersonalBankAccount: 'Probar cuenta bancaria personal en USD',
            kill: 'Matar',
            sentryDebug: 'Depuración de Sentry',
            sentrySendDescription: 'Enviar datos a Sentry',
            sentryDebugDescription: 'Registrar las solicitudes de Sentry en la consola',
            sentryHighlightedSpanOps: 'Nombres de spans resaltados',
            sentryHighlightedSpanOpsPlaceholder: 'ui.interaction.click, navigation, ui.load',
            showBranchNameInTitle: 'Mostrar nombre de rama en el título del navegador',
            hideEnvironmentBadge: 'Ocultar insignia de entorno',
            betaOverrides: 'Anulaciones de betas',
            betaOverridesDescription:
                'Las anulaciones solo se aplican a este dispositivo y solo afectan a las comprobaciones del frontend. Una beta conserva una anulación solo mientras difiere de las betas de tu cuenta, por lo que al volver a cambiarla se elimina la anulación. «Restablecer todas las anulaciones» recupera los valores de tu cuenta. Algunas betas también están controladas por el backend, así que pueden fallar a nivel de solicitud.',
            resetAllOverrides: 'Restablecer todas las anulaciones',
            overridden: 'Anulada',
            qaAuth: 'Autenticación QA (Cloudflare)',
            qaAuthRunProbe: 'Ejecutar prueba',
            qaAuthSession: 'Sesión de autenticación QA',
            qaAuthClearSession: 'Borrar sesión',
            qaAuthStatusSuccess: 'Prueba realizada con éxito',
            qaAuthStatusReauthRequired: 'Sesión caducada: ejecútalo de nuevo para iniciar sesión',
            qaAuthStatusSignInFailed: 'El inicio de sesión no se completó; ejecútalo de nuevo para reintentarlo',
            qaAuthStatusError: 'La prueba ha fallado',
        },
        security: 'Seguridad',
        restoreStashed: 'Restablecer login guardado',
        signOut: 'Desconectar',
        signOutConfirmationText: 'Si cierras sesión perderás los cambios hechos mientras estabas desconectado',
        saveReceiptsConfirmation: {
            title: '¿Guardar tus recibos?',
            prompt: ({count}: {count: number}) => ({
                one: 'Tienes 1 recibo subiéndose todavía. Si cierras sesión ahora, lo guardaremos en tus fotos para que puedas añadirlo a un nuevo gasto más tarde.',
                other: `Tienes ${count} recibos subiéndose todavía. Si cierras sesión ahora, los guardaremos en tus fotos para que puedas añadirlos a un nuevo gasto más tarde.`,
            }),
            confirm: 'Guardar y cerrar sesión',
        },
        saveReceiptsAndSignOutConfirmation: {
            title: '¿Guardar tus recibos?',
            prompt: ({count}: {count: number}) => ({
                one: 'Tienes 1 recibo subiéndose todavía. Si cierras sesión ahora, lo guardaremos en tus fotos para que puedas añadirlo a un nuevo gasto más tarde. Perderás los demás cambios hechos mientras estabas desconectado.',
                other: `Tienes ${count} recibos subiéndose todavía. Si cierras sesión ahora, los guardaremos en tus fotos para que puedas añadirlos a un nuevo gasto más tarde. Perderás los demás cambios hechos mientras estabas desconectado.`,
            }),
            confirm: 'Guardar y cerrar sesión',
        },
        versionLetter: 'v',
        readTheTermsAndPrivacy: `Leer los <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Términos de Servicio</a> y <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacidad</a>.`,
        help: 'Ayuda',
        talkToAHuman: 'Habla con una persona',
        helpPage: {
            title: 'Ayuda y soporte',
            description: 'Estamos aquí para ayudarte en todo momento.',
            talkToAHumanDescription: 'Obtén ayuda de una persona real',
            helpSite: 'Centro de ayuda',
            helpSiteDescription: 'Artículos, tutoriales y más',
            conciergeChat: 'Concierge',
            conciergeChatDescription: 'Tu asistente personal de IA',
            accountManager: 'Gestor de cuenta',
            yourAccountManager: 'Tu gestor de cuenta',
            accountManagerDescription: 'Haz preguntas y obtén ayuda al cliente',
            partnerManager: 'Gestor de socios',
            yourPartnerManager: 'Tu gestor de partners',
            partnerManagerDescription: 'Maximiza tu colaboración y genera referencias',
            guideDescription: 'Tu ejecutivo de cuenta',
            approvedPartnerTeamTitle: 'Conoce a tu equipo de partners de Approved!',
            approvedPartnerTeamDescription: 'Un equipo dedicado centrado en ayudar a que tu firma crezca, incorporar clientes más rápido y obtener soporte experto siempre que lo necesites.',
            accountExecutive: 'Ejecutivo de cuentas',
            accountExecutiveDescription: 'Configura a los clientes correctamente',
            moreResources: 'Más recursos',
        },
        whatIsNew: 'Qué hay de nuevo',
        accountSettings: 'Configuración de la cuenta',
        account: 'Cuenta',
        general: 'General',
    },
    closeAccountPage: {
        closeAccount: 'Cerrar cuenta',
        reasonForLeavingPrompt: '¡Lamentamos verte partir! ¿Serías tan amable de decirnos por qué, para que podamos mejorar?',
        enterMessageHere: 'Escribe aquí tu mensaje',
        closeAccountWarning: 'Una vez cerrada tu cuenta no se puede revertir.',
        closeAccountPermanentlyDeleteData: '¿Estás seguro de que quieres eliminar tu cuenta? Esta acción eliminará permanentemente toda la información de cualquier gasto pendiente.',
        enterDefaultContactToConfirm: 'Por favor, escribe tu método de contacto predeterminado para confirmar que deseas eliminar tu cuenta. Tu método de contacto predeterminado es:',
        enterDefaultContact: 'Tu método de contacto predeterminado',
        defaultContact: 'Método de contacto predeterminado:',
        enterYourDefaultContactMethod: 'Por favor, introduce tu método de contacto predeterminado para cerrar tu cuenta.',
    },
    mergeAccountsPage: {
        mergeAccount: 'Fusionar cuentas',
        accountDetails: {
            accountToMergeInto: (login) => `Introduce la cuenta en la que deseas fusionar <strong>${login}</strong>.`,
            notReversibleConsent: 'Entiendo que esto no es reversible',
        },
        accountValidate: {
            confirmMerge: '¿Estás seguro de que deseas fusionar cuentas?',
            mergeIsIrreversible: (login: string) =>
                `La fusión de tus cuentas es irreversible. Todos los gastos e informes de <strong>${login}</strong>, incluidos los borradores y los gastos no reportados, se trasladarán a la cuenta que vas a conservar.`,
            enterSecurityCode: (login: string) => `Para continuar, introduce el código de seguridad enviado a <strong>${login}</strong>.`,
            errors: {
                incorrectSecurityCode: 'Código de seguridad incorrecto o no válido. Inténtalo de nuevo o solicita un código nuevo.',
                fallback: 'Ha ocurrido un error. Por favor, inténtalo mas tarde.',
            },
        },
        mergeSuccess: {
            accountsMerged: '¡Cuentas fusionadas!',
            description: (from, to) =>
                `<muted-text><centered-text>Has fusionado exitosamente todos los datos de <strong>${from}</strong> en <strong>${to}</strong>. De ahora en adelante, puedes usar cualquiera de los inicios de sesión para esta cuenta.</centered-text></muted-text>`,
        },
        mergePendingSAML: {
            weAreWorkingOnIt: 'Estamos trabajando en ello',
            limitedSupport: 'Todavía no es posible fusionar cuentas en New Expensify. Por favor, realiza esta acción en Expensify Classic en su lugar',
            reachOutForHelp: '<muted-text><centered-text>¡No dudes en <concierge-link>comunicarte con Concierge</concierge-link> si tienes alguna pregunta!</centered-text></muted-text>',
            goToExpensifyClassic: 'Dirígete a Expensify Classic',
        },
        mergePendingDomainAdmin: {
            heading: 'Correo electrónico restringido por dominio',
            description: '<muted-text><centered-text>Se ha avisado a un administrador de dominio para que apruebe la solicitud de fusionar cuentas.</centered-text></muted-text>',
            gotIt: 'Entendido',
        },
        mergeFailureSAMLDomainControlDescription: (email) =>
            `<muted-text><centered-text>No puedes fusionar <strong>${email}</strong> porque está controlado por <strong>${email.split('@').at(1) ?? ''}</strong>. Póngase <concierge-link>en contacto con Concierge</concierge-link> si necesita ayuda.</centered-text></muted-text>`,
        mergeFailureSAMLAccountDescription: (email) =>
            `<muted-text><centered-text>No puedes fusionar <strong>${email}</strong> en otras cuentas porque tu administrador de dominio la ha establecido como tu inicio de sesión principal. Por favor, fusiona otras cuentas en esta en su lugar.</centered-text></muted-text>`,
        mergeFailure2FA: {
            description: (email) =>
                `<muted-text><centered-text>'No puedes fusionar cuentas porque <strong>${email}</strong> tiene habilitada la autenticación de dos factores (2FA). Por favor, deshabilita 2FA para <strong>${email}</strong> e inténtalo nuevamente.</centered-text></muted-text>`,
            learnMore: 'Aprende más sobre cómo fusionar cuentas.',
        },
        mergeFailureAccountLockedDescription: (email) =>
            `<muted-text><centered-text>No puedes fusionar <strong>${email}</strong> porque está bloqueado. Póngase <concierge-link>en contacto con Concierge</concierge-link> si necesita ayuda.</centered-text></muted-text>`,
        mergeFailureUncreatedAccountDescription: (email, contactMethodLink) =>
            `<muted-text><centered-text>No puedes fusionar cuentas porque <strong>${email}</strong> no tiene una cuenta de Expensify. Por favor, <a href="${contactMethodLink}">añádela como método de contacto</a> en su lugar.</centered-text></muted-text>`,
        mergeFailureSmartScannerAccountDescription: (email) =>
            `<muted-text><centered-text>No puedes fusionar <strong>${email}</strong> en otras cuentas. Por favor, fusiona otras cuentas en esta en su lugar.</centered-text></muted-text>`,
        mergeFailureInvoicedAccountDescription: (email) =>
            `<muted-text><centered-text>No puedes fusionar cuentas en <strong>${email}</strong> porque esta cuenta tiene una relación de facturación con factura emitida.</centered-text></muted-text>`,
        mergeFailureTooManyAttempts: {
            heading: 'Inténtalo de nuevo más tarde',
            description: 'Hubo demasiados intentos de fusionar cuentas. Por favor, inténtalo de nuevo más tarde.',
        },
        mergeFailureUnvalidatedAccount: {
            description: 'No puedes fusionarte con otras cuentas porque no está validada. Por favor, valida la cuenta e inténtalo de nuevo.',
        },
        mergeFailureSelfMerge: {
            description: 'No puedes combinar una cuenta consigo misma.',
        },
        mergeFailureGenericHeading: 'No se pueden fusionar cuentas',
    },
    lockAccountPage: {
        reportSuspiciousActivity: 'Informar de actividad sospechosa',
        lockAccount: 'Bloquear cuenta',
        lockMyAccount: 'Bloquear mi cuenta',
        unlockAccount: 'Desbloquear cuenta',
        pendingUnlockRequest: 'Solicitud de desbloqueo pendiente',
        unlockTitle: 'Hemos recibido tu solicitud',
        unlockDescription: 'Revisaremos la cuenta para verificar que sea seguro desbloquearla y nos comunicaremos a través de Concierge si tenemos alguna pregunta.',
        findYourSituation: '¡La mayoría de los problemas no requieren bloquear tu cuenta! Busca tu situación a continuación:',
        lostCardOrCharges:
            '<a href="https://help.expensify.com/articles/expensify-classic/expensify-card/Dispute-Transaction">Tarjeta perdida o cargos desconocidos</a>: Cancela tu tarjeta y contacta con Concierge para disputar transacciones desconocidas.',
        unauthorizedAccess:
            '<a href="https://help.expensify.com/articles/expensify-classic/settings/Report-Suspicious-Activity">Acceso no autorizado a la cuenta</a>: Bloquea tu cuenta abajo. Esto bloquea nuevas transacciones con la Tarjeta Expensify, pedidos de tarjetas y cambios en la cuenta. Si eres administrador de dominio, esto también pausa toda la actividad de tarjetas y las acciones de administrador en todo el dominio.',
        securityTeamFollowUp: 'Nuestro equipo de seguridad hará un seguimiento desde <a href="mailto:risk@expensify.com">risk@expensify.com</a> después del bloqueo.',
        areYouSure: '¿Estás seguro de que deseas bloquear tu cuenta de Expensify?',
        onceLocked: 'Una vez bloqueada, tu cuenta estará restringida hasta que se solicite el desbloqueo y se realice una revisión de seguridad.',
    },
    failedToLockAccountPage: {
        failedToLockAccount: 'No se pudo bloquear la cuenta',
        failedToLockAccountDescription: 'No pudimos bloquear tu cuenta. Por favor, chatea con Concierge para resolver este problema.',
        chatWithConcierge: 'Chatear con Concierge',
    },
    unlockAccountPage: {
        accountLocked: 'Cuenta bloqueada',
        yourAccountIsLocked: 'Tu cuenta está bloqueada',
        chatToConciergeToUnlock: 'Chatea con Concierge para resolver los problemas de seguridad y desbloquear tu cuenta.',
        chatWithConcierge: 'Chatear con Concierge',
    },
    deviceManagementPage: {
        title: 'Gestión de dispositivos',
        description:
            'Gestiona todos los dispositivos en los que has iniciado sesión con tu cuenta de Expensify. <a href="https://help.expensify.com/articles/new-expensify/settings/Manage-Logged-in-Devices">Más información</a>.',
        revoke: 'Revocar',
        unknownDevice: 'Dispositivo Desconocido',
        signOutAllDevices: 'Cerrar sesión en todos los dispositivos',
        signOutAllDevicesConfirmation: 'Se cerrará tu sesión en todos los dispositivos, incluido este. Tendrás que volver a iniciar sesión para usar Expensify.',
        signOutAllDevicesError: 'No pudimos cerrar tu sesión en todos los dispositivos. Inténtalo de nuevo.',
        signOutAllDevicesSuccess: 'Se ha cerrado tu sesión en todos los dispositivos.',
    },
    twoFactorAuth: {
        headerTitle: 'Autenticación de dos factores',
        twoFactorAuthEnabled: 'Autenticación de dos factores habilitada',
        whatIsTwoFactorAuth:
            'La autenticación de dos factores (2FA) ayuda a mantener tu cuenta segura. Al iniciar sesión, deberás ingresar un código generado por tu aplicación de autenticación preferida.',
        disableTwoFactorAuth: 'Deshabilitar la autenticación de dos factores',
        explainProcessToRemove: 'Para deshabilitar la autenticación de dos factores (2FA), por favor introduce un código válido de tu aplicación de autenticación.',
        explainProcessToRemoveWithRecovery: 'Para deshabilitar la autenticación en dos pasos (2FA), por favor introduce un código de recuperación válido.',
        disabled: 'La autenticación de dos factores está ahora deshabilitada',
        noAuthenticatorApp: 'Ya no necesitarás una aplicación de autenticación para iniciar sesión en Expensify.',
        stepCodes: 'Códigos de recuperación',
        keepCodesSafe: '¡Guarda estos códigos en un lugar seguro!',
        codesLoseAccess: Str.dedent(`
            Si pierdes el acceso a tu aplicación de autenticación y no tienes estos códigos, quedarás bloqueado fuera de tu cuenta.<br><br>
            <strong>Nota</strong>: Al habilitar la autenticación de dos factores, se cerrará tu sesión en todas las demás sesiones.
        `),
        stepVerify: 'Verificar',
        scanCode: 'Escanea el código QR usando tu',
        authenticatorApp: 'aplicación de autenticación',
        addKey: 'O añade esta clave secreta a tu aplicación de autenticación:',
        secretKey: 'clave secreta',
        enterCode: 'Luego introduce el código de seis dígitos generado por tu aplicación de autenticación.',
        stepSuccess: 'Finalizado',
        enabled: 'La autenticación de dos factores habilitada',
        congrats: '¡Felicidades! Ahora tienes esa seguridad adicional.',
        copy: 'Copiar',
        disable: 'Deshabilitar',
        enableTwoFactorAuth: 'Activar la autenticación de dos factores',
        pleaseEnableTwoFactorAuth: 'Activa la autenticación de dos factores.',
        twoFactorAuthIsRequiredDescription: 'Por razones de seguridad, Xero requiere la autenticación de dos factores para conectar la integración.',
        twoFactorAuthIsRequiredForAdminsHeader: 'Autenticación de dos factores requerida',
        twoFactorAuthIsRequiredForAdminsTitle: 'Por favor, habilita la autenticación de dos factores',
        twoFactorAuthIsRequiredXero: 'Tu conexión de contabilidad con Xero requiere el uso de autenticación de dos factores. Por favor, habilítala para seguir usando Expensify.',
        twoFactorAuthIsRequiredCompany: 'Tu empresa requiere autenticación de dos factores (2FA).',
        twoFactorAuthCannotDisable: 'No se puede desactivar la autenticación de dos factores (2FA)',
        twoFactorAuthRequired: 'La autenticación de dos factores (2FA) es obligatoria para tu conexión a Xero y no se puede desactivar.',
        replaceDevice: 'Reemplazar dispositivo',
        replaceDeviceTitle: 'Reemplazar dispositivo de autenticación de dos factores',
        verifyOldDeviceTitle: 'Verificar dispositivo anterior',
        verifyOldDeviceDescription: 'Introduce el código de seis dígitos de tu aplicación de autenticación actual para confirmar que tienes acceso a ella.',
        verifyOldDeviceDescriptionWithRecovery: 'Introduce un código de recuperación válido para confirmar que tienes acceso a tu cuenta.',
        verifyNewDeviceTitle: 'Configurar nuevo dispositivo',
        verifyNewDeviceDescription: 'Escanea el código QR con tu nuevo dispositivo y luego introduce el código para completar la configuración.',
        downloadCodes: 'Descargar códigos',
        copyCodes: 'Copiar códigos',
        enable2FA: 'Habilitar',
    },
    recoveryCodeForm: {
        error: {
            pleaseFillRecoveryCode: 'Por favor, introduce tu código de recuperación',
            incorrectRecoveryCode: 'Código de recuperación incorrecto. Por favor, inténtalo de nuevo.',
        },
        useRecoveryCode: 'Usar código de recuperación',
        recoveryCode: 'Código de recuperación',
        use2fa: 'Usar autenticación de dos factores',
    },
    twoFactorAuthForm: {
        error: {
            pleaseFillTwoFactorAuth: 'Por favor, introduce tu código de autenticación de dos factores',
            incorrect2fa: 'Código de autenticación de dos factores incorrecto. Por favor, inténtalo de nuevo.',
        },
    },
    passwordConfirmationScreen: {
        passwordUpdated: '¡Contraseña actualizada!',
        allSet: 'Todo está listo. Guarda tu contraseña en un lugar seguro.',
    },
    privateNotes: {
        title: 'Notas privadas',
        personalNoteMessage: 'Guarda notas sobre este chat aquí. Usted es la única persona que puede añadir, editar o ver estas notas.',
        sharedNoteMessage: 'Guarda notas sobre este chat aquí. Los empleados de Expensify y otros miembros del dominio team.expensify.com pueden ver estas notas.',
        composerLabel: 'Notas',
        myNote: 'Mi nota',
        error: {
            genericFailureMessage: 'Las notas privadas no han podido ser guardadas',
        },
    },
    billingCurrency: {
        error: {
            securityCode: 'Por favor, introduce un código de seguridad válido',
        },
        securityCode: 'Código de seguridad',
        changePaymentCurrency: 'Cambiar moneda de facturación',
        changeBillingCurrency: 'Cambiar la moneda de pago',
        paymentCurrency: 'Moneda de pago',
        paymentCurrencyDescription: 'Selecciona una moneda estándar a la que se deben convertir todos los gastos personales',
        note: `Nota: Cambiar tu moneda de pago puede afectar cuánto pagarás por Expensify. Consulta nuestra <a href="${CONST.PRICING}">página de precios</a> para conocer todos los detalles.`,
    },
    addDebitCardPage: {
        addADebitCard: 'Añadir una tarjeta de débito',
        nameOnCard: 'Nombre en la tarjeta',
        debitCardNumber: 'Número de la tarjeta de débito',
        expiration: 'Fecha de vencimiento',
        expirationDate: 'MMAA',
        cvv: 'CVV',
        billingAddress: 'Dirección de envio',
        growlMessageOnSave: 'Tu tarteja de débito se añadió correctamente',
        expensifyPassword: 'Contraseña de Expensify',
        error: {
            invalidName: 'El nombre en la tarjeta no puede contener < ni >',
            addressZipCode: 'Por favor, introduce un código postal válido',
            debitCardNumber: 'Por favor, introduce un número de tarjeta de débito válido',
            expirationDate: 'Por favor, selecciona una fecha de vencimiento válida',
            securityCode: 'Por favor, introduce un código de seguridad válido',
            addressStreet: 'Por favor, introduce una dirección de facturación válida que no sea un apartado postal',
            addressState: 'Por favor, selecciona un estado',
            addressCity: 'Por favor, introduce una ciudad',
            genericFailureMessage: 'Se ha producido un error al añadir tu tarjeta. Por favor, vuelva a intentarlo.',
            password: 'Por favor, introduce tu contraseña de Expensify',
        },
    },
    addPaymentCardPage: {
        addAPaymentCard: 'Añade tarjeta de pago',
        nameOnCard: 'Nombre en la tarjeta',
        paymentCardNumber: 'Número de la tarjeta',
        expiration: 'Fecha de vencimiento',
        expirationDate: 'MM/AA',
        cvv: 'CVV',
        billingAddress: 'Dirección de envio',
        growlMessageOnSave: 'Tu tarjeta de pago se añadió correctamente',
        expensifyPassword: 'Contraseña de Expensify',
        error: {
            invalidName: 'El nombre en la tarjeta no puede contener < ni >',
            addressZipCode: 'Por favor, introduce un código postal válido',
            paymentCardNumber: 'Por favor, introduce un número de tarjeta de pago válido',
            expirationDate: 'Por favor, selecciona una fecha de vencimiento válida',
            securityCode: 'Por favor, introduce un código de seguridad válido',
            addressStreet: 'Por favor, introduce una dirección de facturación válida que no sea un apartado postal',
            addressState: 'Por favor, selecciona un estado',
            addressCity: 'Por favor, introduce una ciudad',
            genericFailureMessage: 'Se ha producido un error al añadir tu tarjeta. Por favor, vuelva a intentarlo.',
            password: 'Por favor, introduce tu contraseña de Expensify',
        },
    },
    personalCard: {
        addPersonalCard: 'Añadir tarjeta personal',
        addCompanyCard: 'Añadir tarjeta de empresa',
        lookingForCompanyCards: '¿Necesitas añadir tarjetas de empresa?',
        lookingForCompanyCardsDescription: 'Añade tus propias tarjetas de más de 10.000 bancos de todo el mundo.',
        personalCardAdded: '¡Tarjeta personal añadida!',
        personalCardAddedDescription: '¡Felicidades! Empezaremos a importar transacciones desde tu tarjeta',
        isPersonalCard: '¿Es una tarjeta personal?',
        thisIsPersonalCard: 'Esta es una tarjeta personal',
        thisIsCompanyCard: 'Esta es una tarjeta de empresa',
        askAdmin: 'Pregunta a tu administrador',
        warningDescription: ({isAdmin}: {isAdmin?: boolean}) =>
            `Si es así, ¡genial! Pero si es una tarjeta de <strong>empresa</strong>, ${isAdmin ? 'asígnala desde tu espacio de trabajo.' : 'pide a tu administrador que te la asigne desde el espacio de trabajo.'}`,
        bankConnectionError: 'Problema de conexión bancaria',
        bankConnectionDescription: 'Intenta añadir tus tarjetas de nuevo. De lo contrario, puedes',
        connectWithPlaid: 'conectar a través de Plaid.',
        brokenConnection: 'Hay un problema con la conexión de tu tarjeta.',
        fixCard: 'Arreglar conexión de la tarjeta',
        conciergeBrokenConnection: (cardName, connectionLink) =>
            connectionLink
                ? `La conexión de tu tarjeta ${cardName} se ha interrumpido. <a href="${connectionLink}">Inicia sesión en tu banco</a> para arreglarla.`
                : `La conexión de tu tarjeta ${cardName} se ha interrumpido. Inicia sesión en tu banco para arreglarla.`,
        conciergeBrokenConnection30Days: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `La conexión de tu ${cardName} se ha interrumpido desde hace 30 días. <a href="${connectionLink}">Inicia sesión en tu banco</a> para solucionarlo o <a href="${connectionLink}">elimina la tarjeta</a> si ya no la usas. No perderás ningún gasto enviado si la eliminas.`
                : `La conexión de tu ${cardName} se ha interrumpido durante 30 días. Inicia sesión en tu banco para solucionarlo o elimina la tarjeta si ya no la utilizas. No perderás ningún gasto enviado si la eliminas.`,
        addAdditionalCards: 'Añadir más tarjetas',
        upgradeDescription: '¿Necesitas añadir más tarjetas? Crea un espacio de trabajo para añadir tarjetas personales o asignar tarjetas de empresa a todo el equipo.',
        onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
            `<muted-text>Disponible en el plan Collect, que cuesta <strong>${formattedPrice}</strong> por miembro al mes.</muted-text>`,
        note: (subscriptionLink) =>
            `<muted-text>Crea un espacio de trabajo para acceder a esta función, o <a href="${subscriptionLink}">más información</a> sobre nuestros planes y precios.</muted-text>`,
        workspaceCreated: 'Espacio de trabajo creado',
        newWorkspace: '¡Has creado un espacio de trabajo!',
        successMessage: ({subscriptionLink}: {subscriptionLink: string}) =>
            `<centered-text>Ya puedes añadir más tarjetas. <a href="${subscriptionLink}">Ver tu suscripción</a> para más detalles.</centered-text>`,
    },
    walletPage: {
        balance: 'Saldo',
        paymentMethodsTitle: 'Métodos de pago',
        setDefaultConfirmation: 'Marcar como método de pago predeterminado',
        setDefaultSuccess: 'Método de pago configurado',
        deleteAccount: 'Eliminar cuenta',
        deleteConfirmation: '¿Estás seguro de que quieres eliminar esta cuenta?',
        editNickname: 'Editar alias',
        nickname: 'Alias',
        editNicknameInstruction: 'Ponle a la cuenta bancaria un nombre que la distinga de las demás.',
        deleteCard: 'Eliminar tarjeta',
        deleteCardConfirmation:
            'Todas las transacciones no enviadas, incluidas las de informes abiertos, serán eliminadas. ¿Estás seguro de que quieres eliminar esta tarjeta? Esta acción no se puede deshacer.',
        error: {
            notOwnerOfBankAccount: 'Se ha producido un error al establecer esta cuenta bancaria como método de pago predeterminado',
            invalidBankAccount: 'Esta cuenta bancaria está temporalmente suspendida',
            notOwnerOfFund: 'Se ha producido un error al establecer esta tarjeta de crédito como método de pago predeterminado',
            setDefaultFailure: 'No se ha podido configurar el método de pago',
        },
        addBankAccountFailure: 'Ocurrió un error inesperado al intentar añadir la cuenta bancaria. Inténtalo de nuevo.',
        getPaidFaster: 'Cobra más rápido',
        addPaymentMethod: 'Añade un método de pago para enviar y recibir pagos directamente en la aplicación.',
        getPaidBackFaster: 'Recibe tus pagos más rápido',
        secureAccessToYourMoney: 'Acceso seguro a tu dinero',
        receiveMoney: 'Recibe dinero en tu moneda local',
        expensifyWallet: 'Billetera Expensify (Beta)',
        sendAndReceiveMoney: 'Envía y recibe dinero desde tu Billetera Expensify. Solo cuentas bancarias de EE. UU.',
        enableWallet: 'Habilitar billetera',
        addBankAccountToSendAndReceive: 'Añade una cuenta bancaria para hacer o recibir pagos.',
        addDebitOrCreditCard: 'Añadir tarjeta de débito o crédito',
        cardInactive: 'Inactiva',
        assignedCards: 'Tarjetas',
        assignedCardsDescription: 'Las transacciones de las tarjetas asignadas se sincronizan automáticamente.',
        addVirtualCardPersonalDetails: {
            subtitle: 'Por favor, introduce tus datos personales para empezar a usar tu tarjeta',
            cta: 'Añadir detalles',
        },
        expensifyCard: 'Tarjeta Expensify',
        walletActivationPending: 'Estamos revisando tu información. Por favor, vuelve en unos minutos.',
        walletActivationFailed: 'Lamentablemente, no podemos activar tu billetera en este momento. Chatea con Concierge para obtener más ayuda.',
        addYourBankAccount: 'Añadir tu cuenta bancaria',
        addBankAccountBody: 'Conectemos tu cuenta bancaria a Expensify para que sea más fácil que nunca enviar y recibir pagos directamente en la aplicación.',
        chooseYourBankAccount: 'Elige tu cuenta bancaria',
        chooseAccountBody: 'Asegúrese de elegir el adecuado.',
        confirmYourBankAccount: 'Confirma tu cuenta bancaria',
        personalBankAccounts: 'Cuentas bancarias personales',
        businessBankAccounts: 'Cuentas bancarias empresariales',
        shareBankAccount: 'Compartir cuenta bancaria',
        bankAccountShared: 'Cuenta bancaria compartida',
        shareBankAccountTitle: 'Seleccionar los administradores con quienes compartir esta cuenta bancaria:',
        shareBankAccountSuccess: '¡Cuenta bancaria compartida!',
        shareBankAccountSuccessDescription: 'Los administradores seleccionados recibirán un mensaje de confirmación de Concierge.',
        shareBankAccountFailure: 'Se produjo un error inesperado al intentar compartir la cuenta bancaria. Inténtelo de nuevo.',
        shareBankAccountEmptyTitle: 'No hay administradores disponibles',
        shareBankAccountEmptyDescription: 'No hay administradores del espacio de trabajo con los que puedas compartir esta cuenta bancaria',
        shareBankAccountNoAdminsSelected: 'Seleccione un administrador antes de continuar',
        unshareBankAccount: 'Dejar de compartir la cuenta bancaria',
        unshareBankAccountDescription:
            'Todas las personas a continuación tienen acceso a esta cuenta bancaria. Puede retirar el acceso en cualquier momento. Seguiremos completando los pagos en proceso.',
        unshareBankAccountWarning: ({admin}: {admin?: string | null}) => `${admin} perderá el acceso a esta cuenta bancaria comercial. Seguiremos completando los pagos en proceso.`,
        reachOutForHelp: 'Se está usando con la tarjeta Expensify. <concierge-link>Contacte con Concierge</concierge-link> si necesita dejar de compartirla.',
        unshareErrorModalTitle: 'No se puede dejar de compartir la cuenta bancaria',
        travelCVV: {
            title: 'CVV de viaje',
            subtitle: 'Úsalo al reservar viajes',
            description: 'Usa esta tarjeta para tus reservas de Expensify Travel. Aparecerá como “Travel Card” al pagar.',
        },
        chaseAccountNumberDifferent: '¿Por qué es diferente el número de mi cuenta?',
        cardLastSynced: (relativeDate: string) => `Sincronizado ${relativeDate}`,
        cardNeverSynced: 'Nunca sincronizado',
        cardStatus: {
            active: 'Activo',
            inactive: 'Inactivo',
            fixConnection: 'Por favor, corrige esta conexión',
            fixConnectionIn: (companyCardsRoute) => `Por favor, corrige esta conexión en <a href="${companyCardsRoute}">tarjetas de la empresa</a>`,
            askAdminToFixConnection: 'Pídele a un administrador que solucione esta conexión',
            reconnectBank: 'Tu conexión bancaria necesita volver a autenticarse',
            pending: 'Pendiente',
        },
        bankAccountStatus: {
            active: 'Activo',
            incomplete: 'Incompleto',
            pending: 'Pendiente',
            verifying: 'Verificando',
            reviewingDocumentation: 'Estamos revisando tu documentación',
            finishAddingBankAccount: 'Terminar de añadir cuenta bancaria',
            finish: 'Finalizar',
            confirmTestTransactions: 'Confirma las transacciones de prueba',
            accountRequiresAttention: 'Esta cuenta requiere atención',
            unlock: 'Desbloquear',
            plaidBrokenReconnect: 'Repara tu conexión con Plaid para tener un límite de la Tarjeta Expensify más preciso',
            plaidConnectForLimit: 'Conéctate a Plaid para tener un límite más preciso en la Tarjeta Expensify',
            connect: 'Conectar',
        },
        linkPlaid: {
            title: 'Conectar con Plaid',
            successHeading: 'Conexión correcta',
            successDescription: '¡Gracias por conectarte a Plaid!',
            failureHeading: 'Conexión fallida',
            failureDescription: '<muted-text>Por favor, inténtalo de nuevo o <concierge-link>contacta con Concierge</concierge-link>.</muted-text>',
            wrongAccountHeading: 'Cuenta bancaria incorrecta',
            wrongAccountDescription: 'Selecciona la cuenta bancaria correspondiente en Plaid.',
        },
        wiseOnboarding: {
            confirmationTitle: 'Comprobemos que todo esté correcto',
            representative: {
                title: 'Necesitamos algunos datos tuyos',
                description: 'Debemos recopilar esta información para procesar pagos.',
                legalFirstName: 'Nombre legal',
                legalLastName: 'Apellidos legales',
                ssn: 'Número de seguro social o ITIN',
                hasNoSSN: 'No tengo número de la seguridad social ni ITIN',
                hasSSN: 'Tengo un número de la seguridad social o ITIN',
                idDocument: 'Verificación de identidad',
                idDocumentDescription: 'Sube un documento de identidad emitido por el gobierno. Puedes añadir hasta 5 archivos.',
            },
            business: {
                title: 'Introduce los datos de tu empresa',
                legalName: 'Razón social',
                companyRole: 'Tu cargo en la empresa',
                companyRoleOwner: 'Propietario',
                companyRoleDirector: 'Director',
                companyRoleOther: 'Otro',
                industryCategories: 'Categoría del sector',
                industryCategoryOptions: {
                    GROWING_OF_CROPS_AGRICULTURE: 'Cultivos agrícolas',
                    GROWING_OF_TOBACCO_SPICES_MEDICINAL_PLANTS: 'Cultivo de tabaco, especias y plantas medicinales',
                    LIVESTOCK_FARMING_ANIMAL_PRODUCTION: 'Ganadería y producción animal',
                    FORESTRY_LOGGING: 'Silvicultura y explotación forestal',
                    COMMERCIAL_FISHING_AQUACULTURE_SERVICES: 'Pesca comercial y acuicultura',
                    EXTRACTION_OF_FOSSIL_FUELS: 'Extracción de combustibles fósiles',
                    EXTRACTION_OF_METALS_GOLD_SILVER: 'Minería de metales, incluidos oro y plata',
                    QUARRYING_OF_CONSTRUCTION_INDUSTRIAL_MINERALS: 'Extracción de minerales industriales y para la construcción',
                    EXTRACTION_OF_PRECIOUS_STONES_SPECIALISED_MINERALS: 'Extracción de piedras preciosas y minerales especiales',
                    MANUFACTURE_OF_FOOD_PRODUCTS_PREPARED_MEALS: 'Fabricación de productos alimenticios y comidas preparadas',
                    MANUFACTURE_OF_ALCOHOLIC_BEVERAGES_MALT: 'Fabricación de bebidas alcohólicas y malta',
                    MANUFACTURE_OF_SOFT_DRINKS_BOTTLED_WATERS: 'Fabricación de refrescos y agua embotellada',
                    MANUFACTURE_OF_TOBACCO_PRODUCTS: 'Fabricación de productos de tabaco',
                    MANUFACTURE_OF_TEXTILES_APPAREL_FOOTWEAR: 'Fabricación de textiles, prendas de vestir y calzado',
                    MANUFACTURE_OF_FUR_LEATHER_GOODS: 'Fabricación de artículos de piel y cuero',
                    MANUFACTURE_OF_WOOD_WOOD_BASED_PRODUCTS: 'Fabricación de madera y productos de madera',
                    MANUFACTURE_OF_PAPER_PAPER_PRODUCTS: 'Fabricación de papel y productos de papel',
                    PRINTING_MEDIA_REPRODUCTION_SERVICES: 'Impresión y reproducción de soportes grabados',
                    MANUFACTURE_OF_CHEMICALS_PETROLEUM_REFINED_PRODUCTS: 'Fabricación de productos químicos y derivados del petróleo',
                    MANUFACTURE_OF_COATINGS_INKS_PIGMENTS: 'Fabricación de pinturas, tintas y pigmentos',
                    MANUFACTURE_OF_PLASTIC_RUBBER_PRODUCTS: 'Fabricación de productos de plástico y caucho',
                    HOUSEHOLD_BEAUTY_AGRICULTURAL_CHEMICALS: 'Productos químicos para el hogar, cosmética y agricultura',
                    MANUFACTURE_OF_PHARMACEUTICALS_MEDICINES: 'Fabricación de productos farmacéuticos y medicamentos',
                    MANUFACTURE_PROCESSING_OF_GLASS_PRODUCTS: 'Fabricación y procesamiento de productos de vidrio',
                    MANUFACTURE_OF_CERAMICS_CLAY_PRODUCTS: 'Fabricación de productos de cerámica y arcilla',
                    MANUFACTURE_OF_CEMENT_CONCRETE_STONE_PRODUCTS: 'Fabricación de productos de cemento, hormigón y piedra',
                    MANUFACTURE_OF_BASIC_IRON_STEEL_NON_FERROUS_METALS: 'Producción de hierro, acero y metales no férreos',
                    PRODUCTION_OF_PRECIOUS_METALS: 'Producción de metales preciosos',
                    PROCESSING_OF_NUCLEAR_FUEL: 'Procesamiento de combustible nuclear',
                    CASTING_OF_METALS_FOUNDRY_SERVICES: 'Fundición de metales',
                    MANUFACTURE_OF_STRUCTURAL_METAL_PRODUCTS: 'Fabricación de estructuras metálicas',
                    MANUFACTURE_OF_METAL_TANKS_BOILERS_STEAM_GENERATORS: 'Fabricación de depósitos metálicos, calderas y generadores de vapor',
                    MANUFACTURE_OF_WEAPONS_AMMUNITION_MILITARY_VEHICLES: 'Fabricación de armas, municiones y vehículos militares',
                    METAL_TREATMENT_PRECISION_MACHINING: 'Tratamiento de metales y mecanizado de precisión',
                    MANUFACTURE_OF_TOOLS_HARDWARE_METAL_PACKAGING: 'Fabricación de herramientas, ferretería y envases metálicos',
                    MANUFACTURE_OF_COMPUTERS_ELECTRONICS_MEDICAL_OPTICAL_INSTRUMENTS: 'Fabricación de ordenadores, electrónica e instrumentos ópticos',
                    MANUFACTURE_OF_JEWELLERY_WATCHES: 'Fabricación de joyería y relojería',
                    MANUFACTURE_OF_ELECTRICAL_EQUIPMENT_DOMESTIC_APPLIANCES: 'Fabricación de equipos eléctricos y electrodomésticos',
                    GENERAL_PURPOSE_MACHINERY_MECHANICAL_POWER: 'Maquinaria de uso general y equipos de potencia mecánica',
                    SPECIAL_PURPOSE_INDUSTRIAL_PROCESS_MACHINERY: 'Maquinaria industrial para usos específicos',
                    MANUFACTURE_OF_MOTOR_VEHICLES_TRAILERS_LIGHT_TRANSPORT: 'Fabricación de vehículos de motor, remolques y vehículos ligeros',
                    MANUFACTURE_OF_MARINE_RAIL_AEROSPACE_EQUIPMENT: 'Fabricación de equipos navales, ferroviarios y aeroespaciales',
                    MANUFACTURE_OF_FURNITURE_MATTRESSES_CLEANING_TOOLS: 'Fabricación de muebles, colchones y utensilios de limpieza',
                    MANUFACTURE_OF_MUSICAL_SPORTS_LEISURE_MISCELLANEOUS_GOODS: 'Fabricación de instrumentos musicales, artículos deportivos y de ocio',
                    MANUFACTURE_OF_MEDICAL_DENTAL_INSTRUMENTS_AND_SUPPLIES: 'Fabricación de instrumentos y suministros médicos y dentales',
                    REPAIR_INSTALLATION_OF_INDUSTRIAL_EQUIPMENT: 'Reparación e instalación de equipos industriales',
                    ELECTRIC_POWER_GENERATION_TRANSMISSION_SUPPLY: 'Generación y suministro de energía eléctrica',
                    MANUFACTURE_DISTRIBUTION_TRADE_OF_GAS: 'Producción, distribución y comercio de gas',
                    STEAM_AIR_CONDITIONING_SUPPLY: 'Suministro de vapor y aire acondicionado',
                    WATER_SUPPLY_SEWERAGE_WASTE_MANAGEMENT: 'Suministro de agua, saneamiento y gestión de residuos',
                    DEVELOPMENT_CONSTRUCTION_OF_BUILDINGS: 'Promoción y construcción de edificios',
                    CIVIL_ENGINEERING_INFRASTRUCTURE_CONSTRUCTION: 'Ingeniería civil y construcción de infraestructuras',
                    ELECTRICAL_PLUMBING_SPECIALISED_BUILDING_INSTALLATION: 'Instalaciones eléctricas, de fontanería y otras instalaciones en edificios',
                    BUILDING_COMPLETION_FINISHING_TRADES: 'Acabado de edificios',
                    ROOFING_SCAFFOLDING_ROOFING_OTHER_SPECIALISED_CONSTRUCTION_ACTIVITIES: 'Cubiertas, andamiaje y otras actividades de construcción especializada',
                    AUTOMOTIVE_SALES_PARTS_SERVICES: 'Venta, recambios y reparación de vehículos',
                    WHOLESALE_OF_PHARMACEUTICALS_MEDICAL_SUPPLIES: 'Comercio mayorista de productos farmacéuticos y suministros médicos',
                    WHOLESALE_OF_WATCHES_AND_JEWELLERY: 'Comercio mayorista de relojes y joyas',
                    WHOLESALE_OF_INDUSTRIAL_FUELS_CHEMICALS: 'Comercio mayorista de combustibles y productos químicos industriales',
                    WHOLESALE_OF_METALS_METAL_ORES: 'Comercio mayorista de metales y minerales metálicos',
                    COMMISSION_AGENTS_GENERAL_TRADE_INTERMEDIARIES: 'Agentes comerciales e intermediarios del comercio',
                    WHOLESALE_OF_FRESH_PERISHABLE_FOODS: 'Comercio mayorista de alimentos frescos y perecederos',
                    WHOLESALE_OF_CROPS_SEEDS_FLOWERS: 'Comercio mayorista de cultivos, semillas y flores',
                    WHOLESALE_OF_LIVESTOCK_ANIMAL_BY_PRODUCTS: 'Comercio mayorista de ganado y subproductos animales',
                    WHOLESALE_OF_TEXTILES_CLOTHING: 'Comercio mayorista de textiles y ropa',
                    WHOLESALE_OF_JUICES_TEA_COFFEE_SPICES: 'Comercio mayorista de zumos, té, café y especias',
                    WHOLESALE_OF_ALCOHOL: 'Comercio mayorista de bebidas alcohólicas',
                    GENERAL_FOOD_BEVERAGE_TOBACCO_WHOLESALE: 'Comercio mayorista de alimentos, bebidas y tabaco',
                    WHOLESALE_OF_ELECTRONICS_HOUSEHOLD_GOODS: 'Comercio mayorista de electrónica y artículos para el hogar',
                    WHOLESALE_OF_HEAVY_INDUSTRIAL_AGRICULTURAL_MACHINERY: 'Comercio mayorista de maquinaria industrial y agrícola',
                    WHOLESALE_OF_BUILDING_PLUMBING_TRADE_SUPPLIES: 'Comercio mayorista de materiales de construcción y fontanería',
                    GENERALIST_MISCELLANEOUS_INDUSTRIAL_WHOLESALE: 'Comercio mayorista general y otros',
                    GROCERY_SUPERMARKETS_SPECIALIST_FOOD_RETAIL: 'Tiendas de alimentación, supermercados y comercio especializado de alimentos',
                    ALCOHOL_TOBACCO_RETAIL: 'Comercio minorista de bebidas alcohólicas y tabaco',
                    RETAIL_SALE_OF_WATCHES_AND_JEWELLERY: 'Comercio minorista de relojes y joyas',
                    RETAIL_OF_ART_ANTIQUES_SPECIALISED_GOODS: 'Comercio minorista de arte, antigüedades y artículos especializados',
                    PHARMACIES_HEALTH_BEAUTY_RETAIL: 'Farmacias y comercio minorista de salud y belleza',
                    AUTOMOTIVE_FUEL_RETAIL: 'Gasolineras y venta de combustible',
                    RETAIL_OF_ELECTRONICS_DIGITAL_EQUIPMENT: 'Comercio minorista de electrónica',
                    RETAIL_OF_HOME_GARDEN_DIY: 'Comercio minorista de hogar, jardín y ferretería',
                    BOOKS_SPORTS_RECREATIONAL_GOODS_RETAIL: 'Comercio minorista de libros, artículos deportivos y recreativos',
                    RETAIL_OF_CLOTHING_FOOTWEAR: 'Comercio minorista de ropa y calzado',
                    E_COMMERCE_DIRECT_TO_CONSUMER_RETAIL: 'Comercio electrónico y venta directa al consumidor',
                    PUBLIC_MASS_TRANSIT_SCHEDULED: 'Transporte público',
                    PRIVATE_AVIATION_CHARTER_SERVICES: 'Aviación privada y vuelos chárter',
                    TAXIS_PRIVATE_HIRE_VEHICLES: 'Taxis y vehículos con conductor',
                    FREIGHT_TRANSPORT_LOGISTICS_LAND_WATER_AIR_PIPELINE: 'Transporte de mercancías y logística',
                    SPACE_TRANSPORT_SATELLITE_LAUNCH_SERVICES: 'Transporte espacial y lanzamiento de satélites',
                    WAREHOUSING_CARGO_HANDLING_TRANSPORT_SUPPORT: 'Almacenamiento, manipulación de mercancías y actividades anexas al transporte',
                    POSTAL_COURIER_SERVICES: 'Servicios postales y de mensajería',
                    HOTELS_SHORT_STAY_ACCOMMODATION: 'Hoteles y alojamientos de corta estancia',
                    RESTAURANTS_CATERING_BEVERAGE_SERVICES: 'Restaurantes, catering y bares',
                    MEDIA_CONTENT_PUBLISHING: 'Medios y publicación de contenidos',
                    SOFTWARE_DEVELOPMENT_PUBLISHING: 'Desarrollo y publicación de software',
                    FILM_RADIO_TV_MUSIC_PRODUCTION: 'Producción de cine, radio, televisión y música',
                    TELECOMMUNICATIONS_NETWORKS_SERVICES: 'Telecomunicaciones',
                    IT_CONSULTANCY_TECHNICAL_SUPPORT_SERVICES: 'Consultoría de TI y soporte técnico',
                    DATA_HOSTING_WEB_PORTALS: 'Alojamiento de datos y portales web',
                    NEWS_AGENCIES_SPECIALISED_INFORMATION_SERVICES: 'Agencias de noticias y servicios de información',
                    BANKING_CREDIT_FINANCIAL_INTERMEDIATION: 'Banca, crédito e intermediación financiera',
                    HOLDING_COMPANIES: 'Sociedades holding',
                    INVESTMENT_FUNDS_BROKERAGE_ASSET_MANAGEMENT: 'Fondos de inversión, corretaje y gestión de activos',
                    INSURANCE_REINSURANCE: 'Seguros y reaseguros',
                    PENSION_FUNDING_RETIREMENT_SERVICES: 'Planes de pensiones y jubilación',
                    REAL_ESTATE_OWNERSHIP_LETTING: 'Propiedad y alquiler de inmuebles',
                    REAL_ESTATE_AGENCIES: 'Agencias inmobiliarias',
                    PROPERTY_FACILITIES_MANAGEMENT_SERVICES: 'Gestión de inmuebles',
                    LEGAL_ACCOUNTING_MANAGEMENT_CONSULTANCY: 'Servicios jurídicos, de contabilidad y consultoría',
                    ARCHITECTURE_ENGINEERING_TECHNICAL_CONSULTING: 'Arquitectura, ingeniería y consultoría técnica',
                    BUSINESS_STRATEGY_MANAGEMENT: 'Estrategia empresarial y gestión',
                    MARKET_RESEARCH_PR_MEDIA_REPRESENTATION: 'Estudios de mercado y relaciones públicas',
                    ADVERTISING_DESIGN_PHOTOGRAPHY: 'Publicidad, diseño y fotografía',
                    SCIENTIFIC_RESEARCH_EXPERIMENTAL_DEVELOPMENT: 'Investigación científica y desarrollo',
                    TRANSLATION_INTERPRETATION_SERVICES: 'Traducción e interpretación',
                    VETERINARY_SERVICES: 'Servicios veterinarios',
                    VEHICLE_TRANSPORT_EQUIPMENT_LEASING: 'Arrendamiento de vehículos y equipos de transporte',
                    LEASING_OF_INTELLECTUAL_PROPERTY_IP: 'Licencias de propiedad intelectual',
                    INDUSTRIAL_CONSTRUCTION_OFFICE_EQUIPMENT_LEASING: 'Arrendamiento de equipos industriales, de construcción y de oficina',
                    CONSUMER_LEISURE_HOUSEHOLD_GOODS_RENTAL: 'Alquiler de artículos de consumo y para el hogar',
                    EMPLOYMENT_RECRUITMENT_HR_PROVISION: 'Selección y colocación de personal',
                    SECURITY_INVESTIGATION_SURVEILLANCE_SERVICES: 'Servicios de seguridad e investigación',
                    BUSINESS_PROCESS_ADMINISTRATIVE_SUPPORT: 'Procesos empresariales y apoyo administrativo',
                    CALL_CENTRES_DEBT_RECOVERY_SERVICES: 'Centros de llamadas y cobro de deudas',
                    CONFERENCES_EXHIBITIONS_TRADE_SHOWS: 'Congresos, exposiciones y ferias comerciales',
                    TRAVEL_AGENCIES_TOUR_OPERATORS_TOURIST_SERVICES: 'Agencias de viajes y operadores turísticos',
                    FACILITIES_MANAGEMENT_CLEANING: 'Gestión de instalaciones y limpieza',
                    PUBLIC_ADMINISTRATION_REGULATION_DEFENCE: 'Administración pública y defensa',
                    JUSTICE_PUBLIC_SAFETY_SOCIAL_SECURITY: 'Justicia, seguridad pública y seguridad social',
                    SCHOOLS_COLLEGES_HIGHER_EDUCATION: 'Escuelas, institutos y universidades',
                    SPECIALISED_TRAINING_EDUCATIONAL_SUPPORT: 'Formación y apoyo educativo',
                    CLINICAL_HEALTHCARE_HOSPITALS_MEDICAL_PRACTICES: 'Hospitales y consultas médicas',
                    RESIDENTIAL_CARE_NURSING_FACILITIES: 'Atención residencial y residencias de mayores',
                    SOCIAL_WORK_CHILDCARE_COMMUNITY_SERVICES: 'Trabajo social, cuidado infantil y servicios comunitarios',
                    GAMBLING_AND_BETTING_ACTIVITIES: 'Juegos de azar y apuestas',
                    ARTISTIC_CREATION_VENUES: 'Artes y espacios artísticos',
                    PERFORMING_ARTS: 'Artes escénicas',
                    HERITAGE_MUSEUMS_NATURE_PRESERVATION: 'Museos, patrimonio histórico y reservas naturales',
                    THEME_PARKS_LEISURE_ATTRACTIONS: 'Parques temáticos y atracciones',
                    PROFESSIONAL_SPORTS_TEAMS_ATHLETES: 'Equipos deportivos profesionales y deportistas',
                    SPORTS_FACILITIES_FITNESS_CENTRES: 'Instalaciones deportivas y gimnasios',
                    BUSINESS_PROFESSIONAL_LABOUR_ASSOCIATIONS: 'Asociaciones empresariales, profesionales y sindicales',
                    RELIGIOUS_ORGANISATIONS_SPIRITUAL_ACTIVITIES: 'Organizaciones religiosas',
                    POLITICAL_ORGANISATIONS_ADVOCACY: 'Organizaciones políticas y de defensa de intereses',
                    REPAIR_OF_COMPUTERS_ELECTRONICS_PERSONAL_GOODS: 'Reparación de ordenadores, electrónica y artículos personales',
                    FUNERAL_CARE_RELATED_ACTIVITIES: 'Servicios funerarios',
                    WELLBEING_PERSONAL_SERVICES: 'Bienestar y servicios personales',
                    HAIRDRESSING_BEAUTY_TREATMENT: 'Peluquerías y salones de belleza',
                    LAUNDRY_DRY_CLEANING_SERVICES: 'Lavandería y tintorería',
                    REPAIR_OF_WATCHES_CLOCKS_JEWELLERY: 'Reparación de relojes y joyas',
                    DOMESTIC_EMPLOYERS_HOUSEHOLD_STAFF: 'Hogares que emplean personal doméstico',
                    RESIDENTS_PROPERTY_MANAGEMENT: 'Comunidades de propietarios',
                    DIPLOMATIC_BODIES: 'Embajadas y organismos internacionales',
                },
                description: 'Descripción de la empresa',
                descriptionHint: 'Describe brevemente a qué se dedica tu empresa.',
            },
            sourceOfWealth: {
                label: '¿De dónde proviene el dinero de tu empresa?',
                description: 'Nuestro socio de pagos necesita verificar todos los orígenes del patrimonio. Selecciona todas las opciones que correspondan.',
                options: {
                    REVENUE: 'Ingresos del negocio',
                    PERSONAL_FUNDING: 'Financiación personal',
                    BUSINESS_LOAN: 'Préstamo empresarial',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Financiación e inversiones de accionistas',
                    INVESTMENT_INCOME: 'Ingresos por inversiones',
                    DONATIONS: 'Donaciones',
                    GRANTS: 'Subvenciones',
                    LEGAL: 'Acuerdo legal',
                },
            },
            sourceOfFunds: {
                label: '¿Qué fuentes financian tus operaciones diarias?',
                description: 'Nuestro socio de pagos necesita saber qué fuentes financian tus operaciones. Selecciona todas las opciones que correspondan.',
            },
            sourceOfWealthProof: {
                title: 'Documentos del origen del patrimonio',
                description: 'Sube los documentos requeridos para cada origen indicado a continuación.',
                hints: {
                    REVENUE: 'Sube una declaración de impuestos, estados financieros auditados o extractos bancarios de la empresa.',
                    PERSONAL_FUNDING: 'Sube una declaración de impuestos personal, extractos de ahorro o bancarios, o nóminas.',
                    BUSINESS_LOAN: 'Sube un contrato de préstamo y un extracto bancario.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Sube un acuerdo de participación, un acuerdo de suscripción o un certificado de venta de acciones, además de un extracto bancario.',
                    INVESTMENT_INCOME: 'Sube un extracto de inversiones personales, un certificado de venta de acciones o un contrato de venta de activos, además de un extracto bancario.',
                    DONATIONS: 'Sube un recibo de donación, una confirmación por escrito o un contrato, además de un extracto bancario.',
                    GRANTS: 'Sube una carta de concesión de la subvención, una confirmación por escrito o un contrato, además de un extracto bancario.',
                    LEGAL: 'Sube un contrato, una confirmación por escrito o un contrato de venta de activos.',
                },
                bankStatementHints: {
                    REVENUE: 'Debe mostrar los ingresos recibidos.',
                    PERSONAL_FUNDING: 'Debe mostrar los fondos que aportaste.',
                    BUSINESS_LOAN: 'Debe mostrar los fondos del préstamo recibidos.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Debe mostrar los fondos de inversión recibidos.',
                    INVESTMENT_INCOME: 'Debe mostrar los rendimientos de inversión recibidos.',
                    DONATIONS: 'Debe mostrar la donación recibida.',
                    GRANTS: 'Debe mostrar los fondos de la subvención recibidos.',
                    LEGAL: 'Debe mostrar los fondos del acuerdo recibidos.',
                },
                uploadButtons: {
                    TAX_DOCUMENTS: 'Subir declaración de impuestos',
                    AUDITED_FINANCIAL_STATEMENTS: 'Subir estados financieros auditados',
                    BANK_STATEMENT: 'Subir extracto bancario',
                    E_COMMERCE_STATEMENTS: 'Subir extractos de comercio electrónico',
                    INVOICES: 'Subir facturas',
                    CONTRACTS: 'Subir contratos',
                    PERSONAL_TAX_DECLARATION: 'Subir declaración de impuestos personal',
                    SAVINGS_STATEMENT: 'Subir extracto de ahorro',
                    PAYSLIP: 'Subir nómina',
                    PERSONAL_LOAN_AGREEMENT: 'Subir contrato de préstamo personal',
                    PERSONAL_INVESTMENT: 'Subir extracto de inversiones personales',
                    ASSET_SALE_AGREEMENT: 'Subir contrato de venta de activos',
                    LOAN_AGREEMENT: 'Subir contrato de préstamo',
                    EQUITY_AGREEMENT: 'Subir acuerdo de participación',
                    SUBSCRIPTION_AGREEMENT: 'Subir acuerdo de suscripción',
                    SHARE_SALE_CERTIFICATE: 'Subir certificado de venta de acciones',
                    DONATION_RECEIPTS: 'Subir recibos de donación',
                    WRITTEN_CONFIRMATION: 'Subir confirmación por escrito',
                    GRANT_APPROVAL_LETTER: 'Subir carta de concesión de la subvención',
                },
                documentTypes: {
                    TAX_DOCUMENTS: 'Declaración de impuestos',
                    AUDITED_FINANCIAL_STATEMENTS: 'Estados financieros auditados',
                    BANK_STATEMENT: 'Extracto bancario',
                    E_COMMERCE_STATEMENTS: 'Extractos de comercio electrónico',
                    INVOICES: 'Facturas',
                    CONTRACTS: 'Contratos',
                    PERSONAL_TAX_DECLARATION: 'Declaración de impuestos personal',
                    SAVINGS_STATEMENT: 'Extracto de ahorros',
                    PAYSLIP: 'Nómina',
                    PERSONAL_LOAN_AGREEMENT: 'Contrato de préstamo personal',
                    PERSONAL_INVESTMENT: 'Extracto de inversiones personales',
                    ASSET_SALE_AGREEMENT: 'Contrato de venta de activos',
                    LOAN_AGREEMENT: 'Contrato de préstamo',
                    EQUITY_AGREEMENT: 'Acuerdo de participación accionarial',
                    SUBSCRIPTION_AGREEMENT: 'Acuerdo de suscripción',
                    SHARE_SALE_CERTIFICATE: 'Certificado de venta de acciones',
                    DONATION_RECEIPTS: 'Recibos de donación',
                    WRITTEN_CONFIRMATION: 'Confirmación por escrito',
                    GRANT_APPROVAL_LETTER: 'Carta de aprobación de la subvención',
                },
            },
            terms: {
                title: 'Aceptar términos',
                subtitle: 'Acepta los términos a continuación.',
                certify: 'Certifico que la información que he proporcionado es verdadera y exacta.',
                expensifyTerms: `Acepto los <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">términos y condiciones</a> y la <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">política de privacidad</a> de Expensify.`,
                expensifyTermsAccessibilityLabel: 'Acepto los términos y condiciones y la política de privacidad de Expensify.',
                wiseTerms: `Al hacer clic en Confirmar, acepto los <a href="${CONST.WISE.TERMS_URL}">Términos de uso</a> de Wise, doy mi consentimiento para recibir registros electrónicos según lo indicado en la <a href="${CONST.WISE.ELECTRONIC_COMMUNICATIONS_POLICY_URL}">Política de comunicaciones electrónicas</a> de Wise, y acepto su <a href="${CONST.WISE.PRIVACY_URL}">Política de privacidad</a>.`,
                wiseTermsAccessibilityLabel:
                    'Al hacer clic en Confirmar, acepto los Términos de uso de Wise, doy mi consentimiento para recibir registros electrónicos según lo indicado en la Política de comunicaciones electrónicas de Wise, y acepto su Política de privacidad.',
                error: 'Acepta todos los términos para continuar.',
            },
            moreInfoNeeded: {
                headerTitle: 'Se necesita más información',
                title: 'Verifica información adicional',
                subtitle: 'Nuestro socio de pagos necesita más información directamente. Esto solo te llevará un par de minutos.',
            },
            inReview: {
                title: 'En revisión',
                heading: 'Tenemos lo que necesitamos.\n¡Sabrás de nosotros!',
                description: 'La mayoría de las revisiones tardan de uno a dos días. Te enviaremos un mensaje con una actualización.',
                chatWithConcierge: 'Chatea con Concierge',
            },
            approved: {title: 'Cuenta aprobada', heading: 'Aprobada para pagar en todo el mundo', description: 'Paga a los miembros estén donde estén.'},
            rejected: {title: 'Cuenta bancaria rechazada', heading: 'Nuestro socio rechazó tu cuenta bancaria', description: 'Chatea con Concierge para más información.'},
        },
        wiseSetupRow: {
            inProgress: {message: 'Configuración de reembolsos globales en curso.'},
            inReview: {message: 'Configuración de reembolsos globales en revisión.', action: 'Ver estado'},
        },
        wiseGlobalReimbursementsIntro: {
            title: '¿Configurar reembolsos globales?',
            subtitle: 'Paga a miembros de todo el mundo en su moneda local.',
            getStarted: 'Empieza',
            headerTitle: 'Reembolsos globales',
            payingReportSubtitle: 'Las cuentas bancarias de la empresa y del empleado usan monedas diferentes.',
            payingMultipleReportsSubtitle: 'No se pudo pagar ninguno de estos informes porque las cuentas bancarias de la empresa y del empleado usan monedas diferentes.',
        },
        wiseGlobalReimbursementsBulkPayModal: {
            title: (lastFour: string) => (lastFour ? `Pagar con x${lastFour}` : 'Pagar con cuenta bancaria'),
            description: 'Estos informes no se pagaron con la cuenta bancaria porque requieren reembolsos globales. Comienza el proceso a continuación.',
        },
        wiseGlobalReimbursementsBanner: {title: 'Paga a personas de todo el mundo', subtitle: 'Habilita los reembolsos globales en tu cuenta en USD.'},
        wiseMoreInfoNeeded: 'Se necesita más información para habilitar los reembolsos globales',
        globalReimbursementsEnabled: 'Reembolsos globales habilitados',
    },
    addCardToDigitalWallet: {
        title: ({walletName}: {walletName: string}) => `Añadir tarjeta a ${walletName}`,
        appleWallet: 'Apple Wallet',
        googleWallet: 'Google Wallet',
        digitalWallet: 'billetera digital',
        digitalWalletCapitalized: 'Billetera digital',
        approvalNeeded: ({walletName}: {walletName: string}) => `La adición de la tarjeta ${walletName} necesita tu aprobación`,
        review: 'Revisar',
        confirmHeading: 'Confirma tu solicitud',
        confirmDescription: ({walletName, lastFourDigits}: {walletName: string; lastFourDigits: string}) =>
            `¿Quieres añadir tu Tarjeta Expensify (terminada en ${lastFourDigits}) a tu ${walletName}?`,
        deny: 'Denegar',
        confirm: 'Confirmar',
        verifyTitle: 'Verifiquemos que eres tú',
        enterSecurityCode: (contactMethod: string) =>
            `Por favor, introduce el código de seguridad enviado a ${contactMethod} para confirmar esta solicitud. Debería llegar en uno o dos minutos.`,
        successHeading: '¡Listo!',
        successDescription: ({walletName}: {walletName: string}) => `Tu tarjeta ya está activa para usarla en tu ${walletName}.`,
        deniedHeading: 'Solicitud denegada',
        deniedDescription: ({walletName}: {walletName: string}) => `Tu tarjeta no se ha añadido a tu ${walletName}.`,
    },
    cardPage: {
        expensifyCard: 'Tarjeta Expensify',
        expensifyTravelCard: 'Tarjeta Expensify de Viaje',
        availableSpend: 'Límite restante',
        smartLimit: {
            name: 'Límite inteligente',
            title: (formattedLimit) => `Puedes gastar hasta ${formattedLimit} en esta tarjeta al mes. El límite se restablecerá el primer día del mes.`,
        },
        fixedLimit: {
            name: 'Límite fijo',
            title: (formattedLimit) => `Puedes gastar hasta ${formattedLimit} en esta tarjeta, luego se desactivará.`,
        },
        monthlyLimit: {
            name: 'Límite mensual',
            title: (formattedLimit) => `Puedes gastar hasta ${formattedLimit} en esta tarjeta y el límite se restablecerá a medida que se aprueben tus gastos.`,
        },
        virtualCardNumber: 'Número de la tarjeta virtual',
        travelCardCvv: 'CVV de la tarjeta de viaje',
        physicalCardNumber: 'Número de la tarjeta física',
        physicalCardPin: 'PIN',
        getPhysicalCard: 'Obtener tarjeta física',
        reportFraud: 'Reportar fraude con la tarjeta virtual',
        reportTravelFraud: 'Reportar fraude con la tarjeta de viaje',
        spendRules: 'Reglas de gasto',
        editSpendRules: 'Editar reglas de gasto',
        reviewTransaction: 'Revisar transacción',
        suspiciousBannerTitle: 'Transacción sospechosa',
        suspiciousBannerDescription: 'Hemos detectado una transacción sospechosa en la tarjeta. Haz click abajo para revisarla.',
        cardLocked: 'La tarjeta está temporalmente bloqueada mientras nuestro equipo revisa la cuenta de tu empresa.',
        markTransactionsAsReimbursable: 'Marcar transacciones como reembolsables',
        markTransactionsDescription: 'Cuando está habilitado, las transacciones importadas de esta tarjeta se marcan como reembolsables por defecto.',
        csvCardDescription: 'Importación CSV',
        cardDetails: {
            cardNumber: 'Número de tarjeta virtual',
            expiration: 'Expiración',
            cvv: 'CVV',
            address: 'Dirección',
            reveal: 'Revelar',
            revealDetails: 'Revelar detalles',
            revealCvv: 'Revelar CVV',
            copyCardNumber: 'Copiar número de la tarjeta',
            copyCvv: 'Copiar CVV',
            updateAddress: 'Actualizar dirección',
        },
        cardAddedToWallet: ({platform}) => `Añadida a ${platform} Wallet`,
        cardAddedToWalletPage: {
            title: '¡Todo listo!',
            description: 'Tu tarjeta se ha añadido a Apple Wallet.',
            firstSupportingText: 'Apple Pay es una forma más fácil de pagar en tiendas, en apps y online con tu iPhone, Apple Watch, iPad y Mac.',
            secondSupportingText: 'Usa Apple Pay donde veas\nestos símbolos.',
            applePayMark: 'Apple Pay',
            contactlessMark: 'Pago sin contacto',
            buttonText: 'Entendido',
        },
        cardDetailsLoadingFailure: 'Se ha producido un error al cargar los datos de la tarjeta. Comprueba tu conexión a Internet e inténtalo de nuevo.',
        validateCardTitle: 'Asegurémonos de que eres tú',
        enterSecurityCode: (contactMethod: string) => `Introduce el código de seguridad enviado a ${contactMethod} para ver los datos de tu tarjeta. Debería llegar en uno o dos minutos.`,
        unexpectedError: 'Se produjo un error al intentar obtener los detalles de tu tarjeta Expensify. Vuelve a intentarlo.',
        cardFraudAlert: {
            confirmButtonText: 'Sí, lo hago',
            reportFraudButtonText: 'No, no fui yo',
            clearedMessage: ({cardLastFour}) => `se eliminó la actividad sospechosa anterior y se reactivó la tarjeta x${cardLastFour}. ¡Todo listo para seguir gastando!`,
            deactivatedMessage: ({cardLastFour}) => `la tarjeta terminada en ${cardLastFour} ha sido desactivada`,
            alertMessage: ({cardLastFour, amount, merchant, date}) => `se identificó actividad sospechosa en la tarjeta terminada en ${cardLastFour}. ¿Reconoces este cargo?

${amount} para ${merchant} - ${date}`,
        },
        setYourPin: 'Establece tu PIN.',
        confirmYourPin: 'Confirma tu PIN.',
        changeYourPin: 'Introduce un nuevo PIN para tu tarjeta.',
        confirmYourChangedPin: 'Confirma tu nuevo PIN.',
        pinMustBeFourDigits: 'El PIN debe tener exactamente 4 dígitos.',
        invalidPin: 'Por favor, elige un PIN más seguro.',
        pinMismatch: 'Los PINs no coinciden. Por favor, inténtalo de nuevo.',
        revealPin: 'Mostrar PIN',
        hidePin: 'Ocultar PIN',
        pin: 'PIN',
        changePin: 'Cambiar PIN',
        pinChanged: '¡PIN cambiado!',
        pinChangedHeader: 'PIN cambiado',
        pinChangedDescription: 'Ya puedes usar tu nuevo PIN.',
        cardUnblocked: '¡Tarjeta desbloqueada!',
        cardUnblockedDescription: 'Es posible que se te pida insertar tu tarjeta en el lector la próxima vez que realices una compra.',
        pinBlocked: 'Tu tarjeta fue bloqueada por introducir el PIN incorrectamente varias veces.',
        unblock: 'Desbloquear',
        unblockCard: 'Desbloquear tarjeta',
        changePinAtATM: 'Cambia tu PIN en cualquier cajero automático',
        changePinAtATMDescription: 'Esto es obligatorio en tu región. <concierge-link>Contacta a Concierge</concierge-link> si tienes alguna pregunta.',
        freezeCard: 'Congelar tarjeta',
        unfreeze: 'Descongelar',
        unfreezeCard: 'Descongelar tarjeta',
        askToUnfreeze: 'Solicitar descongelación',
        freezeDescription: 'Una tarjeta congelada no se puede usar para compras ni transacciones. Puedes descongelarla en cualquier momento.',
        unfreezeDescription: 'Al descongelar esta tarjeta se volverán a permitir compras y transacciones. Continúa solo si estás seguro de que la tarjeta es segura para usar.',
        frozen: 'Congelada',
        youFroze: ({date}: {date: string}) => `Congelaste esta tarjeta el ${date}.`,
        frozenBy: ({person, date}: {person: string; date: string}) => `${person} congeló esta tarjeta el ${date}.`,
        frozenByAdminPrefix: ({date}: {date: string}) => `Esta tarjeta fue congelada el ${date} por `,
        frozenByAdminNeedsUnfreezePrefix: 'Esta tarjeta fue congelada por ',
        frozenByAdminNeedsUnfreezeSuffix: '. Ponte en contacto con un administrador para descongelarla.',
        frozenByAdminNeedsUnfreeze: ({person}: {person: string}) => `Esta tarjeta fue congelada por ${person}. Ponte en contacto con un administrador para descongelarla.`,
    },
    workflowsPage: {
        workflowTitle: 'Gasto',
        workflowDescription: 'Configure un flujo de trabajo desde el momento en que se produce el gasto, incluida la aprobación y el pago',
        submissionFrequency: 'Frecuencia de envíos',
        submissionFrequencyDescription: 'Elige un horario personalizado para enviar los gastos.',
        disableApprovalPromptDescription: 'Deshabilitar las aprobaciones borrará todos los flujos de trabajo de aprobación existentes.',
        submissionFrequencyDateOfMonth: 'Fecha del mes',
        addApprovalsTitle: 'Aprobaciones',
        accessibilityLabel: ({members, approvers}: {members: string; approvers: string}) => `gastos de ${members}, y el aprobador es ${approvers}`,
        addApprovalButton: 'Añadir flujo de aprobación',
        loadMoreWorkflows: ({count}: {count: number}) => `Cargar ${count} más`,
        editWorkflowAction: 'Editar',
        findWorkflow: 'Buscar flujo de trabajo',
        addApprovalTip: 'Este flujo de trabajo por defecto se aplica a todos los miembros, a menos que exista un flujo de trabajo más específico.',
        approver: 'Aprobador',
        addApprovalsDescription: 'Requiere una aprobación adicional antes de autorizar un pago.',
        configureViaProvider: ({provider}: {provider: string}) => `Configurar mediante ${provider}.`,
        integrationApprovalWorkflowLockedPrompt: ({provider}: {provider: string}) =>
            `Las aprobaciones se gestionan mediante tu integración de ${provider}. Para actualizar tu flujo de aprobación, ve a la configuración de conexión de ${provider}.`,
        goToProviderSettings: ({provider}: {provider: string}) => `Ir a la configuración de ${provider}`,
        approverFromProvider: ({provider}: {provider: string}) => `de ${provider}`,
        ifReportIsOver: ({amount}: {amount: string}) => `Si el informe supera ${amount}`,
        finalApprover: 'Aprobador final',
        approvalForkTooltip: 'Hay un problema con este flujo de trabajo. Haz clic para ver.',
        manager: 'Responsable',
        makeOrTrackPaymentsTitle: 'Realizar o seguir pagos',
        makeOrTrackPaymentsDescription: 'Añade un pagador autorizado para los pagos realizados en Expensify o realiza un seguimiento de los pagos realizados en otro lugar.',
        collectEmployeeBankDetails: 'Recopilar datos bancarios',
        collectEmployeeBankDetailsDescription: 'Recopila los datos bancarios de los miembros del espacio de trabajo para poder reembolsarles fuera de Expensify.',
        disablePaymentsTitle: '¿Desactivar pagos?',
        disablePaymentsPrompt: 'Esto eliminará toda tu configuración de pagos.',
        businessBankAccountCountries: 'Países con cuenta bancaria de empresa',
        businessBankAccountCountriesDescription:
            'Los empleados de estos países proporcionan datos de transferencia local. Todos los demás proporcionan datos de transferencia bancaria internacional.',
        businessBankAccountCountriesError: 'No se pudieron actualizar tus países de reembolso. Inténtalo de nuevo.',
        customApprovalWorkflowEnabled:
            '<muted-text-label>Este espacio de trabajo tiene habilitado un flujo de aprobación personalizado. Para revisar o cambiar este flujo de trabajo, comunícate con tu <account-manager-link>Administrador de cuenta</account-manager-link> o <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        customApprovalWorkflowEnabledConciergeOnly:
            '<muted-text-label>Este espacio de trabajo tiene habilitado un flujo de aprobación personalizado. Para revisar o cambiar este flujo de trabajo, comunícate con <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        editor: {
            submissionFrequency: 'Elige cuánto tiempo Expensify debe esperar antes de compartir los gastos sin errores.',
        },
        frequencyDescription: 'Elige la frecuencia de presentación automática de gastos, o preséntalos manualmente',
        frequencies: {
            instant: 'Al instante',
            weekly: 'Semanal',
            monthly: 'Mensual',
            twiceAMonth: 'Dos veces al mes',
            byTrip: 'Por viaje',
            manually: 'Manualmente',
            daily: 'Diaria',
            lastDayOfMonth: 'Último día del mes',
            lastBusinessDayOfMonth: 'Último día hábil del mes',
            ordinals: {
                '1': 'Primero',
                '2': 'Segundo',
                '3': 'Tercero',
                '4': 'Cuarto',
                '5': 'Quinto',
                '6': 'Sexto',
                '7': 'Séptimo',
                '8': 'Octavo',
                '9': 'Noveno',
                '10': 'Décimo',
            },
            lastMondayOfMonth: 'El lunes pasado',
            lastTuesdayOfMonth: 'El martes pasado',
            lastWednesdayOfMonth: 'El miércoles pasado',
            lastThursdayOfMonth: 'El jueves pasado',
            lastFridayOfMonth: 'El viernes pasado',
            lastSaturdayOfMonth: 'El sábado pasado',
            lastSundayOfMonth: 'El domingo pasado',
        },
        approverInMultipleWorkflows: 'Este miembro ya pertenece a otro flujo de aprobación. Cualquier actualización aquí se reflejará allí también.',
        approverNotWorkspaceMember: 'Este aprobador ya no es miembro del espacio de trabajo. Elige un nuevo aprobador o elimina este flujo de trabajo.',
        defaultWorkflowApproverNotWorkspaceMember: 'Este aprobador ya no es miembro del espacio de trabajo. Elige un nuevo aprobador.',
        overLimitAmountBelowPreviousApprover: 'Introduce un total del informe al menos igual al del aprobador anterior.',
        overLimitAmountAboveNextApprover: 'Introduce un total del informe no superior al del siguiente aprobador.',
        approverCircularReference: (name1, name2) =>
            `<strong>${name1}</strong> ya aprueba informes a <strong>${name2}</strong>. Por favor, elige un aprobador diferente para evitar un flujo de trabajo circular.`,
        emptyContent: {
            title: 'No hay miembros para mostrar',
            expensesFromSubtitle: 'Todos los miembros del espacio de trabajo ya pertenecen a un flujo de aprobación existente.',
            approverSubtitle: 'Todos los aprobadores pertenecen a un flujo de trabajo existente.',
            bulkApproverSubtitle: 'Ningún aprobador coincide con los criterios de los informes seleccionados.',
        },
        submitFrequency: 'Frecuencia de envío',
        submitOn: 'Enviar el día',
        dayOfTheWeek: 'Día de la semana',
        dayOfTheMonth: 'Día del mes',
        firstSubmission: 'Primer envío',
        secondSubmission: 'Segundo envío',
        submissionDatesOrderError: 'La primera fecha de envío debe ser anterior a la segunda fecha de envío',
        daysOfWeek: {monday: 'Lunes', tuesday: 'martes', wednesday: 'miércoles', thursday: 'Jueves', friday: 'Viernes', saturday: 'Sábado', sunday: 'Domingo'},
        frequencySummary: {
            weekly: {
                monday: 'Semanalmente los lunes',
                tuesday: 'Semanalmente los martes',
                wednesday: 'Semanalmente los miércoles',
                thursday: 'Semanalmente los jueves',
                friday: 'Semanalmente los viernes',
                saturday: 'Semanalmente los sábados',
                sunday: 'Semanalmente los domingos',
            },
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `Dos veces al mes los días ${firstDay} y ${secondDay}`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `Dos veces al mes los días ${firstDay} y el último día`,
            monthly: ({day}: {day: string}) => `Mensualmente el día ${day}`,
            monthlyOffset: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH]: 'Mensualmente el último día',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH]: 'Mensualmente el último día hábil',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'Mensualmente el último lunes',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'Mensualmente el último martes',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'Mensualmente el último miércoles',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'Mensualmente el último jueves',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'Mensualmente el último viernes',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'Mensualmente el último sábado',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'Mensualmente el último domingo',
            },
        },
        frequencyRowDescription: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Los gastos se envían tan pronto como se crean',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Los informes se envían después de dos días sin gastos',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Los informes permanecen en borrador hasta que un miembro los envía',
        },
        frequencyHelperText: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Los gastos se envían inmediatamente después de crearlos.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE]: ({timezoneLink}: {timezoneLink: string}) =>
                `Los informes se envían automáticamente cada día, según la <a href="${timezoneLink}">zona horaria del espacio de trabajo</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Los informes se envían automáticamente cada semana, según la <a href="${timezoneLink}">zona horaria del espacio de trabajo</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Los informes se envían automáticamente dos veces al mes, según la <a href="${timezoneLink}">zona horaria del espacio de trabajo</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Los informes se envían automáticamente cada mes, según la <a href="${timezoneLink}">zona horaria del espacio de trabajo</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Los informes se envían después de dos días completos sin gastos nuevos.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Los informes permanecen en borrador hasta que un miembro los envía.',
        },
    },
    workflowsDelayedSubmissionPage: {
        autoReportingFrequencyErrorMessage: 'La frecuencia de envío no pudo ser cambiada. Por favor, inténtelo de nuevo o contacte al soporte.',
    },
    workflowsCurrencyConversionFeesPage: {
        title: 'Comisiones por conversión de moneda',
        subtitle:
            'Al reembolsar en una moneda diferente, pueden aplicarse comisiones de conversión. Selecciona a continuación quién pagará las comisiones. Esto solo se aplica a conversiones transfronterizas.',
        companyPays: 'Paga la empresa',
        employeePays: 'Paga el empleado',
        errorMessage: 'La preferencia de comisiones por conversión de moneda no pudo ser cambiada. Por favor, inténtelo de nuevo o contacte al soporte.',
    },
    workflowsCreateApprovalsPage: {
        title: 'Confirmar',
        header: 'Agrega más aprobadores o confirma',
        additionalApprover: 'Añadir aprobador',
        submitButton: 'Añadir flujo de trabajo',
    },
    workflowsEditApprovalsPage: {
        title: 'Edicion flujo de aprobación',
        deleteTitle: 'Eliminar flujo de trabajo de aprobación',
        deletePrompt: '¿Estás seguro de que quieres eliminar este flujo de trabajo de aprobación? Todos los miembros pasarán a usar el flujo de trabajo predeterminado.',
    },
    workflowsExpensesFromPage: {
        title: 'Gastos de',
        header: 'Cuando los siguientes miembros presenten gastos:',
        memberAlreadyInWorkflowTitle: 'Miembro ya está en un flujo de trabajo',
        memberAlreadyInWorkflowPrompt: ({memberName, approverName}: {memberName: string; approverName: string}) =>
            `${memberName} ya está en un flujo de trabajo de aprobación que envía a ${approverName}. Agregarlo aquí lo moverá a este flujo de trabajo.`,
        moveEveryoneToThisWorkflowTitle: 'Mover a todos a este flujo de trabajo',
        moveEveryoneToThisWorkflowPrompt:
            'Estás a punto de mover a todo el mundo a este nuevo flujo de aprobación. Al guardarlo, se eliminarán todos los demás flujos de aprobación. Esta acción no se puede deshacer.',
    },
    workflowsApproverPage: {
        genericErrorMessage: 'El aprobador no pudo ser cambiado. Por favor, inténtelo de nuevo o contacte al soporte.',
        title: 'Establecer aprobador',
        setFirstApprover: 'Establecer primer aprobador',
        addApprover: 'Añadir aprobador',
        description: 'Esta persona aprobará los gastos.',
    },
    workflowsApprovalLimitPage: {
        whenShouldApprove: ({approverName}: {approverName: string}) => `¿Cuándo debe aprobar ${approverName}?`,
        always: 'Siempre',
        overSetAmount: 'Solo para informes que superen un importe determinado',
        reportTotal: 'Total del informe',
        approvesOverAmount: ({approverName, amount}: {approverName: string; amount: string}) => `${approverName} solo aprueba informes de más de ${amount}.`,
        removeApprover: 'Eliminar aprobador',
        next: 'Siguiente',
        enterAmountError: 'Por favor, introduce un importe válido',
    },
    workflowsApprovalForkPage: {
        title: 'Bifurcación de aprobación',
        description: () => ({
            one: 'Este flujo de trabajo ha heredado una bifurcación en el flujo de aprobación de Expensify Classic que difiere del flujo de trabajo configurado.',
            other: 'Este flujo de trabajo ha heredado bifurcaciones en el flujo de aprobación de Expensify Classic que difieren del flujo de trabajo configurado.',
        }),
        forkNumber: ({number}: {number: number}) => `Bifurcación ${number}`,
        approvesReportsInWorkflow: ({approver}: {approver: string}) => `<strong>${approver}</strong> aprueba informes en este flujo de trabajo.`,
        approvesReportsOverAmountInWorkflow: ({approver, amount}: {approver: string; amount: string}) =>
            `<strong>${approver}</strong> aprueba los informes superiores a ${amount} en este flujo de trabajo.`,
        approvesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> aprueba los informes de <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> aprueba los informes de <strong>${sender}</strong>.`,
        finalApprovesReports: ({approver, range}: {approver: string; range?: string}) =>
            range ? `<strong>${approver}</strong> aprueba de forma definitiva los informes ${range}.` : `<strong>${approver}</strong> aprueba de forma definitiva los informes.`,
        finalApprovesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> aprueba de forma definitiva los informes de <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> aprueba de forma definitiva los informes de <strong>${sender}</strong>.`,
        underAmount: ({amount}: {amount: string}) => `por debajo de ${amount}`,
        overAmount: ({amount}: {amount: string}) => `más de ${amount}`,
        betweenAmounts: ({lowerAmount, upperAmount}: {lowerAmount: string; upperAmount: string}) => `entre ${lowerAmount} y ${upperAmount}`,
        removeFork: 'Eliminar bifurcación',
        removeForks: 'Eliminar bifurcaciones',
    },
    workflowsPayerPage: {
        title: 'Pagador autorizado',
        genericErrorMessage: 'El pagador autorizado no se pudo cambiar. Por favor, inténtalo mas tarde.',
        admins: 'Administradores',
        payer: 'Pagador',
        paymentAccount: 'Cuenta de pago',
        shareBankAccount: {
            shareTitle: '¿Compartir acceso a la cuenta bancaria?',
            shareDescription: ({admin}: {admin: string}) => `Necesitarás compartir el acceso a la cuenta bancaria con ${admin} para que sea el pagador.`,
            validationTitle: 'Cuenta bancaria en espera de validación',
            validationDescription: ({admin}: {admin: string}) =>
                `Necesitas <a href="#">validar esta cuenta bancaria</a>. Una vez hecho esto, puedes compartir el acceso a la cuenta bancaria con ${admin} para que sea el pagador.`,
            errorTitle: 'No se puede cambiar el pagador',
            errorDescription: ({admin, owner}: {admin: string; owner: string}) =>
                `${admin} no tiene acceso a esta cuenta bancaria, por lo que no puede asignarle el pago. <a href="#">Chatea con ${owner}</a> si la cuenta bancaria debe compartirse.`,
        },
    },
    reportFraudPage: {
        title: 'Reportar fraude con la tarjeta virtual',
        description:
            'Si los datos de tu tarjeta virtual han sido robados o se han visto comprometidos, desactivaremos permanentemente la tarjeta actual y le proporcionaremos una tarjeta virtual y un número nuevo.',
        deactivateCard: 'Desactivar tarjeta',
        reportVirtualCardFraud: 'Reportar fraude con la tarjeta virtual',
    },
    reportFraudConfirmationPage: {
        title: 'Fraude con tarjeta reportado',
        description: 'Hemos desactivado permanentemente tu tarjeta existente. Cuando vuelvas a ver los detalles de tu tarjeta, tendrás una nueva tarjeta virtual disponible.',
        descriptionCardNotReplaced: 'Tu tarjeta fue desactivada permanentemente. Por favor, contacta a un administrador para emitir una nueva tarjeta.',
        buttonText: 'Entendido, ¡gracias!',
    },
    activateCardPage: {
        activateCard: 'Activar tarjeta',
        pleaseEnterLastFour: 'Introduce los cuatro últimos dígitos de la tarjeta.',
        activatePhysicalCard: 'Activar tarjeta física',
        error: {
            thatDidNotMatch: 'Los 4 últimos dígitos de tu tarjeta no coinciden. Por favor, inténtalo de nuevo.',
        },
        fillInAllDetails: 'Por favor, completa todos los datos a continuación',
    },
    getPhysicalCard: {
        header: 'Obtener tarjeta física',
        nameMessage: 'Introduce tu nombre y apellido como aparecerá en tu tarjeta.',
        legalName: 'Nombre completo',
        legalFirstName: 'Nombre legal',
        legalLastName: 'Apellidos legales',
        phoneMessage: 'Introduce tu número de teléfono.',
        phoneNumber: 'Número de teléfono',
        address: 'Dirección',
        addressMessage: 'Introduce tu dirección de envío.',
        streetAddress: 'Calle de dirección',
        city: 'Ciudad',
        state: 'Estado',
        zipPostcode: 'Código postal',
        country: 'País',
        confirmMessage: 'Por favor confirma tus datos.',
        estimatedDeliveryMessage: 'Tu tarjeta física llegará en 2-3 días laborales.',
        next: 'Siguiente',
        getPhysicalCard: 'Obtener tarjeta física',
        shipCard: 'Enviar tarjeta',
    },
    transferAmountPage: {
        transfer: (amount) => `Transferir${amount ? ` ${amount}` : ''}`,
        instant: 'Instante',
        instantSummary: (rate, minAmount) => `Tarifa del ${rate}% (${minAmount} mínimo)`,
        ach: '1-3 días laborales',
        achSummary: 'Sin cargo',
        whichAccount: '¿Qué cuenta?',
        fee: 'Tarifa',
        transferSuccess: '¡Transferencia exitosa!',
        transferDetailBankAccount: 'Tu dinero debería llegar en 1-3 días laborables.',
        transferDetailDebitCard: 'Tu dinero debería llegar de inmediato.',
        failedTransfer: 'Tu saldo no se ha acreditado completamente. Por favor, transfiere los fondos a una cuenta bancaria.',
        notHereSubTitle: 'Por favor, transfiere el saldo desde la página de billetera',
        goToWallet: 'Ir a billetera',
    },
    chooseTransferAccountPage: {
        chooseAccount: 'Elegir cuenta',
    },
    paymentMethodList: {
        addPaymentMethod: 'Añadir método de pago',
        addNewDebitCard: 'Añadir nueva tarjeta de débito',
        addNewBankAccount: 'Añadir nueva cuenta de banco',
        accountLastFour: 'Terminada en',
        cardLastFour: 'Tarjeta terminada en',
        addFirstPaymentMethod: 'Añade un método de pago para enviar y recibir pagos directamente desde la aplicación.',
        defaultPaymentMethod: 'Predeterminado',
    },
    agentsPage: {
        title: 'Agentes',
        subtitle: `<muted-text>Los agentes gestionan tus flujos de trabajo por ti, para que recuperes horas en tu día. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Más información</a>.</muted-text>`,
        findAgent: 'Buscar agente',
        deleteAgentsTitle: () => ({
            one: 'Eliminar agente',
            other: 'Eliminar agentes',
        }),
        deleteAgentsMessage: () => ({
            one: '¿Seguro que quieres eliminar a este agente? Esta acción no se puede deshacer.',
            other: '¿Seguro que quieres eliminar a estos agentes? Esta acción no se puede deshacer.',
        }),
        newAgent: 'Nuevo agente',
        emptyAgents: {
            title: 'No se han creado agentes.',
            subtitle: `<muted-text><centered-text>Deja de hacerlo todo manualmente. Da instrucciones a un agente y ahórrate mucho tiempo. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Más información</a>.</centered-text></muted-text>`,
        },
        error: {
            genericAdd: 'Hubo un problema al agregar este agente',
            genericUpdate: 'Hubo un problema al actualizar este agente',
            updateName: 'Hubo un problema al actualizar el nombre de este agente',
            updatePrompt: 'Hubo un problema al actualizar las instrucciones de este agente',
            updateAvatar: 'Hubo un problema al actualizar el avatar de este agente',
        },
    },
    agentPromptUpdated: ({updatedBy, previousPrompt, newPrompt}: {updatedBy: string; previousPrompt: string; newPrompt: string}) =>
        `${updatedBy} actualizó las instrucciones de este agente.\nInstrucciones anteriores:\n${previousPrompt}\nNuevas instrucciones:\n${newPrompt}`,
    newAgentPage: {
        title: 'Nuevo agente',
        buildCustomAgent: 'Crear agente personalizado',
        orStartWithTemplate: 'O empieza con una plantilla:',
        role: 'Agente',
        emptyTemplatesTitle: 'Aún no hay plantillas',
        emptyTemplatesSubtitle: 'Crea un agente personalizado para empezar.',
    },
    addAgentPage: {
        title: 'Crear agente personalizado',
        agentName: 'Nombre del agente',
        instructions: 'Escribe instrucciones personalizadas',
        createAgent: 'Crear agente',
        editAvatar: 'Cambiar avatar',
        defaultAgentName: (displayName: string) => `Agente de ${displayName}`,
        defaultPrompt:
            'Para cada estancia en hotel, pon como descripción la ciudad que visité.\n\nPara cada viaje en VTC, pon la descripción "Viaje de cliente".\n\nComenta en cualquier comida de más de 100 $ preguntando quién asistió.\n\nMarca cualquier gasto que no tenga recibo para que pueda añadir uno antes de enviarlo.',
        copilotNote: 'Este agente se añadirá como copiloto con acceso completo a tu cuenta, para que pueda actuar en tu nombre.',
    },
    editAgentPage: {
        title: 'Editar agente',
        agentName: 'Nombre del agente',
        instructions: 'Escribir instrucciones personalizadas',
        chatWithAgent: 'Chatear con el agente',
        viewAgentHistory: 'Ver historial del agente',
        copilotIntoAccount: 'Copilot en la cuenta',
        deleteAgent: 'Eliminar agente',
        deleteAgentTitle: '¿Eliminar agente?',
        deleteAgentMessage: '¿Seguro que quieres eliminar a este agente? Esta acción no se puede deshacer.',
    },
    editAgentAvatarPage: {title: 'Editar avatar'},
    editAgentNamePage: {title: 'Nombre del agente'},
    editAgentPromptPage: {title: 'Escribir instrucciones personalizadas', error: {emptyPrompt: 'Por favor, introduce instrucciones para tu agente.'}},
    expenseRulesPage: {
        title: 'Reglas de gastos',
        subtitle: 'Estas reglas se aplicarán a tus gastos.',
        findRule: 'Encontrar regla',
        emptyRules: {title: 'Aún no hay reglas', subtitle: 'Añade una regla para automatizar los informes de gastos.'},
        changes: {
            billableUpdate: (value: boolean) => `Actualiza el gasto a ${value ? 'facturable' : 'no facturable'}`,
            categoryUpdate: (value: string) => `Actualiza la categoría a "${value}"`,
            commentUpdate: (value: string) => `Cambia la descripción a "${value}"`,
            merchantUpdate: (value: string) => `Actualiza el comercio a "${value}"`,
            reimbursableUpdate: (value: boolean) => `Actualiza el gasto a ${value ? 'reembolsable' : 'no reembolsable'}`,
            tagUpdate: (value: string) => `Actualiza la etiqueta a "${value}"`,
            taxUpdate: (value: string) => `Actualiza la tasa de impuesto a ${value}`,
            billable: (value: boolean) => `el gasto a ${value ? 'facturable' : 'no facturable'}`,
            category: (value: string) => `la categoría a "${value}"`,
            comment: (value: string) => `la descripción a "${value}"`,
            merchant: (value: string) => `el comercio a "${value}"`,
            reimbursable: (value: boolean) => `el gasto a ${value ? 'reembolsable' : 'no reembolsable'}`,
            tag: (value: string) => `la etiqueta a "${value}"`,
            tax: (value: string) => `la tasa de impuesto a ${value}`,
            report: (value: string) => `añadir a un informe llamado "${value}"`,
        },
        newRule: 'Nueva regla',
        addRule: {
            title: 'Añadir regla',
            expenseContains: 'Si el gasto contiene:',
            applyUpdates: 'Entonces aplica estas actualizaciones:',
            merchantHint: 'Escribe . para crear una regla que se aplique a todos los comercios',
            addToReport: 'Añadir a un informe llamado',
            createReport: 'Crear informe si es necesario',
            applyToExistingExpenses: 'Aplicar a gastos existentes no enviados',
            confirmError: 'Introduce el comercio y aplica al menos una actualización',
            confirmErrorMerchant: 'Por favor, introduce el comercio',
            confirmErrorUpdate: 'Por favor, aplica al menos una actualización',
            saveRule: 'Guardar regla',
        },
        editRule: {
            title: 'Editar regla',
        },
        deleteRule: {
            deleteSingle: 'Eliminar regla',
            deleteMultiple: 'Eliminar reglas',
            deleteSinglePrompt: '¿Estás seguro de que quieres eliminar esta regla?',
            deleteMultiplePrompt: '¿Estás seguro de que quieres eliminar estas reglas?',
        },
    },
    preferencesPage: {
        appSection: {
            title: 'Preferencias de la aplicación',
        },
        distanceSection: {title: 'Preferencias de distancia'},
        testSection: {
            title: 'Preferencias para tests',
            subtitle: 'Ajustes para ayudar a depurar y probar la aplicación en “staging”.',
        },
        receiveRelevantFeatureUpdatesAndExpensifyNews: 'Recibir noticias sobre Expensify y actualizaciones del producto',
        muteAllSounds: 'Silenciar todos los sonidos de Expensify',
    },
    priorityModePage: {
        priorityMode: 'Modo prioridad',
        explainerText:
            'Elige #concentración si deseas enfocarte sólo en los chats no leídos y en los anclados, o mostrarlo todo con los chats más recientes y los anclados en la parte superior.',
        priorityModes: {
            default: {
                label: 'Más recientes',
                description: 'Mostrar todos los chats ordenados desde el más reciente',
            },
            gsd: {
                label: '#concentración',
                description: 'Mostrar sólo los no leídos ordenados alfabéticamente',
            },
        },
    },
    focusModeUpdateModal: {
        title: '¡Bienvenido al modo #focus!',
        prompt: (priorityModePageUrl: string) =>
            `Mantente al tanto de todo viendo solo los chats no leídos o los chats que necesitan tu atención. No te preocupes, puedes cambiarlo en cualquier momento en los <a href="${priorityModePageUrl}">ajustes</a>.`,
    },
    inboxTabs: {
        all: 'Todo',
        todo: 'Pendientes',
        unread: 'No leído',
        markAllAsRead: 'Marcar todo como leído',
        markAllAsReadConfirmationPrompt: '¿Seguro que quieres marcar todos los chats como leídos?',
        markAllTodosAsReadConfirmationPrompt: '¿Seguro que quieres marcar como leídos todos los chats pendientes?',
    },
    reportDetailsPage: {
        goToRoom: 'Ir a la sala',
        inWorkspace: (policyName) => `en ${policyName}`,
        generatingPDF: 'Generar PDF',
        waitForPDF: 'Por favor, espera mientras creamos el PDF.',
        errorPDF: 'Ocurrió un error al crear el PDF',
        successPDF: '¡Tu PDF ha sido generado! Si no se descargó automáticamente, usa el botón de abajo.',
    },
    reportDescriptionPage: {
        roomDescription: 'Descripción de la sala de chat',
        roomDescriptionOptional: 'Descripción de la sala de chat (opcional)',
        explainerText: 'Establece una descripción personalizada para la sala de chat.',
    },
    groupChat: {
        lastMemberTitle: '¡Atención!',
        lastMemberWarning: 'Ya que eres la última persona aquí, si te vas, este chat quedará inaccesible para todos los miembros. ¿Estás seguro de que quieres salir del chat?',
        defaultReportName: (displayName) => `Chat de grupo de ${displayName}`,
    },
    languagePage: {
        language: 'Idioma',
        aiGenerated: 'Las traducciones para este idioma se generan automáticamente y pueden contener errores.',
    },
    themePage: {
        theme: 'Tema',
        themes: {
            dark: {
                label: 'Oscuro',
            },
            light: {
                label: 'Claro',
            },
            system: {
                label: 'Utiliza los ajustes del dispositivo',
            },
        },
        highContrastMode: 'Modo de alto contraste',
        enableHighContrast: 'Activar alto contraste',
        disableHighContrast: 'Desactivar alto contraste',
        chooseThemeBelowOrSync: 'Elige un tema a continuación o sincronízalo con los ajustes de tu dispositivo.',
    },
    termsOfUse: {
        terms: `<muted-text-xs>Al iniciar sesión, estás accediendo a los <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Términos de Servicio</a> y <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacidad</a>.</muted-text-xs>`,
        license: `El envío de dinero es brindado por ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} (NMLS ID:2017010) de conformidad con sus <a href="${CONST.OLD_DOT_PUBLIC_URLS.LICENSES_URL}">licencias</a>.`,
    },
    validateCodeForm: {
        securityCodeNotReceived: '¿No has recibido un código de seguridad?',
        avoidScamsMessage:
            '<strong>Evita las estafas. No compartas tu código con nadie.</strong> Nuestro equipo nunca te llamará, enviará mensajes de texto ni correos electrónicos para solicitarte este código.',
        enterAuthenticatorCode: 'Por favor, introduce el código de autenticador',
        enterRecoveryCode: 'Por favor, introduce tu código de recuperación',
        requiredWhen2FAEnabled: 'Obligatorio cuando A2F está habilitado',
        requestNewCode: ({timeRemaining}) => `Pedir un código nuevo en <a>${timeRemaining}</a>`,
        requestNewCodeAfterErrorOccurred: 'Solicitar un nuevo código',
        timeRemainingAnnouncement: ({count}) => ({
            one: 'Tiempo restante: 1 segundo',
            other: `Tiempo restante: ${count} segundos`,
        }),
        timeExpiredAnnouncement: 'El tiempo ha expirado',
        error: {
            pleaseFillSecurityCode: 'Por favor, introduce tu código de seguridad',
            tooManyAttempts: 'Demasiados intentos. Por favor, inténtalo de nuevo más tarde.',
            incorrectSecurityCode: 'Código de seguridad incorrecto o no válido. Inténtalo de nuevo o solicita un código nuevo.',
            pleaseFillTwoFactorAuth: 'Por favor, introduce tu código de autenticación de dos factores.',
        },
        requestNewCodeAccessibilityLabel: ({count}: {count: number}) => ({
            one: 'Solicita un nuevo código en 1 segundo',
            other: `Solicita un código nuevo en ${count} segundos`,
        }),
    },
    passwordForm: {
        pleaseFillOutAllFields: 'Por favor, completa todos los campos',
        pleaseFillPassword: 'Por favor, introduce tu contraseña',
        pleaseFillTwoFactorAuth: 'Por favor, introduce tu código 2 factores',
        enterYourTwoFactorAuthenticationCodeToContinue: 'Introduce el código de autenticación de dos factores para continuar',
        forgot: '¿Has olvidado la contraseña?',
        requiredWhen2FAEnabled: 'Obligatorio cuando A2F está habilitado',
        error: {
            incorrectPassword: 'Contraseña incorrecta. Por favor, inténtalo de nuevo.',
            incorrectLoginOrPassword: 'Usuario o contraseña incorrectos. Por favor, inténtalo de nuevo.',
            incorrect2fa: 'Código de autenticación de dos factores incorrecto. Por favor, inténtalo de nuevo.',
            twoFactorAuthenticationEnabled: 'Tienes autenticación de 2 factores activada en esta cuenta. Por favor, conéctate usando tu correo electrónico o número de teléfono.',
            invalidLoginOrPassword: 'Usuario o clave incorrectos. Por favor, inténtalo de nuevo o restablece la contraseña.',
            unableToResetPassword:
                'No se pudo cambiar tu clave. Probablemente porque el enlace para restablecer la contrasenña ha expirado. Te hemos enviado un nuevo enlace. Comprueba tu bandeja de entrada y carpeta de Spam.',
            noAccess: 'No tienes acceso a esta aplicación. Por favor, añade tu usuario de GitHub para acceder.',
            accountLocked: 'Tu cuenta ha sido bloqueada tras varios intentos fallidos. Por favor, inténtalo de nuevo dentro de una hora.',
            fallback: 'Ha ocurrido un error. Por favor, inténtalo mas tarde.',
        },
    },
    loginForm: {
        phoneOrEmail: 'Número de teléfono o correo electrónico',
        error: {
            invalidFormatEmailLogin: 'El correo electrónico introducido no es válido. Corrígelo e inténtalo de nuevo.',
            agentSignInBlocked:
                'No se puede iniciar sesión directamente en las cuentas de agente. Para usar un agente, inicia sesión con tu propia cuenta y accede a él a través de Copilot.',
        },
        cannotGetAccountDetails: 'No se pudieron obtener los detalles de la cuenta. Espera unos minutos e inténtalo de nuevo.',
        loginForm: 'Formulario de inicio de sesión',
        notYou: (user) => `¿No eres ${user}?`,
    },
    onboarding: {
        welcome: '¡Bienvenido!',
        welcomeSignOffTitle: '¡Es un placer conocerte!',
        welcomeSignOffTitleManageTeam: 'Una vez que termines las tareas anteriores, podemos explorar más funcionalidades como flujos de aprobación y reglas.',
        getStarted: 'Comenzar',
        whatsYourName: '¿Cómo te llamas?',
        peopleYouMayKnow: 'Comprueba si tu equipo está en Expensify',
        workspaceMemberList: ({count, policyOwner}) => ({
            one: `1 miembro • ${policyOwner}`,
            other: `${count} miembros • ${policyOwner}`,
        }),
        workspaceYouMayJoin: (domain: string, email: string) =>
            `Introduce el código enviado a ${email} para comprobar si alguien de ${domain} tiene un espacio de trabajo al que puedas unirte.`,
        joinAWorkspace: 'Unirse a un espacio de trabajo',
        listOfWorkspaces: 'Aquí tienes la lista de espacios de trabajo a los que puedes unirte.',
        skipForNow: 'Omitir por ahora',
        whereYouWork: '¿Dónde trabajas?',
        errorSelection: 'Selecciona una opción para continuar',
        purpose: {
            title: '¿Qué quieres hacer hoy?',
            errorContinue: 'Pulsa continuar para configurarte',
            errorBackButton: 'Por favor, completa las preguntas de configuración para empezar a usar la aplicación',
            [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: 'Únete al espacio de trabajo de mi empresa',
            [CONST.ONBOARDING_CHOICES.EMPLOYER]: 'Enviar gastos a mi empresa',
            [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: 'Gestionar los gastos de mi equipo',
            [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: 'Controla los gastos de mi empresa',
            [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: 'Organiza mis gastos personales',
            [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: 'Algo más',
        },
        personalTrackGoal: {
            title: '¿Qué estás buscando organizar?',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING]: 'Costes de una propiedad de inversión',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING]: 'Gastos del hogar',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SIDEPROJECT_TRACKING]: 'Gastos de proyectos secundarios',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE]: 'Otra cosa',
            somethingElsePlaceholder: '¿Qué estás organizando?',
        },
        employees: {
            title: '¿Cuántos empleados tienes?',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL]: '1-4 empleados',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM]: '5-9 empleados',
            [CONST.ONBOARDING_COMPANY_SIZE.SMALL]: '10-50 empleados',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM_SMALL]: '51-100 empleados',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM]: '101-1,000 empleados',
            [CONST.ONBOARDING_COMPANY_SIZE.LARGE]: 'Más de 1,000 empleados',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO_MEDIUM]: '5-10 empleados',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO]: '1-10 empleados',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_SMALL]: '11-50 empleados',
        },
        accounting: {
            title: '¿Utilizas algún software de contabilidad?',
            otherAccountingSoftware: 'Nombre del software',
        },
        interestedFeatures: {
            title: 'Selecciona las funciones que quieras',
            featuresAlreadyEnabled: 'Tu espacio de trabajo ya tiene habilitado lo siguiente:',
            featureYouMayBeInterestedIn: 'Habilita funciones adicionales que podrían interesarte:',
        },
        error: {
            requiredFirstName: 'Introduce tu nombre para continuar',
        },
        workEmail: {
            title: 'Cuál es tu correo electrónico de trabajo',
            subtitle: 'Expensify funciona mejor cuando conectas tu correo electrónico de trabajo.',
            explanationModal: {
                descriptionOne: 'Reenvía a receipts@expensify.com para escanear',
                descriptionTwo: 'Únete a tus compañeros de trabajo que ya están usando Expensify',
                descriptionThree: 'Disfruta de una experiencia más personalizada',
            },
            addWorkEmail: 'Añadir correo electrónico de trabajo',
        },
        workEmailValidation: {
            title: 'Verifica tu correo electrónico de trabajo',
            securityCodeSent: (workEmail: string | undefined) => `Introduce el código de seguridad enviado a ${workEmail}. Debería llegar en uno o dos minutos.`,
        },
        workEmailValidationError: {
            publicEmail: 'Por favor, introduce un correo electrónico laboral válido de un dominio privado, por ejemplo: mitch@company.com',
            sameAsSignupEmail: 'Por favor, introduce un correo electrónico diferente al que utilizaste para registrarte',
            offline: 'No pudimos añadir tu correo electrónico laboral porque parece que estás sin conexión.',
        },
        mergeBlockScreen: {
            title: 'No se pudo añadir el correo electrónico de trabajo',
            subtitle: (workEmail) => `No pudimos añadir ${workEmail}. Por favor, inténtalo de nuevo más tarde en Configuración o chatea con Concierge para obtener ayuda.`,
            validatedPublicDomainSubtitle: (workEmail: string | undefined) => `Inicia sesión con ${workEmail} y fusiona esta cuenta desde Cuenta > Seguridad > Fusionar cuentas.`,
            workAccountClosedSubtitle:
                'La cuenta de trabajo asociada a este correo electrónico está cerrada. Ponte en contacto con el administrador de tu empresa para reactivarla o regístrate con un correo electrónico diferente.',
            domainControlledSubtitle: (workEmail) => `${workEmail} es un inicio de sesión controlado por dominio de una cuenta de Expensify existente.`,
        },
        tasks: {
            testDriveAdminTask: {
                title: ({testDriveURL}) => `Haz una [prueba](${testDriveURL})`,
                description: ({testDriveURL}) => `[Haz un recorrido rápido por el producto](${testDriveURL}) para ver por qué Expensify es la forma más rápida de gestionar tus gastos.`,
            },
            testDriveEmployeeTask: {
                title: ({testDriveURL}) => `Haz una [prueba](${testDriveURL})`,
                description: ({testDriveURL}) => `Haz una [prueba](${testDriveURL}) y consigue *3 meses gratis de Expensify para tu equipo!*`,
            },
            addExpenseApprovalsTask: {
                title: 'Añadir aprobaciones de gastos',
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        *Añade aprobaciones de gastos* para revisar los gastos de tu equipo y mantenerlos bajo control.

                        Así es como puedes añadir aprobaciones de gastos:

                        1. Ve a *Espacios de trabajo*.
                        2. Selecciona tu espacio de trabajo.
                        3. Haz clic en *Más funciones*.
                        4. Activa *Flujos de trabajo*.
                        5. Navega a *Flujos de trabajo* en el editor del espacio de trabajo.
                        6. Activa *Añadir aprobaciones*.
                        7. Serás asignado como aprobador de gastos. Podrás cambiarlo a cualquier administrador una vez que lo invites a tu equipo.

                        [Llévame a más funciones](${workspaceMoreFeaturesLink}).
                    `),
            },
            createTestDriveAdminWorkspaceTask: {
                title: ({workspaceConfirmationLink}) => `[Crea](${workspaceConfirmationLink}) un espacio de trabajo`,
                description: '¡Crea un espacio de trabajo y configura los ajustes con la ayuda de tu ejecutivo de cuenta!',
            },
            createWorkspaceTask: {
                title: ({workspaceSettingsLink}) => `Crea un [espacio de trabajo](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        *Crea un espacio de trabajo* para organizar gastos, escanear recibos, chatear y más.

                        1. Haz clic en *Espacios de trabajo* > *Nuevo espacio de trabajo*.

                        *¡Tu nuevo espacio de trabajo está listo!* [Échale un vistazo](${workspaceSettingsLink}).
                    `),
            },
            setupCategoriesTask: {
                title: ({workspaceCategoriesLink}) => `Configura [categorías](${workspaceCategoriesLink})`,
                description: ({workspaceCategoriesLink}) =>
                    Str.dedent(`
                        *Configura categorías* para que tu equipo pueda clasificar los gastos y facilitar los informes.

                        1. Haz clic en *Espacios de trabajo*.
                        2. Selecciona tu espacio de trabajo.
                        3. Haz clic en *Categorías*.
                        4. Desactiva cualquier categoría que no necesites.
                        5. Añade tus propias categorías en la esquina superior derecha.

                        [Ir a la configuración de categorías del espacio de trabajo](${workspaceCategoriesLink}).

                    `),
            },
            combinedTrackSubmitExpenseTask: {
                title: 'Crea un gasto',
                description: Str.dedent(`
                    *Crea un gasto* introduciendo un importe o escaneando un recibo.


                    1. Haz clic en el botón *+*.
                    2. Elige *Crear gasto*.
                    3. Introduce un importe o escanea un recibo.
                    4. Añade el correo o teléfono de tu jefe.
                    5. Haz clic en *Crear*.

                    ¡Y listo!
                `),
            },
            adminSubmitExpenseTask: {
                title: 'Crea un gasto',
                description: Str.dedent(`
                    *Crea un gasto* introduciendo un importe o escaneando un recibo.


                    1. Haz clic en el botón *+*.
                    2. Elige *Crear gasto*.
                    3. Introduce un importe o escanea un recibo.
                    4. Confirma los detalles.
                    5. Haz clic en *Crear*.

                    ¡Y listo!
                `),
            },
            trackExpenseTask: {
                title: 'Organiza un gasto',
                description: Str.dedent(`
                    *Organiza un gasto* en cualquier moneda, tengas recibo o no.

                    1. Haz clic en el botón *+*.
                    2. Elige *Crear gasto*.
                    3. Introduce un importe o escanea un recibo.
                    4. Elige tu espacio *personal*.
                    5. Haz clic en *Crear*.

                    ¡Y listo! Sí, así de fácil.
                `),
            },
            addAccountingIntegrationTask: {
                title: ({integrationName, workspaceAccountingLink}) =>
                    `Conéctate${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '' : ' a'} [${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'tu' : ''} ${integrationName}](${workspaceAccountingLink})`,
                description: ({integrationName, workspaceAccountingLink}) =>
                    Str.dedent(`
                        Conéctate ${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'tu' : 'a'} ${integrationName} para la clasificación y sincronización automática de gastos, lo que facilita el cierre de fin de mes.

                        1. Haz clic en *Espacios de trabajo*.
                        2. Selecciona tu espacio de trabajo.
                        3. Haz clic en *Conexiones*.
                        4. Busca ${integrationName}.
                        5. Haz clic en *Conectar*.

                        [Ir a contabilidad](${workspaceAccountingLink}).
                    `),
            },
            connectCorporateCardTask: {
                title: ({corporateCardLink}) => `Conecta [tu tarjeta corporativa](${corporateCardLink})`,
                description: ({corporateCardLink}) =>
                    Str.dedent(`
                        Conecta tu tarjeta corporativa para importar y clasificar gastos automáticamente.

                        1. Haz clic en *Espacios de trabajo*.
                        2. Selecciona tu espacio de trabajo.
                        3. Haz clic en *Tarjetas corporativas*.
                        4. Sigue las instrucciones para conectar tu tarjeta.

                        [Ir a conectar mis tarjetas corporativas](${corporateCardLink}).
                    `),
            },
            inviteTeamTask: {
                title: ({workspaceMembersLink}) => `Invita a [tu equipo](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Invita a tu equipo* a Expensify para que empiecen a organizar gastos hoy mismo.

                        1. Haz clic en *Espacios de trabajo*.
                        2. Selecciona tu espacio de trabajo.
                        3. Haz clic en *Miembros* > *Invitar miembro*.
                        4. Introduce correos o teléfonos.
                        5. Añade un mensaje personalizado si lo deseas.

                        [Ir a miembros del espacio de trabajo](${workspaceMembersLink}).

                    `),
            },
            setupCategoriesAndTags: {
                title: ({workspaceCategoriesLink, workspaceTagsLink}) => `Configura [categorías](${workspaceCategoriesLink}) y [etiquetas](${workspaceTagsLink})`,
                description: ({workspaceCategoriesLink, workspaceAccountingLink}) =>
                    Str.dedent(`
                        *Configura categorías y etiquetas* para que tu equipo pueda clasificar los gastos fácilmente.

                        Impórtalas automáticamente al [conectarte con tu software contable](${workspaceAccountingLink}), o configúralas manualmente en tu [configuración del espacio de trabajo](${workspaceCategoriesLink}).
                    `),
            },
            setupTagsTask: {
                title: ({workspaceTagsLink}) => `Configura [etiquetas](${workspaceTagsLink})`,
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        Usa etiquetas para añadir detalles como proyectos, clientes, ubicaciones y departamentos. Si necesitas múltiples niveles, puedes mejorar al plan Controlar.

                        1. Haz clic en *Espacios de trabajo*.
                        2. Selecciona tu espacio de trabajo.
                        3. Haz clic en *Más funciones*.
                        4. Habilita *Etiquetas*.
                        5. Navega a *Etiquetas* en el editor del espacio.
                        6. Haz clic en *+ Añadir etiqueta* para crear la tuya.

                        [Ir a más funciones](${workspaceMoreFeaturesLink}).

                    `),
            },
            inviteAccountantTask: {
                title: ({workspaceMembersLink}) => `Invita a tu [contador](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Invita a tu contador* para que colabore en tu espacio de trabajo y gestione los gastos de tu negocio.

                        1. Haz clic en *Espacios de trabajo*.
                        2. Selecciona tu espacio de trabajo.
                        3. Haz clic en *Miembros*.
                        4. Haz clic en *Invitar miembro*.
                        5. Introduce la dirección de correo electrónico de tu contador.

                        [Invita a tu contador ahora](${workspaceMembersLink}).
                    `),
            },
            startChatTask: {
                title: 'Inicia un chat',
                description: Str.dedent(`
                    *Inicia un chat* con cualquier persona usando su correo o número.

                    1. Haz clic en el botón *+*.
                    2. Elige *Iniciar chat*.
                    3. Introduce un correo o teléfono.

                    Si aún no usan Expensify, se les invitará automáticamente.

                    Cada chat también se convierte en un correo o mensaje de texto al que pueden responder directamente.
                `),
            },
            splitExpenseTask: {
                title: 'Divide un gasto',
                description: Str.dedent(`
                    *Divide gastos* con una o más personas.

                    1. Haz clic en el botón *+*.
                    2. Elige *Iniciar chat*.
                    3. Introduce correos o teléfonos.
                    4. Haz clic en el botón gris *+* en el chat > *Dividir gasto*.
                    5. Crea el gasto seleccionando *Manual*, *Escanear* o *Distancia*.

                    Puedes añadir más detalles si quieres, o simplemente enviarlo. ¡Vamos a que te reembolsen!
                `),
            },
            reviewWorkspaceSettingsTask: {
                title: ({workspaceSettingsLink}) => `Revisa tu [configuración del espacio de trabajo](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        Aquí te mostramos cómo revisar y actualizar la configuración de tu espacio de trabajo:
                        1. Haz clic en Espacios de trabajo.
                        2. Selecciona tu espacio de trabajo.
                        3. Revisa y actualiza tu configuración.
                        [Ir a tu espacio de trabajo.](${workspaceSettingsLink})
                    `),
            },
            createReportTask: {
                title: 'Crea tu primer informe',
                description: Str.dedent(`
                    Así es como puedes crear un informe:

                    1. Haz clic en el botón *+*.
                    2. Elige *Crear informe*.
                    3. Haz clic en *Añadir gasto*.
                    4. Añade tu primer gasto.

                    ¡Y listo!
                `),
            },
            addWorkEmailTask: {
                title: 'Añade tu correo electrónico del trabajo',
                description: ({workEmailLink = ''}) =>
                    Str.dedent(`
                        1. Abre [Añadir correo electrónico del trabajo](${workEmailLink}).
                        2. Introduce la dirección de correo electrónico de tu empresa.
                        3. Introduce el código que te enviamos por correo electrónico.
                        4. Elige un espacio de trabajo al que unirte o haz clic en *Pedir unirse* para enviar una solicitud a la persona propietaria del espacio de trabajo.
                    `),
            },
            validateEmailTask: {
                title: 'Valida tu correo electrónico',
                description: ({validateEmailLink = '', workEmail = ''}) =>
                    Str.dedent(`
                        1. Abre [Valida tu cuenta](${validateEmailLink}).
                        2. Introduce el código que enviamos a ${workEmail}.
                        3. Elige un espacio de trabajo al que unirte o haz clic en *Pedir unirse* para enviar una solicitud a la persona propietaria del espacio de trabajo.
                    `),
            },
            joinWorkspaceTask: {
                title: 'Únete al espacio de trabajo de tu empresa',
                description: ({joinWorkspaceLink = ''}) =>
                    Str.dedent(`
                        1. Abre [Unirte a un espacio de trabajo](${joinWorkspaceLink}).
                        2. Busca a tu equipo en la lista. Cada uno muestra a su propietario y cuántas personas hay en él, empezando por el más grande. Haz clic en *Mostrar más* si no ves el tuyo.
                        3. Haz clic en *Unirte ahora* o en *Pedir unirse* si necesita aprobación de un administrador.
                    `),
            },
        },
        testDrive: {
            name: ({testDriveURL}) => (testDriveURL ? `Haz una [prueba](${testDriveURL})` : 'Haz una prueba'),
            embeddedDemoIframeTitle: 'Prueba',
        },
        messages: {
            onboardingEmployerOrSubmitMessage: 'Que te reembolsen es tan fácil como enviar un mensaje. Repasemos lo básico.',
            onboardingPersonalSpendMessage: 'Aquí tienes cómo organizar tus gastos en unos pocos clics.',
            onboardingManageTeamMessage: ({isOnboardingFlow = false}: {isOnboardingFlow?: boolean}) =>
                isOnboardingFlow
                    ? Str.dedent(`
                        # ¡Tu prueba gratuita ha comenzado! Vamos a configurarte.
                        👋 Hola, soy tu ejecutivo de cuenta de Expensify. Ya he creado un espacio de trabajo para ayudarte a gestionar los recibos y gastos de tu equipo. Para aprovechar al máximo tu prueba gratuita de 30 días, solo sigue los pasos de configuración restantes a continuación.
                    `)
                    : Str.dedent(`
                        # ¡Tu prueba gratuita ha comenzado! Vamos a configurarte.
                        👋 Hola, soy tu ejecutivo de cuenta de Expensify. Ahora que has creado un espacio de trabajo, aprovecha al máximo tus 30 días de prueba gratuita siguiendo los pasos a continuación.
                    `),
            onboardingTrackWorkspaceMessage: 'Para aprovechar al máximo tu prueba gratuita de 30 días, sigue los pasos restantes que aparecen a continuación:',
            onboardingChatSplitMessage: 'Dividir cuentas con amigos es tan fácil como enviar un mensaje. Así se hace.',
            onboardingAdminMessage: 'Aprende a gestionar el espacio de tu equipo como administrador y enviar tus propios gastos.',
            onboardingTestDriveReceiverMessage: '*¡Tienes 3 meses gratis! Empieza abajo.*',
            onboardingJoinWorkspaceAddWorkEmailMessage:
                'Como estás intentando unirte al espacio de trabajo de tu empresa, no he creado uno para ti. Añade tu correo electrónico del trabajo y comprobaré a qué espacios de trabajo de tu empresa puedes unirte.',
            onboardingJoinWorkspaceValidateEmailMessage: ({companyDomain = ''}: {companyDomain?: string}) =>
                `Como quieres unirte al espacio de trabajo de tu empresa, no he creado uno para ti. Verifica tu correo electrónico y revisaré a qué espacios de trabajo en ${companyDomain} puedes unirte.`,
            onboardingJoinWorkspaceMessage: ({companyDomain = '', joinWorkspaceLink = ''}: {companyDomain?: string; joinWorkspaceLink?: string}) =>
                `Como quieres unirte al espacio de trabajo de tu empresa, no he creado uno para ti. Tu equipo en ${companyDomain} ya está en Expensify. [Echa un vistazo a los espacios de trabajo a los que puedes unirte.](${joinWorkspaceLink})`,
            onboardingJoinWorkspaceEmptyMessage:
                'Parece que tu empresa no tiene ningún espacio de trabajo al que puedas unirte. Por favor, ponte en contacto con tu administrador y pídele que te invite a su espacio de trabajo.',
        },
        workspace: {
            title: 'Mantente organizado con un espacio de trabajo',
            subtitle: 'Desbloquea herramientas potentes para simplificar la gestión de tus gastos, todo en un solo lugar. Con un espacio de trabajo, puedes:',
            explanationModal: {
                descriptionOne: 'Organiza recibos',
                descriptionTwo: 'Clasifica y etiqueta gastos',
                descriptionThree: 'Crea y comparte informes',
            },
            price: (price?: string) => `Pruébalo gratis durante 30 días y luego mejora por solo <strong>${price ?? '$5'}/usuario/mes</strong>.`,
            createWorkspace: 'Crear espacio de trabajo',
        },
        confirmWorkspace: {
            title: 'Confirmar espacio de trabajo',
            subtitle: 'Crea un espacio de trabajo para organizar recibos, reembolsar gastos, gestionar viajes, crear informes y más, todo a la velocidad del chat.',
        },
        inviteMembers: {
            title: 'Invita a miembros',
            subtitle: 'Añade a tu equipo o invita a tu contador. ¡Cuantos más, mejor!',
        },
        workEmail2FAError: 'Este inicio de sesión corresponde a una cuenta existente con la autenticación de dos factores (2FA) habilitada.',
        singleSignOnError: 'Este inicio de sesión es una cuenta existente con SSO/SAML habilitado.',
    },
    featureTraining: {
        doNotShowAgain: 'No muestres esto otra vez',
    },
    personalDetails: {
        error: {
            cannotContainSpecialCharacters: 'El nombre no puede contener caracteres especiales',
            containsReservedWord: 'El nombre no puede contener las palabras Expensify o Concierge',
            hasInvalidCharacter: 'El nombre no puede contener una coma o un punto y coma',
            requiredFirstName: 'El nombre no puede estar vacío',
        },
    },
    privatePersonalDetails: {
        enterLegalName: '¿Cuál es tu nombre legal?',
        enterDateOfBirth: '¿Cuál es tu fecha de nacimiento?',
        enterAddress: '¿Cuál es tu dirección?',
        enterPhoneNumber: '¿Cuál es tu número de teléfono?',
        personalDetails: 'Datos personales',
        privateDataMessage: 'Estos detalles se utilizan para viajes y pagos. Nunca se mostrarán en tu perfil público.',
        basicDetails: 'Datos básicos',
        legalName: 'Nombre completo',
        legalFirstName: 'Nombre legal',
        legalLastName: 'Apellidos legales',
        address: 'Dirección particular',
        commuterExclusionsHint: ({workspaceName}: {workspaceName: string}) => `${workspaceName} usa esta dirección para las exclusiones de desplazamientos al trabajo.`,
        error: {
            dateShouldBeBefore: (dateString) => `La fecha debe ser anterior a ${dateString}`,
            dateShouldBeAfter: (dateString) => `La fecha debe ser posterior a ${dateString}`,
            incorrectZipFormat: (zipFormat) => `Formato de código postal incorrecto.${zipFormat ? ` Formato aceptable: ${zipFormat}` : ''}`,
            cannotIncludeCommaOrSemicolon: 'El nombre no puede contener una coma o un punto y coma',
            invalidPhoneNumber: `Asegúrese de que el número de teléfono sean válidos (p. ej. ${CONST.EXAMPLE_PHONE_NUMBER})`,
        },
    },
    resendValidationForm: {
        linkHasBeenResent: 'El enlace se ha reenviado',
        weSentYouSecuritySignInLink: (login: string, loginType: string) =>
            `He enviado un enlace de inicio de sesión seguro a ${login}. Por favor, revisa tu ${loginType} para iniciar sesión.`,
        resendLink: 'Reenviar enlace',
    },
    unlinkLoginForm: {
        toValidateLogin: (primaryLogin: string, secondaryLogin: string) =>
            `Para validar ${secondaryLogin}, vuelve a enviar el código de seguridad desde la Configuración de cuenta de ${primaryLogin}.`,
        noLongerHaveAccess: (primaryLogin) => `Si ya no tienes acceso a ${primaryLogin} por favor, desvincula las cuentas.`,
        unlink: 'Desvincular',
        linkSent: '¡Enlace enviado!',
        successfullyUnlinkedLogin: '¡Nombre de usuario secundario desvinculado correctamente!',
    },
    emailDeliveryFailurePage: {
        ourEmailProvider: (login) =>
            `Nuestro proveedor de correo electrónico ha suspendido temporalmente los correos electrónicos a ${login} debido a problemas de entrega. Para desbloquear el inicio de sesión, sigue estos pasos:`,
        confirmThat: (login) =>
            `<strong>Confirma que ${login} está escrito correctamente y que es una dirección de correo electrónico real que puede recibir correos.</strong> Los alias de correo electrónico como "expenses@domain.com" deben tener acceso a tu propia bandeja de entrada de correo electrónico para que sea un inicio de sesión válido de Expensify.`,
        ensureYourEmailClient: `<strong>Asegúrese de que tu cliente de correo electrónico permita correos electrónicos de expensify.com.</strong> Puedes encontrar instrucciones sobre cómo completar este paso <a href="${CONST.SET_NOTIFICATION_LINK}">here</a>, pero es posible que necesites que el departamento de informática te ayude a configurar los ajustes de correo electrónico.`,
        onceTheAbove: `Una vez completados los pasos anteriores, ponte en contacto con <a href="mailto:${CONST.EMAIL.CONCIERGE}">${CONST.EMAIL.CONCIERGE}</a> para desbloquear el inicio de sesión.`,
    },
    smsDeliveryFailurePage: {
        smsDeliveryFailureMessage: (login) => `No hemos podido entregar mensajes SMS a ${login}, así que lo hemos suspendido temporalmente. Por favor, intenta validar tu número:`,
        validationSuccess: '¡Tu número ha sido validado! Haz clic abajo para enviar un nuevo código de seguridad para iniciar sesión.',
        validationFailed: ({timeText}: {timeText: string}) =>
            timeText ? `¡Un momento! Debes esperar ${timeText} antes de intentar validar tu número nuevamente.` : 'Por favor, espera un momento antes de intentarlo de nuevo.',
    },
    welcomeSignUpForm: {
        join: 'Unirse',
        smsConsentIntro: 'Al proporcionar mi número de teléfono:',
        transactionalSMSConsent: 'Acepto recibir alertas transaccionales de mi cuenta de Expensify.',
        marketingSMSConsent: 'Acepto recibir mensajes de texto de marketing de Expensify.',
        termsWithSMSRates: `<muted-text-xs>Al iniciar sesión, estás accediendo a los <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Términos de Servicio</a> y <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacidad</a>. Pueden aplicarse tarifas estándar de mensajes y datos. La frecuencia de los mensajes varía. Responde HELP para obtener ayuda. Responde STOP para darte de baja.</muted-text-xs>`,
    },
    detailsPage: {
        localTime: 'Hora local',
    },
    newChatPage: {
        startGroup: 'Crear grupo',
        addToGroup: 'Añadir al grupo',
        addUserToGroup: (username: string) => `Añadir ${username} al grupo`,
    },
    yearPickerPage: {
        year: 'Año',
        selectYear: 'Por favor, selecciona un año',
    },
    monthPickerPage: {
        month: 'Mes',
        selectMonth: 'Por favor, selecciona un mes',
    },
    notFound: {
        chatYouLookingForCannotBeFound: 'El chat que estás buscando no se pudo encontrar.',
        getMeOutOfHere: 'Sácame de aquí',
        iouReportNotFound: 'Los detalles del pago que estás buscando no se pudieron encontrar.',
        notHere: 'Hmm… no está aquí',
        pageNotFound: 'Ups, no deberías estar aquí',
        noAccess: 'Es posible que este chat o gasto haya sido eliminado o que no tengas acceso a él. \n\nPara cualquier consulta, contáctanos a través de concierge@expensify.com',
        goBackHome: 'Volver a la página principal',
        commentYouLookingForCannotBeFound: 'No se puede encontrar el comentario que estás buscando. Vuelve al chat',
        contactConcierge: 'Para cualquier consulta, contáctanos a través de concierge@expensify.com',
        goToChatInstead: 'Ve al chat en su lugar.',
    },
    errorPage: {
        title: ({isBreakLine}) => `Ups... ${isBreakLine ? '\n' : ''}Algo no ha ido bien`,
        subtitle: 'No se ha podido completar la acción. Por favor, inténtalo más tarde.',
        wrongTypeSubtitle: 'Esa búsqueda no es válida. Intenta ajustar tus criterios de búsqueda.',
    },
    statusPage: {
        status: 'Estado',
        statusExplanation: 'Configura tu estado con un emoji y un mensaje opcional.',
        today: 'Hoy',
        clearStatus: 'Borrar estado',
        save: 'Guardar',
        message: 'Mensaje',
        timePeriods: {
            never: 'Nunca',
            thirtyMinutes: '30 minutos',
            oneHour: '1 hora',
            afterToday: 'Hoy',
            afterWeek: 'Una semana',
            custom: 'Personalizado',
        },
        untilTomorrow: 'Hasta mañana',
        untilTime: (time) => {
            if (CONST.REGEX.TIME_STARTS_01.test(time)) {
                return `Hasta la ${time}`;
            }
            if (CONST.REGEX.TIME_FORMAT.test(time)) {
                return `Hasta las ${time}`;
            }
            if (CONST.REGEX.DATE_TIME_FORMAT.test(time)) {
                return `Hasta el día ${time}`;
            }
            return `Hasta ${time}`;
        },
        date: 'Fecha',
        time: 'Hora',
        clearAfter: 'Borrar después',
        whenClearStatus: '¿Cuándo deberíamos borrar tu estado?',
        setVacationDelegate: 'Configura un delegado de vacaciones para aprobar informes en tu nombre mientras estás fuera de la oficina.',
        cannotSetVacationDelegate: `No puedes establecer un delegado de vacaciones porque actualmente eres el delegado de los siguientes miembros:`,
        addVacationDelegate: 'Agregar delegado de vacaciones',
        vacationDelegateError: 'Hubo un error al actualizar tu delegado de vacaciones.',
        asVacationDelegate: (managerName) => `como delegado de vacaciones de ${managerName}`,
        toAsVacationDelegate: (submittedToName, vacationDelegateName) => `a ${submittedToName} como delegado de vacaciones de ${vacationDelegateName}`,
        vacationDelegate: {
            notAMemberAdminsWillBeAsked: (delegate) =>
                `<strong>${delegate}</strong> no es miembro de los siguientes espacios de trabajo. Se pedirá a los administradores de los espacios de trabajo que no gestiona que lo agreguen.`,
            notAMemberInviteThemNow: (delegate) => `<strong>${delegate}</strong> no es miembro de los siguientes espacios de trabajo. ¿Desea invitarlo ahora?`,
            notAMemberMixed: (delegate) =>
                `<strong>${delegate}</strong> no es miembro de los siguientes espacios de trabajo. Se pedirá a los administradores de los espacios de trabajo que no gestiona que lo agreguen. ¿Desea invitarlo ahora a los espacios de trabajo en los que es administrador?`,
            youAreAMemberOf: 'Usted es miembro de estos espacios de trabajo:',
            youAreAnAdminOf: 'Usted es administrador de estos espacios de trabajo:',
            chooseDelegate: 'Elegir delegado',
            clearAfterRecommended: 'Borrar después de (recomendado)',
            willClearOn: (date: string) => `El delegado de vacaciones se eliminará el ${date}`,
            until: (date: string) => `Hasta el ${date}`,
            removeDelegate: 'Eliminar delegado de vacaciones',
            unsupportedTimezone: 'No se puede establecer una fecha de borrado porque no se reconoce la zona horaria del perfil. Actualiza la zona horaria en Perfil e inténtalo de nuevo.',
            unsupportedMemberTimezone:
                'No se puede establecer una fecha de borrado porque no se reconoce la zona horaria del perfil de este miembro. Pídele que actualice la zona horaria en su Perfil o quita la fecha de borrado.',
        },
    },
    completedStep: (stepLabel: string) => `${stepLabel}, completado`,
    stepCounter: (step, total, text) => {
        let result = `Paso ${step}`;
        if (total) {
            result = `${result} de ${total}`;
        }
        if (text) {
            result = `${result}: ${text}`;
        }
        return result;
    },
    bankAccount: {
        bankInfo: 'Información bancaria',
        confirmBankInfo: 'Confirmar información bancaria',
        manuallyAdd: '¿Cuáles son los detalles de tu cuenta bancaria comercial?',
        letsDoubleCheck: 'Verifiquemos que todo esté correcto.',
        accountEnding: 'Cuenta terminada en',
        thisBankAccount: 'Esta cuenta bancaria se utilizará para pagos comerciales en tu espacio de trabajo',
        accountNumber: 'Número de cuenta',
        routingNumber: 'Número de ruta',
        chooseAnAccountBelow: 'Elige una cuenta a continuación',
        addBankAccount: 'Añadir cuenta bancaria',
        chooseAnAccount: 'Elige una cuenta',
        connectOnlineWithPlaid: 'Inicia sesión en tu banco',
        connectManually: 'Conectar manualmente',
        desktopConnection: 'Para conectarse con Chase, Wells Fargo, Capital One o Bank of America, haz clic aquí para completar este proceso en un navegador.',
        yourDataIsSecure: 'Tus datos están seguros',
        toGetStarted: 'Conecta una cuenta bancaria para reembolsar gastos, emitir Tarjetas Expensify, y cobrar y pagar facturas todo desde un mismo lugar.',
        plaidBodyCopy: 'Ofrezca a sus empleados una forma más sencilla de pagar - y recuperar - los gastos de la empresa.',
        checkHelpLine: 'Tus números de ruta y de cuenta se pueden encontrar en un cheque de la cuenta bancaria.',
        bankAccountPurposeTitle: '¿Qué quieres hacer con tu cuenta bancaria?',
        getReimbursed: 'Recibir un reembolso',
        getReimbursedDescription: 'Por tu empleador u otras personas',
        makePayments: 'Realiza pagos empresariales',
        makePaymentsDescription: 'Pagar gastos o emitir Tarjetas Expensify',
        hasPhoneLoginError: (contactMethodRoute) =>
            `Para añadir una cuenta bancaria verificada, <a href="${contactMethodRoute}">asegúrate de que tu nombre de usuario principal sea un correo electrónico válido</a> y vuelve a intentarlo. Puedes añadir tu número de teléfono como nombre de usuario secundario.`,
        hasBeenThrottledError: 'Se ha producido un error al intentar añadir tu cuenta bancaria. Por favor, espera unos minutos e inténtalo de nuevo.',
        hasCurrencyError: (workspaceRoute) =>
            `¡Ups! Parece que la moneda de tu espacio de trabajo no está configurada en USD. Para continuar, ve a <a href="${workspaceRoute}">la configuración del área de trabajo</a>, configúrala en USD e inténtalo nuevamente.`,
        bbaAdded: '¡Cuenta bancaria empresarial agregada!',
        bbaAddedDescription: 'Está lista para ser utilizada en pagos.',
        lockedBankAccount: 'Cuenta bancaria bloqueada',
        unlockBankAccount: 'Desbloquear cuenta bancaria',
        youCantPayThis: `No puedes pagar este informe porque tienes una <a href="${CONST.UNLOCK_BANK_ACCOUNT_HELP_URL}">cuenta bancaria bloqueada</a>. Haz clic abajo y Concierge te ayudará con los próximos pasos para desbloquearla.`,
        htmlUnlockMessage: (maskedAccountNumber: string) =>
            `<h1>Cuenta Bancaria de Expensify ${maskedAccountNumber}</h1><p>Gracias por enviar una solicitud para desbloquear tu cuenta bancaria. Las solicitudes de retiro pueden ser rechazadas por fondos insuficientes o si la cuenta bancaria no ha sido habilitada para débito directo. Revisaremos tu caso y nos comunicaremos contigo si necesitamos algo más para resolver el problema.</p>`,
        textUnlockMessage: (maskedAccountNumber: string) =>
            `Cuenta Bancaria de Expensify ${maskedAccountNumber}\nGracias por enviar una solicitud para desbloquear tu cuenta bancaria. Las solicitudes de retiro pueden ser rechazadas por fondos insuficientes o si la cuenta bancaria no ha sido habilitada para débito directo. Revisaremos tu caso y nos comunicaremos contigo si necesitamos algo más para resolver el problema.`,
        error: {
            youNeedToSelectAnOption: 'Debes seleccionar una opción para continuar',
            noBankAccountAvailable: 'Lo sentimos, no hay ninguna cuenta bancaria disponible',
            noBankAccountSelected: 'Por favor, elige una cuenta bancaria',
            taxID: 'Por favor, introduce un número de identificación fiscal válido',
            website: 'Por favor, introduce un sitio web válido',
            zipCode: `Formato de código postal incorrecto. Formato aceptable: ${COMMON_CONST.COUNTRY_ZIP_REGEX_DATA.US.samples}.`,
            phoneNumber: 'Por favor, introduce un teléfono válido',
            email: 'Por favor, introduce una dirección de correo electrónico válida',
            companyName: 'Por favor, introduce un nombre comercial legal válido',
            addressCity: 'Por favor, introduce una ciudad válida',
            addressStreet: 'Por favor, introduce una dirección válida que no sea un apartado postal',
            physicalAddressRequired: 'Se requiere una dirección física. No se aceptan apartados postales ni buzones de correo.',
            addressState: 'Por favor, selecciona un estado',
            incorporationDateFuture: 'La fecha de incorporación no puede ser futura',
            incorporationState: 'Por favor, selecciona una estado válido',
            industryCode: 'Por favor, introduce un código de clasificación de industria válido',
            restrictedBusiness: 'Por favor, confirma que la empresa no está en la lista de negocios restringidos',
            routingNumber: 'Por favor, introduce un número de ruta válido',
            accountNumber: 'Por favor, introduce un número de cuenta válido',
            routingAndAccountNumberCannotBeSame: 'Los números de ruta y de cuenta no pueden ser iguales',
            companyType: 'Por favor, selecciona un tipo de compañía válido',
            tooManyAttempts:
                'Debido al gran número de intentos de inicio de sesión, esta opción ha sido desactivada temporalmente durante 24 horas. Por favor, inténtalo de nuevo más tarde.',
            address: 'Por favor, introduce una dirección válida',
            dob: 'Por favor, selecciona una fecha de nacimiento válida',
            age: 'Debe ser mayor de 18 años',
            ssnLast4: 'Por favor, introduce los últimos 4 dígitos del número de seguridad social',
            firstName: 'Por favor, introduce el nombre',
            lastName: 'Por favor, introduce los apellidos',
            noDefaultDepositAccountOrDebitCardAvailable: 'Por favor, añade una cuenta bancaria para depósitos o una tarjeta de débito',
            validationAmounts: 'Los importes de validación que introduciste son incorrectos. Por favor, comprueba tu cuenta bancaria e inténtalo de nuevo.',
            ownershipPercentage: 'Por favor, ingrese un número de porcentaje válido',
            deletePaymentBankAccount:
                'Esta cuenta bancaria no se puede eliminar porque se utiliza para pagos con la tarjeta Expensify. Si aún deseas eliminar esta cuenta, por favor contacta con Concierge.',
            sameDepositAndWithdrawalAccount: 'Las cuentas de depósito y retiro son las mismas.',
            bsbNumber: 'Por favor, introduce un BSB válido, como 123-456',
        },
        unlockAlreadyRequestedTitle: 'Solicitud ya enviada',
        unlockAlreadyRequestedDescription: 'Tu solicitud para desbloquear esta cuenta bancaria ya ha sido enviada. Concierge se pondrá en contacto contigo si se necesita algo más.',
        bsbNumber: 'BSB',
    },
    listField: {
        editItem: ({name}: {name: string}) => `Editar ${name}`,
        removeItem: ({name}: {name: string}) => `Eliminar ${name}`,
    },
    dynamicForm: {
        exampleHint: ({example}: {example: string}) => `Ejemplo: ${example}`,
        fileCount: ({count}: {count: number}) => ({
            one: '1 archivo',
            other: `${count} archivos`,
        }),
        error: {
            tooShort: ({minLength}: {minLength: number}) => `Debe tener al menos ${minLength} caracteres`,
            invalidFormat: ({example}: {example?: string}) => (example ? `Formato inválido. Ejemplo: ${example}` : 'Formato inválido'),
            invalidOption: 'Elige una de las opciones disponibles',
            outOfRange: ({min, max}: {min: number; max: number}) => `Introduce un valor entre ${min} y ${max}`,
            tooFewItems: ({min}: {min: number}) => `Añade al menos ${min}`,
            tooManyItems: ({max}: {max: number}) => `Añade como máximo ${max}`,
            itemError: ({item, field, error}: {item: string; field: string; error: string}) => `${item}, ${field}: ${error}`,
        },
        uploadFile: 'Subir archivo',
        selectDocumentToUpload: 'Selecciona el documento que quieres subir',
        addItem: ({item}: {item: string}) => `Añadir ${item}`,
        removeItemTitle: ({item}: {item: string}) => `¿Eliminar ${item}?`,
        removeItemPrompt: ({name}: {name: string}) => `¿Seguro que quieres eliminar a ${name}?`,
        maskedValueLabel: ({label, ending}: {label: string; ending: string}) => `${label} que termina en ${ending}`,
        numberedItem: ({item, number}: {item: string; number: number}) => `${item} ${number}`,
        questionsChanged: 'Las preguntas de esta página han cambiado',
        onFile: 'En archivo',
        continueOffline: {
            title: 'No puedes continuar sin conexión',
            prompt: 'Se necesita una conexión a internet para completar este formulario. No te preocupes, guardaremos tu progreso y podrás continuar cuando vuelvas a estar en línea.',
            saveForLater: 'Guardar y completar más tarde',
            progressSaved: 'Tu progreso se ha guardado',
            promptWithSensitiveAnswers:
                'Se necesita conexión a internet para completar este formulario. Guardaremos tu progreso para que puedas continuar cuando vuelvas a estar en línea. Por seguridad, los datos sensibles no se guardan y tendrás que introducirlos de nuevo.',
        },
    },
    addPersonalBankAccount: {
        swiftBicFormatError: 'El SWIFT/BIC debe tener 8 u 11 caracteres, con 6 letras seguidas de 2 o 5 letras o números.',
        countrySelectionStepHeader: '¿Dónde está ubicada tu cuenta bancaria?',
        accountDetailsStepHeader: '¿Cuáles son los detalles de tu cuenta?',
        accountTypeStepHeader: '¿Qué tipo de cuenta es esta?',
        bankInformationStepHeader: '¿Cuáles son los detalles de tu banco?',
        accountHolderInformationStepHeader: '¿Cuáles son los detalles del titular de la cuenta?',
        howDoWeProtectYourData: '¿Cómo protegemos tus datos?',
        notices: {
            katakanaName:
                'Introduce tu nombre exactamente como aparece en tu cuenta bancaria japonesa. Normalmente está escrito en カタカナ (katakana). Si no coincide, tu pago podría retrasarse o rechazarse.',
            alipayRecipients: 'Solo se puede pagar a destinatarios de China continental, Hong Kong o Macao a través de Alipay.',
            alipayLimits:
                'Alipay puede recibir hasta 50.000 CNY por pago y entre 300.000 y 600.000 CNY al año. También pueden aplicarse límites mensuales en el número de pagos, dependiendo del propósito del pago.',
            malaysianNonResidentLimit:
                'Las personas no residentes con una cuenta bancaria en Malasia solo pueden recibir 10.000 ringgit malasios al día. Un pago que supere este límite puede llevar a que tu banco cierre tu cuenta.',
        },
        currencyHeader: '¿Cuál es la moneda de tu cuenta bancaria?',
        confirmationStepHeader: 'Verifica tu información.',
        confirmationStepSubHeader: 'Verifica dos veces los detalles a continuación y marca la casilla de términos para confirmar.',
        toGetStarted: 'Agrega una cuenta bancaria personal para recibir reembolsos, pagar facturas o habilitar la Cartera de Expensify.',
        updatePersonalInfo: 'Actualizar cuenta bancaria',
        updatePersonalInfoFailure: 'No se pudo actualizar la información de la cuenta bancaria. Por favor, inténtalo de nuevo más tarde.',
        updateSuccessTitle: '¡Cuenta bancaria actualizada!',
        updateSuccessHeader: 'Cuenta bancaria actualizada',
        updateSuccessMessage: 'Enhorabuena, tu cuenta bancaria está configurada y lista para recibir reembolsos.',
        bankDetails: 'Datos bancarios',
        accountHolderDetails: 'Detalles del titular de la cuenta',
        nameCheckMismatch: (nameOnAccount: string) => `Esto no coincide con el nombre de la cuenta: ${nameOnAccount}. Corrígelo o confirma de nuevo para usar estos datos de todos modos.`,
        nameCheckUnmatched: 'No hemos podido vincular esto a la cuenta. Compruébalo o confirma de nuevo para usar igualmente estos datos.',
    },
    addPersonalBankAccountPage: {
        enterPassword: 'Escribe tu contraseña de Expensify',
        alreadyAdded: 'Esta cuenta ya ha sido añadida.',
        chooseAccountLabel: 'Cuenta',
        successTitle: '¡Cuenta bancaria personal añadida!',
        successMessage: 'Enhorabuena, tu cuenta bancaria está lista para recibir reembolsos.',
        bankAccountAddedTitle: '¡Cuenta bancaria añadida!',
        bankAccountAddedMessage: 'Enhorabuena, tu cuenta bancaria personal está configurada y lista para recibir reembolsos.',
    },
    attachmentView: {
        unknownFilename: 'Archivo desconocido',
        passwordRequired: 'Por favor, introduce tu contraseña',
        passwordIncorrect: 'Contraseña incorrecta. Por favor, inténtalo de nuevo.',
        failedToLoadPDF: 'Se ha producido un error al intentar cargar el PDF',
        pdfPasswordForm: {
            title: 'PDF protegido con contraseña',
            infoText: 'Este PDF esta protegido con contraseña.',
            beforeLinkText: 'Por favor',
            linkText: 'introduce la contraseña',
            afterLinkText: 'para verlo.',
            formLabel: 'Ver PDF',
        },
        attachmentNotFound: 'Archivo adjunto no encontrado',
        loadTimedOut: 'Esta imagen está tardando demasiado en cargarse.',
        retry: 'Reintentar',
    },
    messages: {
        errorMessageInvalidPhone: `Por favor, introduce un número de teléfono válido sin paréntesis o guiones. Si reside fuera de Estados Unidos, por favor incluye el prefijo internacional (p. ej. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
        errorMessageInvalidEmail: 'Correo electrónico inválido',
        userIsAlreadyMember: (login, name) => `${login} ya es miembro de ${name}`,
        userIsAlreadyAnAdmin: (login, name) => `${login} ya es administrador de ${name}`,
    },
    onfidoStep: {
        acceptTerms: 'Al continuar con la solicitud para activar tu Billetera Expensify, confirma que ha leído, comprende y acepta ',
        facialScan: 'Política y lanzamiento de la exploración facial de Onfido',
        onfidoLinks: (onfidoTitle: string) =>
            `<muted-text-micro>${onfidoTitle} <a href='${CONST.ONFIDO_FACIAL_SCAN_POLICY_URL}'>Política y lanzamiento de la exploración facial de Onfido</a>, <a href='${CONST.ONFIDO_PRIVACY_POLICY_URL}'>Privacidad</a> y <a href='${CONST.ONFIDO_TERMS_OF_SERVICE_URL}'>Términos de Servicio</a>.</muted-text-micro>`,
        verifyIdentity: 'Verificar identidad',
        letsVerifyIdentity: '¡Vamos a verificar tu identidad!',
        butFirst: 'Pero primero, lo aburrido. Lee la jerga legal en el siguiente paso y haz clic en "Aceptar" cuando estés listo.',
        genericError: 'Se ha producido un error al procesar este paso. Inténtalo de nuevo.',
        cameraPermissionsNotGranted: 'Permiso para acceder a la cámara',
        cameraRequestMessage: 'Necesitamos acceso a tu cámara para completar la verificación de tu cuenta de banco. Por favor habilita los permisos en Configuración > New Expensify.',
        microphonePermissionsNotGranted: 'Permiso para acceder al micrófono',
        microphoneRequestMessage: 'Necesitamos acceso a tu micrófono para completar la verificación de tu cuenta de banco. Por favor habilita los permisos en Configuración > New Expensify.',
        originalDocumentNeeded: 'Por favor, sube una imagen original de tu identificación en lugar de una captura de pantalla o imagen escaneada.',
        documentNeedsBetterQuality:
            'Parece que tu identificación esta dañado o le faltan características de seguridad. Por favor, sube una imagen de tu documento sin daños y que se vea completamente.',
        imageNeedsBetterQuality: 'Hay un problema con la calidad de la imagen de tu identificación. Por favor, sube una nueva imagen donde el identificación se vea con claridad.',
        selfieIssue: 'Hay un problema con tu selfie/video. Por favor, sube un nuevo selfie/video grabado en el momento',
        selfieNotMatching: 'Tu selfie/video no concuerda con tu identificación. Por favor, sube un nuevo selfie/video donde se vea tu cara con claridad.',
        selfieNotLive: 'Tu selfie/video no parece ser un selfie/video en vivo. Por favor, sube un selfie/video a tiempo real.',
    },
    additionalDetailsStep: {
        headerTitle: 'Detalles adicionales',
        helpText: 'Necesitamos confirmar la siguiente información antes de que puedas enviar y recibir dinero desde tu billetera.',
        helpTextIdologyQuestions: 'Tenemos que preguntarte unas preguntas más para terminar de verificar tu identidad',
        helpLink: 'Obtén más información sobre por qué necesitamos esto.',
        legalFirstNameLabel: 'Primer nombre legal',
        legalMiddleNameLabel: 'Segundo nombre legal',
        legalLastNameLabel: 'Apellidos legales',
        selectAnswer: 'Selecciona una respuesta',
        ssnFull9Error: 'Por favor, introduce los 9 dígitos de un número de seguridad social válido',
        needSSNFull9: 'Estamos teniendo problemas para verificar tu número de seguridad social. Introduce los 9 dígitos del número de seguridad social.',
        weCouldNotVerify: 'No se pudo verificar',
        pleaseFixIt: 'Corrige esta información antes de continuar.',
        failedKYCMessage: ({conciergeEmail}) =>
            `No se ha podido verificar correctamente tu identidad. Vuelve a intentarlo más tarde o comunícate con <a href="mailto:${conciergeEmail}">${conciergeEmail}</a> si tienes alguna pregunta.`,
    },
    termsStep: {
        headerTitle: 'Condiciones y tarifas',
        headerTitleRefactor: 'Tarifas y condiciones',
        haveReadAndAgreePlain: 'He leído y acepto recibir divulgaciones electrónicas.',
        haveReadAndAgree: `He leído y acepto recibir <a href="${CONST.ELECTRONIC_DISCLOSURES_URL}">divulgaciones electrónicas</a>.`,
        agreeToThePlain: 'Estoy de acuerdo con el Privacidad y Acuerdo de la billetera.',
        agreeToThe: (walletAgreementUrl) =>
            `Estoy de acuerdo con el <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacidad</a> y <a href="${walletAgreementUrl}">Acuerdo de la billetera</a>.`,
        enablePayments: 'Habilitar pagos',
        monthlyFee: 'Cuota mensual',
        inactivity: 'Inactividad',
        noOverdraftOrCredit: 'Sin función de sobregiro/crédito',
        electronicFundsWithdrawal: 'Retiro electrónico de fondos',
        standard: 'Estándar',
        reviewTheFees: 'Echa un vistazo a algunas de las tarifas.',
        checkTheBoxes: 'Por favor, marca las siguientes casillas.',
        agreeToTerms: 'Debes aceptar los términos y condiciones para continuar.',
        shortTermsForm: {
            expensifyPaymentsAccount: (walletProgram) => `La Billetera Expensify es emitida por ${walletProgram}.`,
            perPurchase: 'Por compra',
            atmWithdrawal: 'Retiro en cajeros automáticos',
            cashReload: 'Recarga de efectivo',
            inNetwork: 'en la red',
            outOfNetwork: 'fuera de la red',
            atmBalanceInquiry: 'Consulta de saldo en cajeros automáticos (dentro o fuera de la red)',
            customerService: 'Servicio al cliente (agente automatizado o en vivo)',
            inactivityAfterTwelveMonths: 'Inactividad (después de 12 meses sin transacciones)',
            weChargeOneFee: 'Cobramos otro tipo de tarifa. Es:',
            fdicInsurance: 'Tus fondos pueden acogerse al seguro de la FDIC.',
            generalInfo: `Para obtener información general sobre cuentas de prepago, visite <a href="${CONST.CFPB_PREPAID_URL}">${CONST.TERMS.CFPB_PREPAID}</a>.`,
            conditionsDetails: `Encuentra detalles y condiciones para todas las tarifas y servicios visitando <a href="${CONST.FEES_URL}">${CONST.FEES_URL}</a> o llamando al +1 833-400-0904.`,
            electronicFundsWithdrawalInstant: 'Retiro electrónico de fondos (instantáneo)',
            electronicFundsInstantFeeMin: (amount) => `(mínimo ${amount})`,
        },
        longTermsForm: {
            listOfAllFees: 'Una lista de todas las tarifas de la Billetera Expensify',
            typeOfFeeHeader: 'Todas las tarifas',
            feeAmountHeader: 'Cantidad',
            moreDetailsHeader: 'Descripción',
            openingAccountTitle: 'Abrir una cuenta',
            openingAccountDetails: 'No hay tarifa para abrir una cuenta.',
            monthlyFeeDetails: 'No hay tarifa mensual.',
            customerServiceTitle: 'Servicio al cliente',
            customerServiceDetails: 'No hay tarifas de servicio al cliente.',
            inactivityDetails: 'No hay tarifa de inactividad.',
            sendingFundsTitle: 'Enviar fondos a otro titular de cuenta',
            sendingFundsDetails: 'No se aplica ningún cargo por enviar fondos a otro titular de cuenta utilizando tu saldo cuenta bancaria o tarjeta de débito',
            electronicFundsStandardDetails:
                "'No hay cargo por transferir fondos desde tu Billetera Expensify a tu cuenta bancaria utilizando la opción estándar. Esta transferencia generalmente se completa en 1-3 días laborables.",
            electronicFundsInstantDetails: (percentage, amount) =>
                Str.dedent(`
                    Hay una tarifa para transferir fondos desde tu Billetera Expensify a la tarjeta de débito vinculada utilizando la opción de transferencia instantánea. Esta transferencia generalmente se completa dentro de varios minutos. La tarifa es el ${percentage}% del importe de la transferencia (con una tarifa mínima de ${amount}).
                `),
            fdicInsuranceBancorp: (amount) =>
                `Tus fondos pueden acogerse al seguro de la FDIC. Tus fondos se mantendrán o serán transferidos a ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}, una institución asegurada por la FDIC.` +
                ` Una vez allí, tus fondos están asegurados hasta ${amount} por la FDIC en caso de que ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK} quiebre, ` +
                `si se cumplen los requisitos específicos del seguro de depósitos y tu tarjeta está registrada. Ver ${CONST.TERMS.FDIC_PREPAID} para más detalles.`,
            contactExpensifyPayments: `Comunícate con ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} llamando al + 1833-400-0904, o por correo electrónico a ${CONST.EMAIL.CONCIERGE} o inicie sesión en ${CONST.NEW_EXPENSIFY_URL}.`,
            generalInformation: `Para obtener información general sobre cuentas de prepago, visite ${CONST.TERMS.CFPB_PREPAID}. Si tienes alguna queja sobre una cuenta de prepago, llama al Consumer Financial Oficina de Protección al 1-855-411-2372 o visita ${CONST.TERMS.CFPB_COMPLAINT}.`,
            printerFriendlyView: 'Ver versión para imprimir',
            automated: 'Automatizado',
            liveAgent: 'Agente en vivo',
            instant: 'Instantáneo',
            electronicFundsInstantFeeMin: (amount) => `Mínimo ${amount}`,
        },
    },
    activateStep: {
        headerTitle: 'Habilitar pagos',
        activatedTitle: '¡Billetera  activada!',
        activatedMessage: 'Felicidades, tu billetera está configurada y lista para hacer pagos.',
        checkBackLaterTitle: 'Un momento...',
        checkBackLaterMessage: 'Todavía estamos revisando tu información. Por favor, vuelve más tarde.',
        continueToPayment: 'Continuar al pago',
        continueToTransfer: 'Continuar a la transferencia',
    },
    companyStep: {
        headerTitle: 'Información de la empresa',
        subtitle: '¡Ya casi estamos! Por motivos de seguridad, necesitamos confirmar la siguiente información:',
        legalBusinessName: 'Nombre comercial legal',
        companyWebsite: 'Página web de la empresa',
        taxIDNumber: 'Número de identificación fiscal',
        taxIDNumberPlaceholder: '9 dígitos',
        companyType: 'Tipo de empresa',
        incorporationDate: 'Fecha de incorporación',
        incorporationState: 'Estado de incorporación',
        industryClassificationCode: 'Código de clasificación industrial',
        confirmCompanyIsNot: 'Confirmo que esta empresa no está en el',
        listOfRestrictedBusinesses: 'lista de negocios restringidos',
        incorporationDatePlaceholder: 'Fecha de inicio (aaaa-mm-dd)',
        incorporationTypes: {
            LLC: 'LLC',
            CORPORATION: 'Corp',
            PARTNERSHIP: 'Sociedad',
            COOPERATIVE: 'Cooperativa',
            SOLE_PROPRIETORSHIP: 'Propietario único',
            OTHER: 'Otra',
        },
        industryClassification: '¿A qué categoría pertenece el negocio?',
        industryClassificationCodePlaceholder: 'Buscar código de clasificación industrial',
    },
    requestorStep: {
        headerTitle: 'Información personal',
        learnMore: 'Más información',
        isMyDataSafe: '¿Están seguros mis datos?',
    },
    personalInfoStep: {
        personalInfo: 'Información Personal',
        enterYourLegalFirstAndLast: '¿Cuál es tu nombre legal?',
        legalFirstName: 'Nombre',
        legalLastName: 'Apellidos',
        legalName: 'Nombre legal',
        legalNameSubtitle: 'Por favor, introduce tu nombre legal completo tal como aparece en tu documento de identidad.',
        enterYourDateOfBirth: '¿Cuál es tu fecha de nacimiento?',
        enterTheLast4: '¿Cuáles son los últimos 4 dígitos de tu número de la seguridad social?',
        dontWorry: 'No te preocupes, no hacemos verificaciones de crédito personales.',
        last4SSN: 'Últimos 4 dígitos de tu SSN',
        enterYourAddress: '¿Cuál es tu dirección?',
        address: 'Dirección',
        addressSubtitle: 'Se requiere una dirección física. No se aceptan apartados postales ni buzones de correo.',
        letsDoubleCheck: 'Revisemos que todo esté bien',
        byAddingThisBankAccount: 'Añadiendo esta cuenta bancaria, confirmas que has leído, entendido y aceptado',
        whatsYourLegalName: '¿Cuál es tu nombre legal?',
        whatsYourDOB: '¿Cuál es tu fecha de nacimiento?',
        whatsYourAddress: '¿Cuál es tu dirección?',
        whatsYourSSN: '¿Cuáles son los últimos 4 dígitos de tu número de la seguridad social?',
        noPersonalChecks: 'No te preocupes, no hacemos verificaciones de crédito personales.',
        whatsYourPhoneNumber: '¿Cuál es tu número de teléfono?',
        weNeedThisToVerify: 'Necesitamos esto para verificar tu billetera.',
    },
    businessInfoStep: {
        businessInfo: 'Información de la empresa',
        enterTheNameOfYourBusiness: '¿Cuál es el nombre de tu empresa?',
        businessName: 'Nombre de la empresa',
        enterYourCompanyTaxIdNumber: '¿Cuál es el número de identificación fiscal?',
        taxIDNumber: 'Número de identificación fiscal',
        taxIDNumberPlaceholder: '9 dígitos',
        enterYourCompanyWebsite: '¿Cuál es la página web de tu empresa?',
        companyWebsite: 'Página web de la empresa',
        enterYourCompanyPhoneNumber: '¿Cuál es el número de teléfono de tu empresa?',
        enterYourCompanyAddress: '¿Cuál es la dirección de tu empresa?',
        selectYourCompanyType: '¿Cuál es el tipo de empresa?',
        companyType: 'Tipo de empresa',
        incorporationType: {
            LLC: 'SRL',
            CORPORATION: 'Corporación',
            PARTNERSHIP: 'Sociedad',
            COOPERATIVE: 'Cooperativa',
            SOLE_PROPRIETORSHIP: 'Empresa individual',
            OTHER: 'Otros',
        },
        selectYourCompanyIncorporationDate: '¿Cuál es la fecha de constitución de la empresa?',
        incorporationDate: 'Fecha de constitución',
        incorporationDatePlaceholder: 'Fecha de inicio (yyyy-mm-dd)',
        incorporationState: 'Estado en el que se constituyó',
        pleaseSelectTheStateYourCompanyWasIncorporatedIn: '¿Cuál es el estado en el que se constituyó la empresa?',
        letsDoubleCheck: 'Verifiquemos que todo esté correcto',
        companyAddress: 'Dirección de la empresa',
        listOfRestrictedBusinesses: 'lista de negocios restringidos',
        confirmCompanyIsNot: 'Confirmo que esta empresa no está en la',
        businessInfoTitle: 'Información del negocio',
        legalBusinessName: 'Nombre legal de la empresa',
        whatsTheBusinessName: '¿Cuál es el nombre de la empresa?',
        whatsTheBusinessAddress: '¿Cuál es la dirección de la empresa?',
        whatsTheBusinessContactInformation: '¿Cuál es la información de contacto de la empresa?',
        whatsTheBusinessRegistrationNumber: (country) => {
            switch (country) {
                case CONST.COUNTRY.GB:
                    return '¿Cuál es el número de registro de la empresa (CRN)?';
                default:
                    return '¿Cuál es el número de registro de la empresa?';
            }
        },
        whatsTheBusinessTaxIDEIN: (country) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return '¿Cuál es el Número de Identificación del Empleador (EIN)?';
                case CONST.COUNTRY.CA:
                    return '¿Cuál es el Número de Empresa (BN)?';
                case CONST.COUNTRY.GB:
                    return '¿Cuál es el Número de Registro de IVA (VRN)?';
                case CONST.COUNTRY.AU:
                    return '¿Cuál es el Número de Empresa Australiano (ABN)?';
                default:
                    return '¿Cuál es el número de IVA de la UE?';
            }
        },
        whatsThisNumber: '¿Qué es este número?',
        whereWasTheBusinessIncorporated: '¿Dónde se constituyó la empresa?',
        whatTypeOfBusinessIsIt: '¿Qué tipo de empresa es?',
        whatsTheBusinessAnnualPayment: '¿Cuál es el volumen anual de pagos de la empresa?',
        whatsYourExpectedAverageReimbursements: '¿Cuál es el importe medio esperado de reembolso?',
        registrationNumber: 'Número de registro',
        taxIDEIN: (country) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'EIN';
                case CONST.COUNTRY.CA:
                    return 'BN';
                case CONST.COUNTRY.GB:
                    return 'VRN';
                case CONST.COUNTRY.AU:
                    return 'ABN';
                default:
                    return 'EU VAT';
            }
        },
        businessAddress: 'Dirección de la empresa',
        businessType: 'Tipo de empresa',
        incorporation: 'Constitución',
        incorporationCountry: 'País de constitución',
        incorporationTypeName: 'Tipo de constitución',
        businessCategory: 'Categoría de la empresa',
        annualPaymentVolume: 'Volumen anual de pagos',
        annualPaymentVolumeInCurrency: (currencyCode) => `Volumen anual de pagos en ${currencyCode}`,
        averageReimbursementAmount: 'Importe medio de reembolso',
        averageReimbursementAmountInCurrency: (currencyCode) => `Importe medio de reembolso en ${currencyCode}`,
        selectIncorporationType: 'Seleccione tipo de constitución',
        selectBusinessCategory: 'Seleccione categoría de la empresa',
        selectAnnualPaymentVolume: 'Seleccione volumen anual de pagos',
        selectIncorporationCountry: 'Seleccione país de constitución',
        selectIncorporationState: 'Seleccione estado de constitución',
        selectAverageReimbursement: 'Selecciona el importe medio de reembolso',
        selectBusinessType: 'Seleccionar tipo de negocio',
        findIncorporationType: 'Buscar tipo de constitución',
        findBusinessCategory: 'Buscar categoría de la empresa',
        findAnnualPaymentVolume: 'Buscar volumen anual de pagos',
        findIncorporationState: 'Buscar estado de constitución',
        findAverageReimbursement: 'Encuentra el importe medio de reembolso',
        findBusinessType: 'Buscar tipo de negocio',
        error: {
            registrationNumber: 'Por favor, proporciona un número de registro válido',
            taxIDEIN: (country) => {
                switch (country) {
                    case CONST.COUNTRY.US:
                        return 'Por favor, proporcione un Número de Identificación del Empleador (EIN) válido';
                    case CONST.COUNTRY.CA:
                        return 'Por favor, proporcione un Número de Empresa (BN) válido';
                    case CONST.COUNTRY.GB:
                        return 'Por favor, proporcione un Número de Registro de IVA (VRN) válido';
                    case CONST.COUNTRY.AU:
                        return 'Por favor, proporcione un Número de Empresa Australiano (ABN) válido';
                    default:
                        return 'Por favor, proporcione un número de IVA de la UE válido';
                }
            },
        },
    },
    beneficialOwnerInfoStep: {
        doYouOwn25percent: (companyName) => `¿Posee el 25% o más de ${companyName}?`,
        doAnyIndividualOwn25percent: (companyName) => `¿Alguien posee el 25% o más de ${companyName}?`,
        areThereMoreIndividualsWhoOwn25percent: (companyName) => `¿Hay más personas que posean el 25% o más de ${companyName}?`,
        regulationRequiresUsToVerifyTheIdentity: 'La ley nos exige verificar la identidad de cualquier persona que posea más del 25% de la empresa.',
        companyOwner: 'Dueño de la empresa',
        enterLegalFirstAndLastName: '¿Cuál es el nombre legal del dueño?',
        legalNameSubtitle: 'Por favor, introduce el nombre legal completo del propietario tal como aparece en su documento de identidad.',
        legalFirstName: 'Nombre legal',
        legalLastName: 'Apellidos legales',
        enterTheDateOfBirthOfTheOwner: '¿Cuál es la fecha de nacimiento del dueño?',
        enterTheSSN: '¿Cuáles son los últimos 4 dígitos del número de la Seguridad Social del propietario?',
        dontWorry: 'No te preocupes, ¡no realizamos verificaciones de crédito personales!',
        enterTheOwnersAddress: '¿Cuál es la dirección del dueño?',
        letsDoubleCheck: 'Vamos a verificar que todo esté correcto.',
        legalName: 'Nombre legal',
        address: 'Dirección',
        byAddingThisBankAccount: 'Al añadir esta cuenta bancaria, confirmas que has leído, comprendido y aceptado',
        owners: 'Dueños',
    },
    ownershipInfoStep: {
        ownerInfo: 'Información del propietario',
        businessOwner: 'Propietario del negocio',
        signerInfo: 'Información del firmante',
        doYouOwn: (companyName) => `¿Posee el 25% o más de ${companyName}?`,
        doesAnyoneOwn: (companyName) => `¿Alguien posee el 25% o más de ${companyName}?`,
        regulationsRequire: 'Las regulaciones requieren que verifiquemos la identidad de cualquier persona que posea más del 25% del negocio.',
        legalFirstName: 'Nombre legal',
        legalLastName: 'Apellido legal',
        whatsTheOwnersName: '¿Cuál es el nombre legal del propietario?',
        whatsYourName: '¿Cuál es su nombre legal?',
        whatPercentage: '¿Qué porcentaje del negocio pertenece al propietario?',
        whatsYoursPercentage: '¿Qué porcentaje del negocio posee?',
        ownership: 'Propiedad',
        whatsTheOwnersDOB: '¿Cuál es la fecha de nacimiento del propietario?',
        whatsYourDOB: '¿Cuál es su fecha de nacimiento?',
        whatsTheOwnersAddress: '¿Cuál es la dirección del propietario?',
        whatsYourAddress: '¿Cuál es su dirección?',
        whatsTheOwnersSSN: '¿Cuál es el número de la Seguridad Social del propietario?',
        whatsYourSSN: '¿Cuál es tu número de la Seguridad Social?',
        whatsYourNationality: '¿Cuál es tu país de ciudadanía?',
        whatsTheOwnersNationality: '¿Cuál es el país de ciudadanía del propietario?',
        countryOfCitizenship: 'País de ciudadanía',
        dontWorry: 'No se preocupe, ¡no realizamos ninguna verificación de crédito personal!',
        whyDoWeAsk: '¿Por qué solicitamos esto?',
        letsDoubleCheck: 'Verifiquemos que todo esté correcto.',
        legalName: 'Nombre legal',
        ownershipPercentage: 'Porcentaje de propiedad',
        areThereOther: (companyName) => `¿Hay otras personas que posean el 25% o más de ${companyName}?`,
        owners: 'Propietarios',
        addCertified: 'Agregue un organigrama certificado que muestre los propietarios beneficiarios',
        regulationRequiresChart: 'La regulación nos exige recopilar una copia certificada del organigrama que muestre a cada persona o entidad que posea el 25% o más del negocio.',
        uploadEntity: 'Subir organigrama de propiedad de la entidad',
        noteEntity: 'Nota: El organigrama de propiedad de la entidad debe estar firmado por su contador, asesor legal o notariado.',
        certified: 'Organigrama certificado de propiedad de la entidad',
        selectCountry: 'Seleccionar país',
        findCountry: 'Buscar país',
        address: 'Dirección',
        chooseFile: 'Elige archivo',
        uploadDocuments: 'Sube documentación adicional',
        pleaseUpload:
            'Por favor, sube la documentación adicional a continuación para ayudarnos a verificar tu identidad como propietario directo o indirecto del 25% o más de la entidad empresarial.',
        acceptedFiles: 'Formatos de archivo aceptados: PDF, PNG, JPEG. El tamaño total del archivo para cada sección no puede superar los 5 MB.',
        proofOfBeneficialOwner: 'Prueba del propietario beneficiario',
        proofOfBeneficialOwnerDescription:
            'Por favor, proporciona una declaración firmada y un organigrama de un contador público, notario o abogado que verifique la propiedad del 25% o más del negocio. Debe estar fechado dentro de los últimos tres meses e incluir el número de licencia del firmante.',
        proofOfBeneficialOwnerDescriptionCA:
            'Por favor, proporciona tu Anexo 50 (Información de los accionistas) de la declaración más reciente del impuesto sobre la renta de sociedades T2, donde se muestren todas las personas físicas que poseen el 25% o más del negocio.',
        copyOfID: 'Copia de la identificación del propietario beneficiario',
        copyOfIDDescription: 'Ejemplos: Pasaporte, licencia de conducir, etc.',
        proofOfAddress: 'Prueba de la dirección del propietario beneficiario',
        proofOfAddressDescription: 'Ejemplos: Factura de servicios, contrato de alquiler, etc.',
        codiceFiscale: 'Codice fiscale/ID fiscal',
        codiceFiscaleDescription:
            'Por favor, sube un video de una visita al sitio o una llamada grabada con el oficial firmante. El oficial debe proporcionar: nombre completo, fecha de nacimiento, nombre de la empresa, número de registro, número de código fiscal, dirección registrada, naturaleza del negocio y propósito de la cuenta.',
    },
    completeVerificationStep: {
        completeVerification: 'Completar la verificación',
        confirmAgreements: 'Por favor, confirma los acuerdos siguientes.',
        certifyTrueAndAccurate: 'Certifico que la información dada es verdadera y precisa',
        certifyTrueAndAccurateError: 'Por favor, certifica que la información es verdadera y exacta',
        isAuthorizedToUseBankAccount: 'Estoy autorizado para usar la cuenta bancaria de mi empresa para gastos de empresa',
        isAuthorizedToUseBankAccountError: 'Debes ser el responsable oficial con autorización para operar la cuenta bancaria de la empresa',
        termsAndConditions: 'Términos y Condiciones',
    },
    connectBankAccountStep: {
        validateYourBankAccount: 'Valida tu cuenta bancaria',
        validateButtonText: 'Validar',
        validationInputLabel: 'Transacción',
        maxAttemptsReached: 'La validación de esta cuenta bancaria se ha desactivado debido a demasiados intentos incorrectos.',
        description: 'Enviaremos tres (3) pequeñas transacciones a tu cuenta bancaria a nombre de "Expensify, Inc. Validation" dentro de los próximos 1-2 días laborables.',
        descriptionCTA: 'Introduce el importe de cada transacción en los campos siguientes. Ejemplo: 1.51.',
        letsChatText: '¡Ya casi estamos! Necesitamos tu ayuda para verificar unos últimos datos a través del chat. ¿Estás listo?',
        enable2FATitle: '¡Evita fraudes, activa la autenticación de dos factores!',
        enable2FAText: 'Tu seguridad es importante para nosotros. Por favor, configura ahora la autenticación de dos factores para añadir una capa adicional de protección a tu cuenta.',
        secureYourAccount: 'Asegura tu cuenta',
    },
    countryStep: {
        confirmBusinessBank: 'Confirmar moneda y país de la cuenta bancaria comercial',
        confirmCurrency: 'Confirmar moneda y país',
        yourBusiness: 'La moneda de su cuenta bancaria comercial debe coincidir con la moneda de su espacio de trabajo.',
        youCanChange: 'Puede cambiar la moneda de su espacio de trabajo en su',
        findCountry: 'Encontrar país',
        selectCountry: 'Seleccione su país',
        error: {
            connectToWorkspace: (workspaceRoute: string) =>
                `Esta cuenta bancaria debe vincularse a un espacio de trabajo. Ve a <a href="${workspaceRoute}">Espacios de trabajo</a>, selecciona tu espacio de trabajo y luego navega a Flujos de trabajo > Pagos > Añadir cuenta bancaria.`,
        },
    },
    bankInfoStep: {
        whatAreYour: '¿Cuáles son los detalles de tu cuenta bancaria comercial?',
        letsDoubleCheck: 'Verifiquemos que todo esté bien.',
        thisBankAccount: 'Esta cuenta bancaria se utilizará para pagos comerciales en tu espacio de trabajo.',
        accountNumber: 'Número de cuenta',
        accountHolderNameDescription: 'Nombre completo del firmante autorizado',
    },
    signerInfoStep: {
        signerInfo: 'Información del firmante',
        areYouDirector: (companyName) => `¿Es usted director en ${companyName}?`,
        regulationRequiresUs: 'La regulación requiere que verifiquemos si el firmante tiene la autoridad para realizar esta acción en nombre de la empresa.',
        whatsYourName: '¿Cuál es tu nombre legal?',
        fullName: 'Nombre legal completo',
        whatsYourJobTitle: '¿Cuál es tu puesto de trabajo?',
        jobTitle: 'Título profesional',
        whatsYourDOB: '¿Cual es tu fecha de nacimiento?',
        uploadID: 'Subir documento de identidad y prueba de domicilio',
        personalAddress: 'Prueba de domicilio personal (por ejemplo, factura de servicios públicos)',
        letsDoubleCheck: 'Vamos a verificar que todo esté correcto.',
        legalName: 'Nombre legal',
        proofOf: 'Comprobante de domicilio personal',
        enterOneEmail: (companyName) => `Introduce el correo electrónico del director en ${companyName}`,
        regulationRequiresOneMoreDirector: 'El reglamento exige que haya otro director como firmante.',
        bothSignersMustBeOnIllionReport:
            'Ambas personas firmantes deben figurar como directores en el informe de illion de la empresa. No pueden ser simplemente dos personas cualquiera del negocio.',
        signerMustBeOnIllionReport: 'El director que añadas como firmante debe estar incluido en el informe de illion de la empresa.',
        hangTight: 'Espera un momento...',
        enterTwoEmails: (companyName) => `Introduce los correos electrónicos de dos directores en ${companyName}`,
        sendReminder: 'Enviar un recordatorio',
        chooseFile: 'Seleccionar archivo',
        weAreWaiting: 'Estamos esperando que otros verifiquen sus identidades como directores de la empresa.',
        id: 'Copia de identificación',
        proofOfDirectors: 'Prueba de director(es)',
        proofOfDirectorsDescription: 'Ejemplos: Perfil Corporativo de Oncorp o Registro Comercial.',
        codiceFiscale: 'Codice Fiscale',
        codiceFiscaleDescription: 'Codice Fiscale para firmantes, usuarios autorizados y beneficiarios finales.',
        PDSandFSG: 'Documentación de divulgación del PDS, FSG y TMD',
        PDSandFSGDescription: Str.dedent(`
            Nuestra colaboración con Corpay utiliza una conexión API para aprovechar su amplia red de socios bancarios internacionales y así impulsar los Reembolsos Globales en Expensify. De acuerdo con la normativa australiana, te proporcionamos la Guía de Servicios Financieros (FSG), el Documento de Divulgación del Producto (PDS) y la Determinación del Mercado Objetivo (TMD) de Corpay.

            Lee detenidamente los documentos FSG, PDS y TMD, ya que contienen todos los detalles e información importante sobre los productos y servicios que ofrece Corpay. Conserva estos documentos para futuras consultas.
        `),
        pleaseUpload: 'Sube documentación adicional a continuación para ayudarnos a verificar tu identidad como director de la empresa.',
        enterSignerInfo: 'Ingrese la información del firmante',
        thisStep: 'Este paso ha sido completado',
        isConnecting: (bankAccountLastFour, currency) =>
            `añadió una cuenta bancaria en ${currency} que termina en ${bankAccountLastFour}. Introduce tu información de firmante como director para que esta cuenta bancaria se pueda usar para pagar a los empleados.`,
        error: {
            emailsMustBeDifferent: 'Los correos electrónicos deben ser diferentes',
        },
    },
    agreementsStep: {
        bankStatement: 'Extracto bancario',
        bankStatementDescription: 'Por favor, proporciona un extracto bancario reciente, con fecha de los últimos tres meses, de la cuenta bancaria de empresa que estás conectando.',
        agreements: 'Acuerdos',
        pleaseConfirm: 'Por favor confirme los acuerdos a continuación',
        regulationRequiresUs: 'La normativa requiere que verifiquemos la identidad de cualquier individuo que posea más del 25% del negocio.',
        iAmAuthorized: 'Estoy autorizado para usar la cuenta bancaria para gastos del negocio.',
        iCertify: 'Certifico que la información proporcionada es verdadera y correcta.',
        iAcceptTheTermsAndConditions: `Acepto los <a href="https://www.corpay.com/cross-border/terms">términos y condiciones</a>.`,
        iAcceptTheTermsAndConditionsAccessibility: 'Acepto los términos y condiciones.',
        accept: 'Agregar y aceptar cuenta bancaria',
        iConsentToThePrivacyNotice: 'Doy mi consentimiento al <a href="https://www.corpay.com/privacy-policy">aviso de privacidad</a>.',
        iConsentToThePrivacyNoticeAccessibility: 'Doy mi consentimiento para el aviso de privacidad.',
        error: {
            authorized: 'Debe ser un funcionario controlador con autorización para operar la cuenta bancaria comercial',
            certify: 'Por favor certifique que la información es verdadera y exacta',
            consent: 'Por favor, acepte el aviso de privacidad',
        },
    },
    docusignStep: {
        subheader: 'Formulario de Docusign',
        pleaseComplete:
            'Por favor, complete el formulario de autorización ACH utilizando el enlace de Docusign a continuación y luego cargue esa copia firmada aquí para que podamos retirar fondos directamente de su cuenta bancaria.',
        pleaseCompleteTheBusinessAccount: 'Por favor, complete la Solicitud de Cuenta Comercial y el Acuerdo de Débito Directo.',
        pleaseCompleteTheDirect:
            'Por favor, complete el Acuerdo de Débito Directo utilizando el enlace de Docusign a continuación y luego cargue esa copia firmada aquí para que podamos retirar fondos directamente de su cuenta bancaria.',
        takeMeTo: 'Llévame a Docusign',
        uploadAdditional: 'Cargar documentación adicional',
        pleaseUpload: 'Por favor, cargue el formulario DEFT y la página de firma de Docusign.',
        pleaseUploadTheDirect: 'Por favor, cargue los Acuerdos de Débito Directo y la página de firma de Docusign.',
    },
    finishStep: {
        letsFinish: '¡Terminemos en el chat!',
        thanksFor:
            'Gracias por esos detalles. Un agente de soporte dedicado revisará ahora tu información. Nos pondremos en contacto si necesitamos algo más de tu parte, pero mientras tanto, no dudes en comunicarte con nosotros si tienes alguna pregunta.',
        iHaveA: 'Tengo una pregunta',
        enable2FA: 'Habilite la autenticación de dos factores (2FA) para prevenir fraudes',
        weTake: 'Nos tomamos su seguridad en serio. Por favor, configure 2FA ahora para agregar una capa adicional de protección a su cuenta.',
        secure: 'Asegure su cuenta',
    },
    documentsStep: {
        beforeYouGo: 'Antes de continuar, necesitamos algunos documentos para verificar cierta información',
        subheader: 'Verificación',
        verificationFailed: 'La verificación falló, por lo que necesitaremos documentos adicionales para verificarte a ti y a tu empresa',
        taxIDVerification: 'Verificación del ID fiscal',
        taxIDVerificationDescription: Str.dedent(`
            Por favor, sube uno de los siguientes archivos:
            • Carta de asignación de TIN/EIN del IRS
            • Confirmación de solicitud de TIN/EIN del IRS (normalmente indica "Congratulations! The EIN has been successfully assigned")
            • Carta de exención fiscal del IRS que incluya el nombre de la empresa y el EIN
        `),
        nameChangeDocument: 'Documento de cambio de nombre',
        nameChangeDocumentDescription: 'Si el nombre de tu empresa cambió desde que solicitaste el TIN/EIN, necesitamos este documento para verificar el número de ID fiscal proporcionado',
        companyAddressVerification: 'Verificación de la dirección de la empresa',
        companyAddressVerificationDescription: Str.dedent(`
            Por favor, sube uno de los siguientes archivos:
            • Factura reciente de servicios públicos con nombre y dirección de la empresa
            • Estado de cuenta bancario con nombre y dirección de la empresa
            • Contrato de arrendamiento vigente con página de firmas que muestre el nombre y la dirección actual de la empresa
            • Estado de seguro con nombre y dirección de la empresa
            • Documento de asignación de TIN con nombre y dirección de la empresa
        `),
        userAddressVerification: 'Verificación de dirección',
        userAddressVerificationDescription: Str.dedent(`
            Por favor, sube uno de los siguientes archivos:
            • Tarjeta de registro de votante
            • Licencia de conducir
            • Estado de cuenta bancario
            • Factura de servicios públicos
        `),
        userDOBVerification: 'Verificación de fecha de nacimiento',
        userDOBVerificationDescription: 'Por favor, sube una identificación emitida en EE. UU.',
        finishViaChat: 'Finalizar por chat',
    },
    reimbursementAccountLoadingAnimation: {
        oneMoment: 'Un momento',
        explanationLine: 'Estamos verificando tu información y podrás continuar con los siguientes pasos en unos momentos.',
    },
    session: {
        offlineMessageRetry: 'Parece que estás desconectado. Por favor, comprueba tu conexión e inténtalo de nuevo.',
    },
    travel: {
        header: 'Reservar viajes',
        title: 'Viaja de forma inteligente',
        subtitle: 'Utiliza Expensify Travel para obtener las mejores ofertas de viaje y gestionar todos los gastos de tu negocio en un solo lugar.',
        features: {
            saveMoney: 'Ahorra dinero en tus reservas',
            alerts: 'Recibe alertas en tiempo real si tus planes de viaje cambian',
        },
        bookTravel: 'Reservar viajes',
        bookDemo: 'Pedir demostración',
        bookADemo: 'Reserva una demo',
        toLearnMore: ' para obtener más información.',
        termsAndConditions: {
            header: 'Antes de continuar...',
            title: 'Revisa los términos y condiciones',
            label: 'Acepto los términos y condiciones',
            subtitle: `Por favor, acepta los <a href="${CONST.TRAVEL_TERMS_URL}">términos y condiciones</a> de Expensify Travel.`,
            error: 'Debes aceptar los términos y condiciones de Expensify Travel para continuar',
            defaultWorkspaceError:
                'Debes establecer un espacio de trabajo predeterminado para habilitar Expensify Travel. Ve a Configuración > Espacios de trabajo > haz clic en los tres puntos verticales junto a un espacio de trabajo > Establecer como espacio de trabajo predeterminado y luego inténtalo de nuevo.',
        },
        flight: 'Vuelo',
        flightDetails: {
            passenger: 'Pasajero',
            layover: (layover) => `<muted-text-label>Tienes una <strong>escala de ${layover}</strong> antes de este vuelo</muted-text-label>`,
            takeOff: 'Despegue',
            landing: 'Aterrizaje',
            seat: 'Asiento',
            class: 'Clase de cabina',
            recordLocator: 'Localizador de la reserva',
            cabinClasses: {
                unknown: 'Desconocido',
                economy: 'Económica',
                premiumEconomy: 'Económica Premium',
                business: 'Ejecutiva',
                first: 'Primera',
            },
        },
        hotel: 'Hotel',
        hotelDetails: {
            guest: 'Cliente',
            checkIn: 'Entrada',
            checkOut: 'Salida',
            roomType: 'Tipo de habitación',
            cancellation: 'Política de cancelación',
            cancellationUntil: 'Cancelación gratuita hasta el',
            hotelLocalTime: 'hora local del hotel',
            confirmation: 'Número de confirmación',
            cancellationPolicies: {
                unknown: 'Desconocido',
                nonRefundable: 'No reembolsable',
                freeCancellationUntil: 'Cancelación gratuita hasta',
                partiallyRefundable: 'Parcialmente reembolsable',
            },
        },
        car: 'Auto',
        carDetails: {
            rentalCar: 'Coche de alquiler',
            pickUp: 'Recogida',
            dropOff: 'Devolución',
            driver: 'Conductor',
            carType: 'Tipo de coche',
            cancellation: 'Política de cancelación',
            cancellationUntil: 'Cancelación gratuita hasta el',
            freeCancellation: 'Cancelación gratuita',
            confirmation: 'Número de confirmación',
        },
        train: 'Tren',
        trainDetails: {
            passenger: 'Pasajero',
            departs: 'Sale',
            arrives: 'Llega',
            coachNumber: 'Número de vagón',
            seat: 'Asiento',
            fareDetails: 'Detalles de la tarifa',
            confirmation: 'Número de confirmación',
        },
        viewTrip: 'Ver viaje',
        modifyTrip: 'Modificar viaje',
        tripSupport: 'Soporte de Viaje',
        tripDetails: 'Detalles del viaje',
        viewTripDetails: 'Ver detalles del viaje',
        trip: 'Viaje',
        trips: 'Viajes',
        tripSummary: 'Resumen del viaje',
        departs: 'Sale',
        errorMessage: 'Ha ocurrido un error. Por favor, inténtalo mas tarde.',
        phoneError: (phoneErrorMethodsRoute) => `<rbr>Para reservar viajes, <a href="${phoneErrorMethodsRoute}">añade una dirección de correo electrónico de trabajo</a>.</rbr>`,
        domainSelector: {headline: '¿Qué dominio quieres configurar?', title: 'Dominio', subtitle: 'Elige un dominio para configurar Expensify Travel.', recommended: 'Recomendado'},
        workspaceAddress: {headline: '¿Cuál es la dirección de tu empresa?'},
        taxID: {
            headline: '¿Cuál es el número de identificación fiscal de tu empresa?',
            title: 'ID fiscal',
            subtitle: 'Introduce el NIF de tu entidad legal para que podamos configurar la facturación de viajes en tu moneda local.',
            inputLabel: 'ID fiscal de la entidad jurídica',
            error: {required: 'Introduce el NIF fiscal de tu entidad legal.'},
        },
        domainPermissionInfo: {
            title: 'Dominio',
            restriction: (domain) =>
                `No tienes permiso para habilitar Expensify Travel para el dominio <strong>${domain}</strong>. Tendrás que pedir a alguien de ese dominio que habilite Travel por ti.`,
            accountantInvitation: `Si eres contador, considera unirte al <a href="${CONST.OLD_DOT_PUBLIC_URLS.EXPENSIFY_APPROVED_PROGRAM_URL}">programa de contadores ExpensifyApproved!</a> para habilitar Travel para este dominio.`,
        },
        publicDomainError: {
            title: 'Comienza con Expensify Travel',
            message: 'Tendrás que usar tu correo electrónico laboral (por ejemplo, nombre@empresa.com) con Expensify Travel, no tu correo personal (por ejemplo, nombre@gmail.com).',
        },
        blockedFeatureModal: {
            title: 'Expensify Travel ha sido deshabilitado',
            message: 'Tu administrador ha desactivado Expensify Travel. Por favor, sigue la política de reservas de tu empresa para organizar tus viajes.',
        },
        verifyCompany: {
            title: 'Estamos revisando tu solicitud...',
            message: `Estamos realizando algunas comprobaciones para verificar que tu cuenta esté lista para Expensify Travel. ¡Nos pondremos en contacto contigo en breve!`,
            confirmText: 'Entendido',
            conciergeMessage: ({domain}) => `Hubo un error habilitando viajes para el dominio: ${domain}. Por favor, revisa y habilita los viajes para este dominio.`,
        },
        updates: {
            bookingTicketed: (airlineCode, origin, destination, startDate, confirmationID = '') =>
                `Tu vuelo ${airlineCode} (${origin} → ${destination}) para el ${startDate} ha sido reservado. Código de confirmación: ${confirmationID}`,
            ticketVoided: (airlineCode, origin, destination, startDate) => `Tu billete para el vuelo ${airlineCode} (${origin} → ${destination}) del ${startDate} ha sido anulado.`,
            ticketRefunded: (airlineCode, origin, destination, startDate) =>
                `Tu billete para el vuelo ${airlineCode} (${origin} → ${destination}) del ${startDate} ha sido reembolsado o cambiado.`,
            flightCancelled: (airlineCode, origin, destination, startDate) => `Tu vuelo ${airlineCode} (${origin} → ${destination}) del ${startDate} ha sido cancelado por la aerolínea.`,
            flightScheduleChangePending: (airlineCode) => `La aerolínea ha propuesto un cambio de horario para el vuelo ${airlineCode}; estamos esperando la confirmación.`,
            flightScheduleChangeClosed: (airlineCode, startDate) => `Cambio de horario confirmado: el vuelo ${airlineCode} ahora sale a las ${startDate}.`,
            flightUpdated: (airlineCode, origin, destination, startDate) => `Tu vuelo ${airlineCode} (${origin} → ${destination}) del ${startDate} ha sido actualizado.`,
            flightCabinChanged: (airlineCode, cabinClass) => `Tu clase de cabina ha sido actualizada a ${cabinClass} en el vuelo ${airlineCode}.`,
            flightSeatConfirmed: (airlineCode) => `Tu asignación de asiento en el vuelo ${airlineCode} ha sido confirmada.`,
            flightSeatChanged: (airlineCode) => `Tu asignación de asiento en el vuelo ${airlineCode} ha sido modificada.`,
            flightSeatCancelled: (airlineCode) => `Tu asignación de asiento en el vuelo ${airlineCode} fue eliminada.`,
            paymentDeclined: 'El pago de tu reserva aérea ha fallado. Por favor, inténtalo de nuevo.',
            bookingCancelledByTraveler: (type, id = '') => `Cancelaste tu reserva de ${type} ${id}.`,
            bookingCancelledByVendor: (type, id = '') => `El proveedor canceló tu reserva de ${type} ${id}.`,
            bookingRebooked: (type, id = '') => `Tu reserva de ${type} fue reprogramada. Nuevo número de confirmación: ${id}.`,
            bookingUpdated: (type) => `Tu reserva de ${type} fue actualizada. Revisa los nuevos detalles en el itinerario.`,
            railTicketRefund: (origin, destination, startDate) => `Tu billete de tren de ${origin} a ${destination} para el ${startDate} ha sido reembolsado. Se procesará un crédito.`,
            railTicketExchange: (origin, destination, startDate) => `Tu billete de tren de ${origin} a ${destination} para el ${startDate} ha sido cambiado.`,
            railTicketUpdate: (origin, destination, startDate) => `Tu billete de tren de ${origin} a ${destination} para el ${startDate} ha sido actualizado.`,
            defaultUpdate: (type) => `Tu reserva de ${type} fue actualizada.`,
            hotelBooked: (hotelName, startDate) => `Se ha reservado tu hotel ${hotelName} (entrada: ${startDate}).`,
            carBooked: (vendor, startDate) => `Se ha reservado tu coche de alquiler de ${vendor} (recogida: ${startDate}).`,
            railTicketBooked: (origin, destination, startDate) => `Tu billete de tren de ${origin} a ${destination} para el ${startDate} ha sido reservado.`,
            defaultBooked: (type) => `Tu reserva de ${type} ha sido confirmada.`,
        },
        flightTo: 'Vuelo a',
        trainTo: 'Tren a',
        carRental: ' de alquiler de coche',
        nightIn: 'noche en',
        nightsIn: 'noches en',
        nudge: {
            airfareManual:
                '¿Sabías que puedes reservar vuelos directamente en Expensify y seguir acumulando millas con tus programas de viajero frecuente? La próxima vez evita la molestia de crear tu gasto manualmente y simplemente reserva a través de <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            airfareCard:
                '¿Sabías que puedes reservar vuelos directamente en Expensify y seguir acumulando millas con tus programas de viajero frecuente? También sube los recibos automáticamente por ti. La próxima vez simplemente reserva a través de <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            hotelManual:
                '¿Sabías que puedes reservar estancias de hotel directamente en Expensify y seguir usando tus programas de fidelidad de hotel? La próxima vez evita la molestia de crear tu gasto manualmente y simplemente reserva a través de <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            hotelCard:
                '¿Sabías que puedes reservar estancias de hotel directamente en Expensify y seguir usando tus programas de fidelidad de hotel? La próxima vez, simplemente reserva a través de <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            carManual:
                '¿Sabías que puedes reservar coches de alquiler directamente en Expensify y seguir usando tus programas de fidelidad de alquiler de coches? La próxima vez evita la molestia de crear tu gasto manualmente y simplemente reserva a través de <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            carCard:
                '¿Sabías que puedes reservar coches de alquiler directamente en Expensify y seguir usando tus programas de fidelidad de alquiler de coches? La próxima vez simplemente reserva a través de <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            railManual:
                '¿Sabías que puedes reservar viajes en tren directamente en Expensify y seguir usando tus programas de fidelidad y tus tarjetas ferroviarias? La próxima vez evita la molestia de crear tu gasto manualmente y simplemente reserva a través de <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            railCard:
                '¿Sabías que puedes reservar viajes en tren directamente en Expensify y seguir usando tus programas de fidelidad y tus tarjetas ferroviarias? Además, sube automáticamente los recibos por ti. La próxima vez simplemente reserva a través de <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            hotelBlockManual:
                '¿Sabías que puedes reservar y gestionar viajes en grupo como este directamente en Expensify? Evita complicaciones la próxima vez y prueba nuestra herramienta de <a href="https://help.expensify.com/travel/hubs/event-management/">Eventos de viaje</a>.',
            hotelBlockCard:
                '¿Sabías que puedes reservar y gestionar viajes en grupo como este directamente en Expensify? Evita complicaciones la próxima vez y prueba nuestra herramienta de <a href="https://help.expensify.com/travel/hubs/event-management/">Eventos de viaje</a>.',
        },
        memberAccessDisabledModal: {
            title: 'Los viajes están desactivados para ti',
            message: 'El administrador de tu espacio de trabajo ha desactivado Expensify Travel para ti. Contacta con tu administrador para obtener acceso.',
            adminMessage: 'Expensify Travel está desactivado para ti en este espacio de trabajo. Puedes activarlo en Miembros > Acceso a viajes.',
        },
        defaultWorkspaceTravelDisabled: {
            title: 'Aún no puedes reservar viajes',
            message:
                'Eres miembro de un espacio de trabajo con viajes habilitados, pero no es tu espacio de trabajo predeterminado. Para reservar, habilita los viajes en tu espacio de trabajo predeterminado o cambia tu espacio de trabajo predeterminado a uno que tenga los viajes habilitados.',
        },
        approval: {
            status: {outstanding: 'Pendiente', approved: 'Aprobado', rejected: 'Rechazado', canceled: 'Cancelado'},
            deadline: {
                softApproval: (time: string) => `Se aprueba automáticamente en ${time}. Cancelación gratuita hasta entonces.`,
                hardApproval: (time: string) => `Se cancela automáticamente en ${time} si no se aprueba.`,
            },
            genericError: 'No se ha podido actualizar esta reserva. Por favor, inténtalo de nuevo.',
        },
        bookingCount: ({count}: {count: number}) => ({
            one: '1 reserva',
            other: `${count} reservas`,
        }),
    },
    proactiveAppReview: {
        title: '¿Te gusta New Expensify?',
        description: 'Dínoslo para que podamos ayudarte a mejorar tu experiencia de gestión de gastos.',
        positiveButton: '¡Sí!',
        negativeButton: 'No mucho',
    },
    trialPaymentReminder: {
        title: 'Adelántate al plazo',
        subtitle: 'No esperes hasta el último momento, añade tu método de pago hoy para asegurar el acceso continuo a tus gastos en Expensify.',
        trialEndsInDays: () => ({
            one: 'La prueba termina en 1 día',
            other: (pluralCount: number) => `La prueba termina en ${pluralCount} días`,
        }),
        trialEndsCountdown: ({hours, minutes, seconds}: {hours: string; minutes: string; seconds: string}) => `La prueba termina en ${hours}h : ${minutes}m : ${seconds}s`,
        closeButton: 'Cerrar',
        addPaymentCardButton: 'Añadir tarjeta de pago',
    },
    workspace: {
        common: {
            card: 'Tarjetas',
            expensifyCard: 'Tarjeta Expensify',
            companyCards: 'Tarjetas de empresa',
            personalCards: 'Tarjetas personales',
            workflows: 'Flujos de trabajo',
            workspace: 'Espacio de trabajo',
            findWorkspace: 'Encontrar espacio de trabajo',
            active: 'Activo',
            archived: 'Archivado',
            workspaceStatus: 'Estado del espacio de trabajo',
            findRoom: 'Encontrar sala',
            emptyRoomsTitle: 'No hay salas que mostrar',
            emptyRoomsSubtitle: 'Las salas de este espacio de trabajo aparecerán aquí.',
            emptyRoomsArchivedTitle: 'Estas salas están archivadas',
            emptyRoomsArchivedSubtitle: (workspaceOverviewURL: string) =>
                `<muted-text><centered-text><a href="${workspaceOverviewURL}">Desarchiva este espacio de trabajo</a> para volver a utilizarlos.</centered-text></muted-text>`,
            edit: 'Editar espacio de trabajo',
            enabled: 'Activada',
            disabled: 'Desactivada',
            everyone: 'Todos',
            delete: 'Eliminar espacio de trabajo',
            settings: 'Configuración',
            categories: 'Categorías',
            vendors: 'Proveedores',
            noVendorsFound: 'No se encontraron proveedores',
            noVendorsFoundDescription: 'Agrega proveedores en tu software de contabilidad y vuelve a sincronizar la conexión.',
            tags: 'Etiquetas',
            customField1: 'Campo personalizado 1',
            customField2: 'Campo personalizado 2',
            customFieldHint: 'Añade una codificación personalizada que se aplique a todos los gastos de este miembro.',
            reports: 'Informes',
            reportFields: 'Campos de informe',
            invoiceFields: 'Campos de factura',
            reportTitle: 'El título del informe.',
            taxes: 'Impuestos',
            bills: 'Pagar facturas',
            invoices: 'Facturas',
            perDiem: 'Per diem',
            travel: 'Viajes',
            members: 'Miembros',
            rooms: 'Salas',
            accounting: 'Contabilidad',
            hr: 'HR',
            recruiting: 'Reclutamiento',
            mcp: 'MCP',
            receiptPartners: 'Socios de recibos',
            rules: 'Reglas',
            plan: 'Plan',
            profile: 'Resumen',
            bankAccount: 'Cuenta bancaria',
            displayedAs: 'Mostrado como',
            testTransactions: 'Transacciones de prueba',
            issueAndManageCards: 'Emitir y gestionar tarjetas',
            reconcileCards: 'Reconciliar tarjetas',
            selectAll: 'Seleccionar todo',
            selected: () => ({
                one: '1 seleccionado',
                other: (count: number) => `${count} seleccionados`,
            }),
            settlementFrequency: 'Frecuencia de liquidación',
            setAsDefault: 'Establecer como espacio de trabajo predeterminado',
            defaultNote: `Los recibos enviados a ${CONST.EMAIL.RECEIPTS} aparecerán en este espacio de trabajo.`,
            archive: 'Archivar espacio de trabajo',
            archiveConfirmation: '¿Estás seguro de que quieres archivar este espacio de trabajo?',
            archiveWithThirdPartyCardsConfirmation:
                '¿Estás seguro de que quieres archivar este espacio de trabajo? Se desasignarán todas las tarjetas de crédito de los usuarios y se eliminarán permanentemente los gastos de tarjeta no enviados.',
            archiveWithExpensifyCardsConfirmation:
                '¿Estás seguro de que quieres archivar este espacio de trabajo? Se establecerán todos los límites de las Tarjetas Expensify a $0 y se rechazarán automáticamente los nuevos intentos de compra.',
            unarchive: 'Desarchivar',
            unarchiveWorkspace: 'Desarchivar espacio de trabajo',
            unarchiveConfirmation: '¿Estás seguro de que quieres desarchivar este espacio de trabajo?',
            deleteWorkspaceTitle: (workspaceName: string) => `¿Eliminar ${workspaceName}?`,
            deleteConfirmation: '¿Estás seguro de que quieres eliminar este espacio de trabajo?',
            deleteWithCardsConfirmation: '¿Estás seguro de que quieres eliminar este espacio de trabajo? Se eliminarán todos los datos de las tarjetas y las tarjetas asignadas.',
            deleteOpenExpensifyCardsError: 'Tu empresa todavía tiene Tarjetas Expensify. Por favor, <concierge-link>contacta con Concierge</concierge-link> para eliminarlas.',
            deleteTravelBillingError: 'Tu empresa todavía tiene habilitada la Facturación Consolidada de Viajes.',
            outstandingBalanceWarning:
                'Tienes un saldo pendiente que debe liquidarse antes de eliminar tu último espacio de trabajo. Por favor, ve a la configuración de tu suscripción para resolver el pago.',
            settleBalance: 'Ir a Suscripción',
            unavailable: 'Espacio de trabajo no disponible',
            memberNotFound: 'Miembro no encontrado. Para invitar a un nuevo miembro al espacio de trabajo, por favor, utiliza el botón invitar que está arriba.',
            notAuthorized: `No tienes acceso a esta página. Si estás intentando unirte a este espacio de trabajo, pide al dueño del espacio de trabajo que te añada como miembro. ¿Necesitas algo más? Comunícate con ${CONST.EMAIL.CONCIERGE}`,
            readOnlyActionTitle: 'No tan rápido...',
            readOnlyActionPrompt: 'Tu rol en el espacio de trabajo puede ver estos ajustes, pero no puede editarlos.',
            goToWorkspace: 'Ir al espacio de trabajo',
            duplicateWorkspace: 'Duplicar espacio de trabajo',
            duplicateWorkspacePrefix: 'Duplicar',
            goToWorkspaces: 'Ir a espacios de trabajo',
            clearFilter: 'Borrar filtro',
            workspaceName: 'Nombre del espacio de trabajo',
            workspaceOwner: 'Dueño',
            keepMeAsAdmin: 'Mantenerme como administrador',
            workspaceType: 'Tipo de espacio de trabajo',
            workspaceAvatar: 'Espacio de trabajo avatar',
            clientID: 'ID del cliente',
            clientIDInputHint: 'Ingresa el identificador único del cliente',
            mustBeOnlineToViewMembers: 'Debes estar en línea para poder ver los miembros de este espacio de trabajo.',
            moreFeatures: 'Más características',
            requested: 'Solicitado',
            distanceRates: 'Tasas de distancia',
            defaultDescription: 'Un solo lugar para todos tus recibos y gastos.',
            descriptionHint: 'Comparte información sobre este espacio de trabajo con todos los miembros.',
            welcomeNote: `Por favor, utiliza Expensify para enviar tus recibos para reembolso, ¡gracias!`,
            invitedYouToWorkspace: (inviterName, workspaceName) => `# ${inviterName} te invitó a ${workspaceName}`,
            subscription: 'Suscripción',
            markAsEntered: 'Marcar como introducido manualmente',
            markAsExported: 'Marcar como exportado',
            exportIntegrationSelected: ({connectionName, connectionNameFriendly}) => `Exportar a ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            letsDoubleCheck: 'Verifiquemos que todo esté correcto',
            reportField: 'Campo del informe',
            lineItemLevel: 'Nivel de partida',
            reportLevel: 'Nivel de informe',
            appliedOnExport: 'No se importa en Expensify, se aplica en la exportación',
            shareNote: {
                preApproveJoinRequests: (domain: string) => `Preaprobar solicitudes de unión de <strong>${domain}</strong>`,
                header: 'Comparte tu espacio de trabajo con otros miembros',
                content: (adminsRoomLink) =>
                    `Comparte este código QR o copia el enlace de abajo para facilitar que los miembros soliciten acceso a tu espacio de trabajo. Todas las solicitudes para unirse al espacio de trabajo aparecerán en la sala <a href="${adminsRoomLink}">${CONST.REPORT.WORKSPACE_CHAT_ROOMS.ADMINS}</a> para tu revisión.`,
            },
            connectTo: (connectionName) => `Conéctate a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            createNewConnection: 'Crear una nueva conexión',
            reuseExistingConnection: 'Reutilizar la conexión existente',
            existingConnections: 'Conexiones existentes',
            existingConnectionsDescription: (connectionName) =>
                `Como ya te has conectado a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} antes, puedes optar por reutilizar una conexión existente o crear una nueva.`,
            lastSyncDate: (connectionName, formattedDate) => `${connectionName} - Última sincronización ${formattedDate}`,
            topLevel: 'Nivel superior',
            authenticationError: (connectionName) => `No se puede conectar a ${connectionName} debido a un error de autenticación.`,
            learnMore: 'Más información',
            memberAlternateText: 'Presentar y aprobar informes.',
            adminAlternateText: 'Gestionar informes y configuración del área de trabajo.',
            auditorAlternateText: 'Ver y comentar los informes.',
            guestAlternateText: 'Envía informes con visibilidad limitada.',
            reimbursementChoice: {
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES]: 'Directo',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO]: 'Ninguno',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL]: 'Indirecto',
            },
            roleName: (role?: string) => {
                switch (role) {
                    case CONST.POLICY.ROLE.ADMIN:
                        return 'Administrador del espacio de trabajo';
                    case CONST.POLICY.ROLE.AUDITOR:
                        return 'Auditor';
                    case CONST.POLICY.ROLE.GUEST:
                        return 'Invitado';
                    case CONST.POLICY.ROLE.EDITOR:
                        return 'Editor';
                    case CONST.POLICY.ROLE.CARD_ADMIN:
                        return 'Administrador de tarjetas';
                    case CONST.POLICY.ROLE.PEOPLE_ADMIN:
                        return 'Administrar personas';
                    case CONST.POLICY.ROLE.PAYMENTS_ADMIN:
                        return 'Administrador de pagos';
                    case CONST.POLICY.ROLE.APPROVE_ONLY:
                        return 'Solo aprobación';
                    case CONST.POLICY.ROLE.USER:
                        return 'Miembro';
                    default:
                        return 'Miembro';
                }
            },
            frequency: {
                manual: 'Manualmente',
                instant: 'Instantáneo',
                immediate: 'Diaria',
                trip: 'Por viaje',
                weekly: 'Semanal',
                semimonthly: 'Dos veces al mes',
                monthly: 'Mensual',
            },
            budgetFrequency: {
                monthly: 'mensual',
                yearly: 'anual',
            },
            budgetFrequencyUnit: {
                monthly: 'mes',
                yearly: 'año',
            },
            budgetTypeForNotificationMessage: {
                tag: 'etiqueta',
                category: 'categoría',
            },
            planType: 'Tipo de plan',
            youCantDowngradeInvoicing:
                'No es posible cambiar a un plan inferior en una suscripción facturada. Para hablar sobre tu suscripción o realizar cambios en ella, ponte en contacto con tu gestor de cuentas o con Concierge para obtener ayuda.',
            defaultCategory: 'Categoría predeterminada',
            viewTransactions: 'Ver transacciones',
            policyExpenseChatName: (displayName) => `${displayName}'s gastos`,
            deepDiveExpensifyCard: `<muted-text-label>Las transacciones de la Tarjeta Expensify se exportan automáticamente a una "Cuenta de Responsabilidad de la Tarjeta Expensify" creada con <a href="${CONST.DEEP_DIVE_EXPENSIFY_CARD}">nuestra integración</a>.</muted-text-label>`,
            travelBilling: 'Exportar gastos de facturación consolidada de viajes como',
            travelBillingVendor: 'Proveedor de viajes',
            travelBillingPayableAccount: 'Cuenta por pagar de viajes',
            findDomain: 'Buscar dominio',
            cardAdminAlternateText: 'Gestiona tarjetas del espacio de trabajo.',
            peopleAdminAlternateText: 'Gestiona miembros y flujos de aprobación.',
            paymentsAdminAlternateText: 'Gestiona los pagos del flujo de trabajo.',
            approveOnlyAlternateText: 'Solo aprobar informes.',
            noAccessActionPrompt: 'Tu rol en el espacio de trabajo no tiene acceso a estos ajustes. Pide a un administrador que te lo habilite si lo necesitas.',
            connections: 'Conexiones',
            newRoles: 'Nuevos roles',
            adminRoles: 'Roles de administrador',
            otherRoles: 'Otros roles',
            roleSelectorDescription: `Asigna un rol para gestionar los permisos de espacio de trabajo de un miembro. <a href="${CONST.HELP_DOC_LINKS.WORKSPACE_ROLES_AND_PERMISSIONS}">Comparar roles de espacio de trabajo</a>.`,
            roleSelectorFeedback: '¿No ves el rol que necesitas?',
            roleSelectorFeedbackLink: 'Cuéntanos',
        },
        createdForClient: {
            title: '¡Has creado un espacio de trabajo para tu cliente!',
            description: 'Excelentes noticias 🎉. Contáctanos si necesitan ayuda con la configuración.',
        },
        mcp: {
            claude: {
                title: 'Claude',
            },
            cursor: {
                title: 'Cursor',
            },
            chatgpt: {
                title: 'ChatGPT',
            },
            grok: {
                title: 'Grok',
            },
        },
        connections: {
            tabs: {
                [CONST.TAB.CONNECTIONS.ALL]: 'Todo',
                [CONST.TAB.CONNECTIONS.ACCOUNTING]: 'Contabilidad',
                [CONST.TAB.CONNECTIONS.PEOPLE]: 'RR. HH. y Personas',
                [CONST.TAB.CONNECTIONS.RECRUITING]: 'Reclutamiento',
                [CONST.TAB.CONNECTIONS.RECEIPTS]: 'Recibos',
                [CONST.TAB.CONNECTIONS.AI]: 'IA y MCP',
            },
            findConnections: 'Buscar conexiones',
            configure: 'Configurar',
            fix: 'Corregir',
            active: 'Activo',
            broken: 'Roto',
            brokenConnection: 'No se puede sincronizar debido a una conexión interrumpida',
            replaceConnectionTitle: '¿Reemplazar la conexión?',
            offer: 'Oferta',
            replaceConnectionPrompt: (connectionName: string) => `Esto eliminará tu conexión actual de ${connectionName}.`,
            hrisListing: (providerName: string) => `${providerName} (HRIS)`,
            atsListing: (providerName: string) => `${providerName} (ATS)`,
            suggestIntegration: '¿No ves la tuya? Sugiere una integración y lo estudiaremos.',
            noResultsPrompt: '<muted-text><centered-text>Ajusta tu búsqueda o <a href="#">sugiere una integración</a>.</centered-text></muted-text>',
            allConnectedTitle: 'Ya está todo conectado',
            allConnectedPrompt: '<muted-text><centered-text>Todo aquí ya está conectado. También puedes <a href="#">sugerir una integración</a>.</centered-text></muted-text>',
        },
        receiptPartners: {
            lyft: {title: 'Lyft'},
            instacart: {title: 'Instacart'},
            doordash: {title: 'DoorDash'},
            americanAirlines: {title: 'American Airlines'},
            united: {title: 'United'},
            delta: {title: 'Delta'},
            kayak: {title: 'KAYAK'},
            uber: {
                subtitle: (organizationName) => (organizationName ? `Conectado a ${organizationName}` : 'Automatice los gastos de viajes y entrega de comidas en toda su organización.'),
                sendInvites: 'Invitar miembros',
                sendInvitesDescription: 'Estos miembros del workspace aún no tienen una cuenta de Uber for Business. Deselecciona cualquier miembro que no desees invitar en este momento.',
                confirmInvite: 'Confirmar invitación',
                manageInvites: 'Administrar invitaciones',
                confirm: 'Confirmar',
                allSet: 'Todo listo',
                readyToRoll: 'Estás listo para empezar',
                takeBusinessRideMessage: 'Toma un viaje de negocios y tus recibos de Uber se importarán a Expensify. ¡Vámonos!',
                all: 'Todos',
                linked: 'Vinculado',
                outstanding: 'Pendiente',
                status: {
                    resend: 'Reenviar',
                    invite: 'Invitar',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED]: 'Vinculado',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED_PENDING_APPROVAL]: 'Pendiente',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.SUSPENDED]: 'Suspendido',
                },
                centralBillingAccount: 'Cuenta de facturación central',
                centralBillingDescription: 'Elija dónde importar todos los recibos de Uber.',
                invitationFailure: 'Error al invitar miembro a Uber for Business',
                autoInvite: 'Invitar a nuevos miembros del espacio de trabajo a Uber para Empresas',
                autoRemove: 'Desactivar miembros del espacio de trabajo eliminados de Uber para Empresas',
                emptyContent: {
                    title: 'No hay invitaciones pendientes',
                    subtitle: '¡Hurra! Buscamos por todas partes y no encontramos ninguna invitación pendiente.',
                },
            },
        },
        perDiem: {
            subtitle: `<muted-text>Establece las tasas per diem para controlar los gastos diarios de los empleados. <a href="${CONST.DEEP_DIVE_PER_DIEM}">Más información</a>.</muted-text>`,
            amount: 'Importe',
            deleteRates: () => ({
                one: 'Eliminar tasa',
                other: 'Eliminar tasas',
            }),
            deletePerDiemRate: 'Eliminar tasa per diem',
            deleteRatesError: 'No pudimos eliminar tus tasas per diem. Inténtalo de nuevo.',
            findPerDiemRate: 'Encontrar tasa per diem',
            areYouSureDelete: () => ({
                one: '¿Estás seguro de que quieres eliminar esta tasa?',
                other: '¿Estás seguro de que quieres eliminar estas tasas?',
            }),
            emptyList: {
                title: 'Per diem',
                subtitle: 'Establece dietas per diem para controlar el gasto diario de los empleados. Importa las tarifas desde una hoja de cálculo para comenzar.',
            },
            requestEmptyList: {
                title: 'Aún no hay tasas de Per diem',
                subtitle: (workspaceName?: string) =>
                    workspaceName
                        ? `${workspaceName} no tiene ninguna tasa de per diem. Pídele a un administrador que añada alguna.`
                        : 'Este espacio de trabajo no tiene ninguna tasa de per diem. Pídele a un administrador que añada alguna.',
                adminSubtitle: 'Añade tasas de per diem para organizar tus gastos.',
            },
            importPerDiemRates: 'Importar tasas de per diem',
            editPerDiemRate: 'Editar la tasa de per diem',
            editPerDiemRates: 'Editar las tasas de per diem',
            editDestinationSubtitle: (destination) => `Actualizar este destino lo modificará para todas las subtasas per diem de ${destination}.`,
            editCurrencySubtitle: (destination) => `Actualizar esta moneda la modificará para todas las subtasas per diem de ${destination}.`,
            missingPerDiemUnit: 'El per diem no está configurado correctamente en este espacio de trabajo. Ponte en contacto con Concierge para obtener ayuda.',
        },
        qbd: {
            exportOutOfPocketExpensesDescription: 'Establezca cómo se exportan los gastos de bolsillo a QuickBooks Desktop.',
            exportOutOfPocketExpensesCheckToggle: 'Marcar los cheques como “imprimir más tarde”',
            exportDescription: 'Configura cómo se exportan los datos de Expensify a QuickBooks Desktop.',
            date: 'Fecha de exportación',
            exportInvoices: 'Exportar facturas a',
            exportExpensifyCard: 'Exportar las transacciones de la tarjeta Expensify como',
            account: 'Cuenta',
            accountDescription: 'Elige dónde contabilizar los asientos contables.',
            accountsPayable: 'Cuentas por Pagar',
            accountsPayableDescription: 'Elige dónde crear las facturas de proveedores.',
            bankAccount: 'Cuenta bancaria',
            notConfigured: 'No configurado',
            bankAccountDescription: 'Elige desde dónde enviar los cheques.',
            creditCardAccount: 'Cuenta de la tarjeta de crédito',
            exportDate: {
                label: 'Fecha de exportación',
                description: 'Usa esta fecha al exportar informes a QuickBooks Desktop.',
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Fecha del último gasto',
                        description: 'Fecha del gasto más reciente en el informe.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Fecha de exportación',
                        description: 'Fecha de exportación del informe a QuickBooks Desktop.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Fecha de envío',
                        description: 'Fecha en la que el informe se envió para aprobación.',
                    },
                },
            },
            exportCheckDescription: 'Crearemos un cheque desglosado para cada informe de Expensify y lo enviaremos desde la cuenta bancaria a continuación.',
            exportJournalEntryDescription: 'Crearemos una entrada contable desglosada para cada informe de Expensify y lo contabilizaremos en la cuenta a continuación.',
            exportVendorBillDescription:
                'Crearemos una factura de proveedor desglosada para cada informe de Expensify y la añadiremos a la cuenta a continuación. Si este periodo está cerrado, lo contabilizaremos el 1º del siguiente periodo abierto.',
            outOfPocketTaxEnabledDescription:
                'QuickBooks Desktop no admite impuestos en las exportaciones de asientos contables. Como tienes impuestos habilitados en tu espacio de trabajo, esta opción de exportación no está disponible.',
            outOfPocketTaxEnabledError: 'Los asientos contables no están disponibles cuando los impuestos están habilitados. Por favor, selecciona otra opción de exportación.',
            accounts: {
                [CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Tarjeta de crédito',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Factura del proveedor',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Asiento contable',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Cheque',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK}Description`]:
                    'Crearemos un cheque desglosado para cada informe de Expensify y lo enviaremos desde la cuenta bancaria a continuación.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}Description`]:
                    "Automáticamente relacionaremos el nombre del comerciante de la transacción con tarjeta de crédito con cualquier proveedor correspondiente en QuickBooks. Si no existen proveedores, crearemos un proveedor asociado 'Credit Card Misc.'.",
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Crearemos una factura de proveedor desglosada para cada informe de Expensify con la fecha del último gasto, y la añadiremos a la cuenta a continuación. Si este periodo está cerrado, lo contabilizaremos el 1º del siguiente periodo abierto.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Elige dónde exportar las transacciones con tarjeta de crédito.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]:
                    'Selecciona el proveedor que se aplicará a todas las transacciones con tarjeta de crédito.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}AccountDescription`]: 'Elige desde dónde enviar los cheques.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Las facturas de proveedores no están disponibles cuando las ubicaciones están habilitadas. Por favor, selecciona otra opción de exportación.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]:
                    'Los cheques no están disponibles cuando las ubicaciones están habilitadas. Por favor, selecciona otra opción de exportación.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Los asientos contables no están disponibles cuando los impuestos están habilitados. Por favor, selecciona otra opción de exportación.',
            },
            noAccountsFound: 'No se encontraron cuentas',
            noAccountsFoundDescription: 'Añade la cuenta en QuickBooks Desktop y sincroniza de nuevo la conexión',
            qbdSetup: 'Configuración de QuickBooks Desktop',
            requiredSetupDevice: {
                title: 'No se puede conectar desde este dispositivo',
                body1: 'Deberás configurar esta conexión desde la computadora que hospeda tu archivo de empresa de QuickBooks Desktop.',
                body2: 'Una vez que estés conectado, podrás sincronizar y exportar desde cualquier lugar.',
            },
            setupPage: {
                title: 'Abre este enlace para conectar',
                body: 'Para completar la configuración, abre el siguiente enlace en la computadora donde se está ejecutando QuickBooks Desktop.',
                setupErrorTitle: '¡Ups! Ha ocurrido un error',
                setupErrorBody: (conciergeLink) =>
                    `<muted-text><centered-text>La conexión con QuickBooks Desktop no está funcionando en este momento. Por favor, inténtalo de nuevo más tarde o <a href="${conciergeLink}">contacta con Concierge</a> si el problema persiste.</centered-text></muted-text>`,
            },
            importDescription: 'Elige que configuraciónes de codificación son importadas desde QuickBooks Desktop a Expensify.',
            classes: 'Clases',
            items: 'Artículos',
            customers: 'Clientes/proyectos',
            exportCompanyCardsDescription: 'Establece cómo se exportan las compras con tarjeta de empresa a QuickBooks Desktop.',
            defaultVendorDescription: 'Establece un proveedor predeterminado que se aplicará a todas las transacciones con tarjeta de crédito al momento de exportarlas.',
            accountsDescription: 'Tu plan de cuentas de QuickBooks Desktop se importará a Expensify como categorías.',
            accountsSwitchTitle: 'Elige importar cuentas nuevas como categorías activadas o desactivadas.',
            accountsSwitchDescription: 'Las categorías activas estarán disponibles para ser escogidas cuando se crea un gasto.',
            classesDescription: 'Elige cómo gestionar las clases de QuickBooks Desktop en Expensify.',
            tagsDisplayedAsDescription: 'Nivel de partida',
            reportFieldsDisplayedAsDescription: 'Nivel de informe',
            customersDescription: 'Elige cómo gestionar los clientes/proyectos de QuickBooks Desktop en Expensify.',
            advancedConfig: {
                autoSyncDescription: 'Expensify se sincronizará automáticamente con QuickBooks Desktop todos los días.',
                createEntities: 'Crear entidades automáticamente',
                createEntitiesDescription: 'Crear automáticamente los registros de proveedor de los empleados en QuickBooks Desktop si aún no existen.',
                fxExpenseAccount: 'Cuenta de comisión por conversión de divisa',
                fxExpenseAccountDescription:
                    'Cuando tu empresa cubra el coste de conversión de divisa en un reembolso pagado en el extranjero, lo añadiremos a la exportación como una línea adicional codificada a esta cuenta.',
            },
            itemsDescription: 'Elige cómo gestionar los elementos de QuickBooks Desktop en Expensify.',
            accountingMethods: {
                label: 'Cuándo Exportar',
                description: 'Elige cuándo exportar los gastos:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando estén aprobados definitivamente',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando estén pagados',
                },
            },
            noVendorsFoundDescription: 'Por favor, añade proveedores en QuickBooks Desktop y sincroniza la conexión de nuevo',
        },
        qbo: {
            connectedTo: 'Conectado a',
            entity: 'Entidad',
            entitySelectDescription: 'Selecciona la entidad con la que sincronizar este espacio de trabajo.',
            connectNewEntity: 'Conectar una entidad nueva',
            importDescription: (integrationName = 'QuickBooks Online') => `Elige que configuraciónes de codificación son importadas desde ${integrationName} a Expensify.`,
            classes: 'Clases',
            locations: 'Lugares',
            customers: 'Clientes/proyectos',
            items: 'Artículos',
            accountsDescription: (integrationName = 'QuickBooks Online') => `Tu plan de cuentas de ${integrationName} se importará a Expensify como categorías.`,
            accountsSwitchTitle: 'Elige importar cuentas nuevas como categorías activadas o desactivadas.',
            accountsSwitchDescription: 'Las categorías activas estarán disponibles para ser escogidas cuando se crea un gasto.',
            classesDescription: (integrationName = 'QuickBooks Online') => `Elige cómo gestionar las clases de ${integrationName} en Expensify.`,
            customersDescription: (integrationName = 'QuickBooks Online') => `Elige cómo gestionar los clientes/proyectos de ${integrationName} en Expensify.`,
            locationsDescription: (integrationName = 'QuickBooks Online') => `Elige cómo gestionar los lugares de ${integrationName} en Expensify.`,
            itemsDescription: (integrationName = 'QuickBooks Online') => `Elige cómo gestionar los artículos de ${integrationName} en Expensify.`,
            locationsLineItemsRestrictionDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} no admite Ubicaciones a nivel de línea para cheques o facturas de proveedores. Si deseas tener ubicaciones a nivel de línea, asegúrate de estar usando asientos contables y gastos con tarjetas de crédito/débito.`,
            taxesDescription: (integrationName = 'QuickBooks Online') => `Elige cómo gestionar los impuestos de ${integrationName} en Expensify.`,
            taxesJournalEntrySwitchNote: (integrationName = 'QuickBooks Online') =>
                `${integrationName} no permite impuestos en los asientos contables. Por favor, cambia la opción de exportación a factura de proveedor o cheque.`,
            exportInvoices: 'Exportar facturas a',
            exportDescription: (integrationName = 'QuickBooks Online') => `Configura cómo se exportan los datos de Expensify a ${integrationName}.`,
            date: 'Fecha de exportación',
            exportExpensifyCard: 'Exportar las transacciones de las tarjetas Expensify como',
            exportDate: {
                label: 'Fecha de exportación',
                description: (integrationName = 'QuickBooks Online') => `Usa esta fecha al exportar informe a ${integrationName}.`,
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Fecha del último gasto',
                        description: 'Fecha del gasto mas reciente en el informe.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Fecha de exportación',
                        description: (integrationName = 'QuickBooks Online') => `Fecha de exportación del informe a ${integrationName}.`,
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Fecha de envío',
                        description: 'Fecha en la que el informe se envió para tu aprobación.',
                    },
                },
            },
            receivable: 'Cuentas por cobrar',
            archive: 'Archivo de cuentas por cobrar',
            exportInvoicesDescription: (integrationName = 'QuickBooks Online') => `Usa esta cuenta al exportar facturas a ${integrationName}.`,
            exportCompanyCardsDescription: (integrationName = 'QuickBooks Online') => `Establece cómo se exportan las compras con tarjeta de empresa a ${integrationName}.`,
            account: 'Cuenta',
            accountDescription: 'Elige dónde contabilizar los asientos contables.',
            vendor: 'Proveedor',
            accountsPayable: 'Cuentas por Pagar',
            accountsPayableDescription: 'Elige dónde crear las facturas de proveedores.',
            bankAccount: 'Cuenta bancaria',
            notConfigured: 'No configurado',
            bankAccountDescription: 'Elige desde dónde enviar los cheques.',
            creditCardAccount: 'Cuenta de la tarjeta de crédito',
            travelBillingDescription: (integrationName = 'QuickBooks Online') =>
                `Los gastos de viaje se exportarán como cargos de tarjeta de crédito a la cuenta de ${integrationName} especificada a continuación.`,
            companyCardsLocationEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} no admite ubicaciones en las exportaciones de facturas de proveedor cuando las ubicaciones se importan como etiquetas. Como tienes ubicaciones importadas como etiquetas en tu espacio de trabajo, esta opción de exportación no está disponible.`,
            exportOutOfPocketExpensesDescription: (integrationName = 'QuickBooks Online') => `Establezca cómo se exportan los gastos de bolsillo a ${integrationName}.`,
            exportCheckDescription: 'Crearemos un cheque desglosado para cada informe de Expensify y lo enviaremos desde la cuenta bancaria a continuación.',
            exportJournalEntryDescription: 'Crearemos una entrada contable desglosada para cada informe de Expensify y lo contabilizaremos en la cuenta a continuación.',
            exportVendorBillDescription:
                'Crearemos una factura de proveedor desglosada para cada informe de Expensify y la añadiremos a la cuenta a continuación. Si este periodo está cerrado, lo contabilizaremos en el día 1 del siguiente periodo abierto.',
            outOfPocketTaxEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} no permite impuestos en las exportaciones de entradas a los asientos contables. Como tienes los impuestos activados en tu espacio de trabajo, esta opción de exportación no está disponible.`,
            outOfPocketTaxEnabledError: 'La anotacion en el diario no está disponible cuando los impuestos están activados. Por favor, selecciona otra opción de exportación diferente.',
            advancedConfig: {
                autoSyncDescription: (integrationName = 'QuickBooks Online') => `Expensify se sincronizará automáticamente con ${integrationName} todos los días.`,
                inviteEmployees: 'Invitar empleados',
                inviteEmployeesDescription: (integrationName = 'QuickBooks Online') => `Importe los registros de los empleados de ${integrationName} e invítelos a este espacio de trabajo.`,
                createEntities: 'Crear entidades automáticamente',
                createEntitiesDescription: (integrationName = 'QuickBooks Online') =>
                    `Crear automáticamente los registros de proveedor de los empleados en ${integrationName} si aún no existen, y crear automáticamente clientes al exportar facturas.`,
                reimbursedReportsDescription: (integrationName = 'QuickBooks Online') =>
                    `Cada vez que se pague un informe utilizando Expensify ACH, se creará el correspondiente pago de la factura en la cuenta de ${integrationName} indicadas a continuación.`,
                qboBillPaymentAccount: (integrationName = 'QuickBooks Online') => `Cuenta de pago de las facturas de ${integrationName}`,
                qboInvoiceCollectionAccount: (integrationName = 'QuickBooks Online') => `Cuenta de cobro de las facturas ${integrationName}`,
                accountSelectDescription: (integrationName = 'QuickBooks Online') => `Elige desde dónde pagar las facturas y crearemos el pago en ${integrationName}.`,
                invoiceAccountSelectorDescription: (integrationName = 'QuickBooks Online') => `Elige dónde recibir los pagos de facturas y crearemos el pago en ${integrationName}.`,
                qboFxExpenseAccount: (integrationName = 'QuickBooks Online') => `Cuenta de comisión por conversión de moneda de ${integrationName}`,
                fxExpenseAccountDescription: (integrationName = 'QuickBooks Online') =>
                    `Cuando tu empresa cubra el coste de conversión de divisa en un pago realizado en el extranjero, registraremos ese coste en esta cuenta en ${integrationName} como un asiento contable.`,
            },
            debitCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Automáticamente relacionaremos el nombre del comerciante de la transacción con tarjeta de débito con cualquier proveedor correspondiente en ${integrationName}. Si no existen proveedores, crearemos un proveedor asociado 'Debit Card Misc.'.`,
            creditCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Automáticamente relacionaremos el nombre del comerciante de la transacción con tarjeta de crédito con cualquier proveedor correspondiente en ${integrationName}. Si no existen proveedores, crearemos un proveedor asociado 'Credit Card Misc.'.`,
            accounts: {
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD]: 'Tarjeta de débito',
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Tarjeta de crédito',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Factura del proveedor',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Asiento contable',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Cheque',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Crearemos una factura de proveedor desglosada para cada informe de Expensify con la fecha del último gasto, y la añadiremos a la cuenta a continuación. Si este periodo está cerrado, lo contabilizaremos en el día 1 del siguiente periodo abierto.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD}AccountDescription`]: 'Elige dónde exportar las transacciones con tarjeta de débito.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Elige dónde exportar las transacciones con tarjeta de crédito.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Selecciona el proveedor que se aplicará a todas las transacciones con tarjeta de crédito.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'Las facturas de proveedores no están disponibles cuando las ubicaciones están habilitadas. Por favor, selecciona otra opción de exportación diferente.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]:
                    'La verificación no está disponible cuando las ubicaciones están habilitadas. Por favor, selecciona otra opción de exportación diferente.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'El asiento de diario no está disponible cuando los impuestos están habilitados. Por favor, selecciona otra opción de exportación diferente.',
            },
            exportDestinationAccountsMisconfigurationError: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Elige una cuenta válida para la exportación de facturas de proveedor',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Elige una cuenta válida para la exportación de asientos contables',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Elige una cuenta válida para la exportación de cheques',
            },
            exportDestinationSetupAccountsInfo: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: (integrationName = 'QuickBooks Online') =>
                    `Para usar la exportación de facturas de proveedor, configura una cuenta receptora de pagos en ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: (integrationName = 'QuickBooks Online') =>
                    `Para usar la exportación de asientos contables, configura una cuenta contable en ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: (integrationName = 'QuickBooks Online') =>
                    `Para usar la exportación de cheques, configura una cuenta bancaria en ${integrationName}`,
            },
            noAccountsFound: 'No se ha encontrado ninguna cuenta',
            noAccountsFoundDescription: (integrationName = 'QuickBooks Online') => `Añade la cuenta en ${integrationName} y sincroniza de nuevo la conexión.`,
            accountingMethods: {
                label: 'Cuándo Exportar',
                description: 'Elige cuándo exportar los gastos:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando estén aprobados definitivamente',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando estén pagados',
                },
            },
        },
        workspaceList: {
            joinNow: 'Únete ahora',
            askToJoin: 'Pedir unirse',
        },
        xero: {
            organization: 'Organización Xero',
            organizationDescription: 'Seleccione la organización en Xero desde la que está importando los datos.',
            importDescription: 'Elija qué configuraciones de codificación se importan de Xero a Expensify.',
            accountsDescription: 'Tu plan de cuentas de Xero se importará a Expensify como categorías.',
            accountsSwitchTitle: 'Elige importar cuentas nuevas como categorías activadas o desactivadas.',
            accountsSwitchDescription: 'Las categorías activas estarán disponibles para ser escogidas cuando se crea un gasto.',
            trackingCategories: 'Categorías de seguimiento',
            trackingCategoriesDescription: 'Elige cómo gestionar categorías de seguimiento de Xero en Expensify.',
            mapTrackingCategoryTo: (categoryName) => `Asignar ${categoryName} de Xero a`,
            mapTrackingCategoryToDescription: (categoryName) => `Elige dónde mapear ${categoryName} al exportar a Xero.`,
            customers: 'Volver a facturar a los clientes',
            customersDescription:
                'Elige si quieres volver a facturar a los clientes en Expensify. Tus contactos de clientes de Xero se pueden etiquetar como gastos, y se exportarán a Xero como una factura de venta.',
            taxesDescription: 'Elige cómo gestionar los impuestos de Xero en Expensify.',
            notImported: 'No importado',
            notConfigured: 'No configurado',
            trackingCategoriesOptions: {
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.DEFAULT]: 'Contacto de Xero por defecto',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.TAG]: 'Etiquetas',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD]: 'Campos de informes',
            },
            exportDescription: 'Configura cómo se exportan los datos de Expensify a Xero.',
            purchaseBill: 'Factura de compra',
            exportDeepDiveCompanyCard:
                'Cada gasto exportado se contabiliza como una transacción bancaria en la cuenta bancaria de Xero que selecciones a continuación. Las fechas de las transacciones coincidirán con las fechas de el extracto bancario.',
            bankTransactions: 'Transacciones bancarias',
            travelBillingDescription: 'Los gastos de viaje se exportarán como transacciones bancarias a la cuenta de Xero especificada a continuación.',
            xeroBankAccount: 'Cuenta bancaria de Xero',
            bankAccount: 'Cuenta bancaria',
            xeroBankAccountDescription: 'Elige dónde se contabilizarán los gastos como transacciones bancarias.',
            exportExpensesDescription: 'Los informes se exportarán como una factura de compra utilizando la fecha y el estado que seleccione a continuación',
            purchaseBillDate: 'Fecha de la factura de compra',
            exportInvoices: 'Exportar facturas como',
            salesInvoice: 'Factura de venta',
            exportInvoicesDescription: 'Las facturas de venta siempre muestran la fecha en la que se envió la factura.',
            advancedConfig: {
                autoSyncDescription: 'Expensify se sincronizará automáticamente con Xero todos los días.',
                purchaseBillStatusTitle: 'Estado de la factura de compra',
                reimbursedReportsDescription:
                    'Cada vez que se pague un informe utilizando Expensify ACH, se creará el correspondiente pago de la factura en la cuenta de Xero indicadas a continuación.',
                xeroBillPaymentAccount: 'Cuenta de pago de las facturas de Xero',
                xeroInvoiceCollectionAccount: 'Cuenta de cobro de las facturas Xero',
                xeroBillPaymentAccountDescription: 'Elige desde dónde pagar las facturas y crearemos el pago en Xero.',
                invoiceAccountSelectorDescription: 'Elige dónde recibir los pagos de facturas y crearemos el pago en Xero.',
                xeroFxExpenseAccount: 'Cuenta de comisión por conversión de divisa de Xero',
                fxExpenseAccountDescription:
                    'Cuando tu empresa cubra el coste de conversión de moneda en un pago realizado en el extranjero, registraremos ese coste en esta cuenta en Xero como una transacción de gasto de dinero.',
            },
            exportDate: {
                label: 'Fecha de la factura de compra',
                description: 'Usa esta fecha al exportar el informe a Xero.',
                values: {
                    [CONST.XERO_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Fecha del último gasto',
                        description: 'Fecha del gasto mas reciente en el informe.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Fecha de exportación',
                        description: 'Fecha de exportación del informe a Xero.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Fecha de envío',
                        description: 'Fecha en la que el informe se envió para su aprobación.',
                    },
                },
            },
            invoiceStatus: {
                label: 'Estado de la factura de compra',
                description: 'Usa este estado al exportar facturas de compra a Xero.',
                values: {
                    [CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT]: 'Borrador',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_APPROVAL]: 'Pendiente de aprobación',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_PAYMENT]: 'Pendiente de pago',
                },
            },
            noAccountsFound: 'No se ha encontrado ninguna cuenta',
            noAccountsFoundDescription: 'Añade la cuenta en Xero y sincroniza de nuevo la conexión',
            noVendorsFoundDescription: 'Por favor, añade proveedores en Xero y sincroniza la conexión de nuevo',
            accountingMethods: {
                label: 'Cuándo Exportar',
                description: 'Elige cuándo exportar los gastos:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando estén aprobados definitivamente',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando estén pagados',
                },
            },
        },
        sageIntacct: {
            preferredExporter: 'Exportador preferido',
            taxSolution: 'Solución fiscal',
            notConfigured: 'No configurado',
            exportDate: {
                label: 'Fecha de exportación',
                description: 'Utilice esta fecha cuando exporte informes a Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Fecha del último gasto',
                        description: 'Fecha del gasto más reciente del informe.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Fecha de exportación',
                        description: 'Fecha en la que se exportó el informe a Sage Intacct.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Fecha de envío',
                        description: 'Fecha de presentación del informe para su aprobación.',
                    },
                },
            },
            reimbursableExpenses: {
                description: 'Establece cómo se exportan los gastos por cuenta propia a Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.EXPENSE_REPORT]: 'Informes de gastos',
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Facturas de proveedores',
                },
            },
            nonReimbursableExpenses: {
                description: 'Establece cómo se exportan las compras con tarjeta de empresa a Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE]: 'Tarjetas de crédito',
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Facturas de proveedores',
                },
            },
            travelBillingDescription: 'Los gastos de viaje se exportarán como cargos de tarjeta de crédito a la cuenta de Sage Intacct especificada a continuación.',
            creditCardAccount: 'Cuenta de tarjeta de crédito',
            defaultVendor: 'Proveedor por defecto',
            defaultVendorDescription: (isReimbursable: boolean) =>
                isReimbursable
                    ? `Establece un proveedor predeterminado que se aplicará a los gastos reembolsables que no tengan un proveedor coincidente en Sage Intacct.`
                    : `Los gastos que no se puedan conciliar con tus proveedores de Sage Intacct se asignarán por defecto a este proveedor.`,
            exportDescription: 'Configure cómo se exportan los datos de Expensify a Sage Intacct.',
            noAccountsFound: 'No se ha encontrado ninguna cuenta',
            noAccountsFoundDescription: 'Añade la cuenta en Sage Intacct y sincroniza de nuevo la conexión',
            autoSync: 'Sincronización automática',
            autoSyncDescription: 'Sincronice Sage Intacct y Expensify automáticamente, todos los días.',
            inviteEmployees: 'Invitar a los empleados',
            inviteEmployeesDescription:
                'Importe los registros de empleados de Sage Intacct e invite a los empleados a este espacio de trabajo. Su flujo de trabajo de aprobación será por defecto la aprobación del gerente y se puede configurar aún más en la página Miembros.',
            syncReimbursedReports: 'Sincronizar informes reembolsados',
            syncReimbursedReportsDescription:
                'Cuando un informe se reembolsa utilizando Expensify ACH, la factura de compra correspondiente se creará en la cuenta de Sage Intacct a continuación.',
            paymentAccount: 'Cuenta de pago Sage Intacct',
            accountingMethods: {
                label: 'Cuándo Exportar',
                description: 'Elige cuándo exportar los gastos:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando estén aprobados definitivamente',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando estén pagados',
                },
            },
            fxExpenseAccount: 'Cuenta de comisión por conversión de divisa de Sage Intacct',
            fxExpenseAccountDescription:
                'Cuando tu empresa cubra el coste de conversión de divisa en un pago realizado en el extranjero, registraremos ese coste en esta cuenta en Sage Intacct como un asiento contable.',
        },
        certinia: {
            title: 'Certinia',
            titleFFA: 'Certinia (FFA)',
            titlePSA: 'Certinia (PSA)',
            company: 'Empresa',
            autoSyncDescription: 'Expensify se sincronizará automáticamente con Certinia cada día.',
            syncReimbursedReportsDescription:
                'Con esta opción habilitada, cada vez que se pague una factura por pagar en FFA, el informe de Expensify relacionado se marcará automáticamente como reembolsado.',
            taxNonBillable: 'Exportar impuestos como no facturables',
            taxNonBillableDescription:
                'Al exportar gastos facturables codificados con tasas de impuestos de Expensify, la parte de impuestos se marcará como no facturable al exportar a Certinia PSA.',
            foreignCurrencyAmount: 'Exportar importe en moneda extranjera',
            foreignCurrencyAmountDescription:
                'Si exportas gastos reembolsables como informes de gastos, exportaremos a Certinia el importe original en moneda extranjera de cada transacción, si existe.',
            exportDescription: 'Configura cómo se exportan los datos de Expensify a Certinia.',
            payableInvoices: 'Facturas por pagar',
            exportStatus: {
                label: 'Estado de factura por pagar',
                values: {
                    [CONST.CERTINIA_EXPORT_STATUS.COMPLETE]: 'Completar',
                    [CONST.CERTINIA_EXPORT_STATUS.IN_PROGRESS]: 'En curso',
                    [CONST.CERTINIA_EXPORT_STATUS.APPROVED]: 'Aprobado',
                    [CONST.CERTINIA_EXPORT_STATUS.SUBMITTED]: 'Enviado',
                },
            },
            reportExportStatus: {
                label: 'Estado del informe de gastos',
                values: {
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.APPROVED]: 'Aprobado',
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.SUBMITTED]: 'Enviado',
                },
            },
            exportDate: {
                label: 'Fecha de factura pagadera',
                values: {
                    [CONST.CERTINIA_EXPORT_DATE.LAST_EXPENSE]: 'Fecha del último gasto',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_SUBMITTED]: 'Fecha de envío del informe',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_EXPORTED]: 'Fecha de exportación',
                },
            },
            exportReimbursable: {
                label: 'Exportar gastos reembolsables como',
                helperText: 'Los gastos marcados como reembolsables se exportarán como facturas por pagar a nombre de la persona empleada.',
            },
            exportNonReimbursable: {label: 'Exportar gastos no reembolsables como'},
            expenseReports: 'Informes de gastos',
            exportReimbursableExpenseReports: {helperText: 'Los gastos marcados como reembolsables se exportarán como informes de gastos emitidos al empleado.'},
            exportNonReimbursableExpenseReports: {helperText: 'Los gastos marcados como no reembolsables se exportarán como informes de gastos emitidos al empleado.'},
            noVendorsFoundDescription: 'Vuelve a sincronizar la conexión después de añadir los proveedores en Certinia.',
            noCompaniesFound: 'No se encontraron empresas',
            noCompaniesFoundDescription: 'Vuelve a sincronizar la conexión después de añadir las empresas en Certinia.',
            prerequisites: {
                title: 'Antes de conectarte',
                installBundle: 'Instala el paquete de Expensify',
                installBundlePSAHeader: 'Para conexiones PSA/SRP:',
                installBundleDescription: 'Instala el paquete de Expensify en Salesforce haciendo clic en este enlace:',
                installBundlePSALink: ({version}: {version: string}) => `Instalar paquete Expensify PSA/SRP (Versión ${version})`,
                installBundleFFAHeader: 'Para conexiones FFA:',
                installBundleFFALink: ({version}: {version: string}) => `Instalar el paquete de Expensify para FFA (versión ${version})`,
                installBundleConfirm: 'He instalado el paquete',
                setupContacts: 'Configura usuario y contactos',
                setupContactsBullet1:
                    'Crea tanto un usuario como un contacto para ti si aún no existen en Certinia, asegurándote de que el correo electrónico coincida con tu correo principal en Expensify.',
                setupContactsBullet2:
                    'Crea contactos para cada empleado que vaya a enviar informes de gastos y para cada aprobador de informes. Asegúrate de que la dirección de correo electrónico de cada contacto corresponda con la dirección de correo electrónico de la cuenta de Expensify del empleado.',
                setupContactsBullet3: 'Configura controles de permisos para tu usuario para cada contacto/recurso.',
                setupContactsConfirm: 'He configurado el usuario y los contactos',
                oauth: 'Inicia sesión con Salesforce',
                oauthDescription: 'Para terminar la configuración, tendrás que iniciar sesión a través de Salesforce y Certinia.\n\nUsa el botón de abajo para continuar.',
                connectButton: 'Conectar con Certinia',
                connectSandboxButton: 'Conectar con Certinia Sandbox',
            },
            import: {
                chartOfAccounts: 'Plan de cuentas',
                chartOfAccountsDescription: 'El plan de cuentas se importa en Expensify como categorías.',
                dimensionMapping: ({n}: {n: number}) => `Dimensión ${n}`,
                dimensions: {dimension1: 'Dimensión 1', dimension2: 'Dimensión 2', dimension3: 'Dimensión 3', dimension4: 'Dimensión 4'},
                doNotMap: 'No asignar',
                doNotMapSubtitle: 'Usar recurso de empleado por defecto',
                mappingTypes: {
                    [CONST.CERTINIA_MAPPING_VALUE.DEFAULT]: 'No asignar',
                    [CONST.CERTINIA_MAPPING_VALUE.TAG]: 'Importado como etiquetas',
                    [CONST.CERTINIA_MAPPING_VALUE.REPORT_FIELD]: 'Importado como campos de informe',
                },
                expenseTypeGlaMappings: 'Asignaciones de GLA por tipo de gasto',
                expenseTypeGlaMappingsDescription: 'Las asignaciones de GLA de tipo de gasto de FinancialForce se importan en Expensify como categorías.',
                tagsMappedTo: 'Las etiquetas deben asignarse a',
                milestones: 'Hitos',
                milestonesDescription: 'Cuando está habilitado, los hitos asociados con proyectos PSA se sincronizan en Expensify.',
                parentTagMappingTypes: {
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS_AND_ASSIGNMENTS]: 'Proyectos y asignaciones',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS]: 'Proyectos',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_ASSIGNMENTS]: 'Asignaciones',
                },
            },
            fxExpenseAccount: 'Cuenta de comisiones por conversión de divisas',
            fxExpenseAccountDescription:
                'Cuando tu empresa cubra el coste de conversión de divisa en un pago realizado en el extranjero, añadiremos ese coste a la factura por pagar como una partida imputada a esta cuenta.',
            noExpenseAccountsFound: 'No se encontraron cuentas',
            noExpenseAccountsFoundDescription: 'Vuelve a sincronizar la conexión después de añadir las cuentas del libro mayor en Certinia.',
        },
        netsuite: {
            subsidiary: 'Subsidiaria',
            subsidiarySelectDescription: 'Elige la subsidiaria de NetSuite de la que deseas importar datos.',
            exportDescription: 'Configura cómo se exportan los datos de Expensify a NetSuite.',
            exportInvoices: 'Exportar facturas a',
            journalEntriesTaxPostingAccount: 'Cuenta de registro de impuestos de asientos contables',
            journalEntriesProvTaxPostingAccount: 'Cuenta de registro de impuestos provinciales de asientos contables',
            foreignCurrencyAmount: 'Exportar importe en moneda extranjera',
            exportToNextOpenPeriod: 'Exportar al siguiente período abierto',
            exportToNextOpenPeriodLockedSubtitle: 'Para desactivar la exportación al siguiente período abierto, primero desactiva la división de exportaciones no reembolsables por período.',
            splitExportsByPostingPeriod: 'Dividir exportaciones por período contable',
            splitExportsByPostingPeriodSubtitle: 'Activa la exportación al siguiente período abierto para habilitar la división de exportaciones no reembolsables por período en NetSuite',
            nonReimbursableJournalPostingAccount: 'Cuenta de registro de diario no reembolsable',
            reimbursableJournalPostingAccount: 'Cuenta de registro de diario reembolsable',
            journalPostingPreference: {
                label: 'Preferencia de registro de asientos contables',
                values: {
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE]: 'Entrada única para cada gasto individual',
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE]: 'Entrada única y detallada para cada informe',
                },
            },
            invoiceItem: {
                label: 'Artículo de la factura',
                values: {
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.CREATE]: {
                        label: 'Crear uno para mí',
                        description: "Crearemos un 'Artículo de línea de factura de Expensify' para ti al exportar (si aún no existe).",
                    },
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT]: {
                        label: 'Seleccionar existente',
                        description: 'Asociaremos las facturas de Expensify al artículo seleccionado a continuación.',
                    },
                },
            },
            exportDate: {
                label: 'Fecha de exportación',
                description: 'Usa esta fecha al exportar informe a NetSuite.',
                values: {
                    [CONST.NETSUITE_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Fecha del último gasto',
                        description: 'Fecha del gasto mas reciente en el informe.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.EXPORTED]: {
                        label: 'Fecha de exportación',
                        description: 'Fecha de exportación del informe a NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.SUBMITTED]: {
                        label: 'Fecha de envío',
                        description: 'Fecha en la que el informe se envió para su aprobación.',
                    },
                },
            },
            creditCardAccount: 'Cuenta de tarjeta de crédito',
            creditCardAccountHelperText: (isSet: boolean) =>
                isSet
                    ? 'Usaremos esta cuenta para tarjetas que no tienen su propia cuenta de exportación.'
                    : 'Elige una cuenta predeterminada. La usaremos para tarjetas que no tienen su propia cuenta de exportación.',
            creditCardChargeDefaultVendorHelperText: (isSet: boolean) =>
                isSet ? 'Usaremos este proveedor para gastos que no tienen un proveedor.' : 'Elige un proveedor predeterminado. Lo usaremos para gastos que no tienen un proveedor.',
            exportDestination: {
                values: {
                    [CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE]: {
                        label: 'Cargos de tarjeta de crédito',
                        nonReimbursableDescription:
                            'Los gastos de tarjetas corporativas se exportarán a NetSuite como cargos individuales de tarjeta de crédito, con la fecha de cada compra.',
                        legacyTaxHelper: 'Los cargos de tarjeta de crédito no admiten el NetSuite legacy tax. Si usas legacy tax, elige otro tipo de exportación.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT]: {
                        label: 'Informes de gastos',
                        reimbursableDescription: 'Los gastos reembolsables se exportarán como informes de gastos a NetSuite.',
                        nonReimbursableDescription: 'Los gastos no reembolsables se exportarán como informes de gastos a NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL]: {
                        label: 'Facturas de proveedores',
                        reimbursableDescription: Str.dedent(`
                            Los gastos reembolsables se exportarán como facturas pagaderas al proveedor especificado en NetSuite.

                            Si deseas establecer un proveedor específico para cada tarjeta, ve a *Configuraciones > Dominios > Tarjetas de Empresa*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Los gastos no reembolsables se exportarán como facturas pagaderas al proveedor especificado en NetSuite.

                            Si deseas establecer un proveedor específico para cada tarjeta, ve a *Configuraciones > Dominios > Tarjetas de Empresa*.
                        `),
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY]: {
                        label: 'Asientos contables',
                        reimbursableDescription: Str.dedent(`
                            Los gastos reembolsables se exportarán como asientos contables a la cuenta especificada en NetSuite.

                            Si deseas establecer un proveedor específico para cada tarjeta, ve a *Configuraciones > Dominios > Tarjetas de Empresa*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            Los gastos no reembolsables se exportarán como asientos contables a la cuenta especificada en NetSuite.

                            Si deseas establecer un proveedor específico para cada tarjeta, ve a *Configuraciones > Dominios > Tarjetas de Empresa*.
                        `),
                        travelDescription: 'Los gastos de viaje se exportarán como asientos contables a la cuenta de NetSuite especificada a continuación.',
                    },
                },
                expenseReportDestinationConfirmDescription:
                    'Si cambias la configuración de exportación de tarjetas de empresa a informes de gastos, los proveedores de NetSuite y las cuentas de publicación para tarjetas individuales se deshabilitarán.\n\nNo te preocupes, aún guardaremos tus selecciones previas en caso de que quieras volver a cambiar más tarde.',
            },
            advancedConfig: {
                autoSyncDescription: 'Expensify se sincronizará automáticamente con NetSuite todos los días.',
                reimbursedReportsDescription:
                    'Cada vez que se pague un informe utilizando Expensify ACH, se creará el correspondiente pago de la factura en la cuenta de NetSuite indicadas a continuación.',
                reimbursementsAccount: 'Cuenta de reembolsos',
                reimbursementsAccountDescription: 'Elija la cuenta bancaria que utilizará para los reembolsos y crearemos el pago asociado en NetSuite.',
                collectionsAccount: 'Cuenta de cobros',
                collectionsAccountDescription: 'Una vez que una factura se marca como pagada en Expensify y se exporta a NetSuite, aparecerá contra la cuenta de abajo.',
                approvalAccount: 'Cuenta de aprobación de cuentas por pagar',
                approvalAccountDescription:
                    'Elija la cuenta con la que se aprobarán las transacciones en NetSuite. Si está sincronizando informes reembolsados, esta es también la cuenta con la que se crearán los pagos de facturas.',
                defaultApprovalAccount: 'Preferencia predeterminada de NetSuite',
                inviteEmployees: 'Invitar empleados y establecer aprobaciones',
                inviteEmployeesDescription:
                    'Importar registros de empleados de NetSuite e invitar a empleados a este espacio de trabajo. Su flujo de trabajo de aprobación será por defecto la aprobación del gerente y se puede configurar más en la página *Miembros*.',
                autoCreateEntities: 'Crear automáticamente empleados/proveedores',
                enableCategories: 'Activar categorías recién importadas',
                customFormID: 'ID de formulario personalizado',
                customFormIDDescription:
                    'Por defecto, Expensify creará entradas utilizando el formulario de transacción preferido configurado en NetSuite. Alternativamente, tienes la opción de designar un formulario de transacción específico para ser utilizado.',
                customFormIDReimbursable: 'Gasto reembolsable',
                customFormIDNonReimbursable: 'Gasto no reembolsable',
                exportReportsTo: {
                    label: 'Nivel de aprobación del informe de gastos',
                    description:
                        'Una vez aprobado un informe de gastos en Expensify y exportado a NetSuite, puede establecer un nivel adicional de aprobación en NetSuite antes de su contabilización.',
                    values: {
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_NONE]: 'Preferencia predeterminada de NetSuite',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_SUPERVISOR_APPROVED]: 'Solo aprobado por el supervisor',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_ACCOUNTING_APPROVED]: 'Solo aprobado por contabilidad',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_BOTH]: 'Aprobado por supervisor y contabilidad',
                    },
                },
                accountingMethods: {
                    label: 'Cuándo Exportar',
                    description: 'Elige cuándo exportar los gastos:',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando estén aprobados definitivamente',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando estén pagados',
                    },
                },
                exportVendorBillsTo: {
                    label: 'Nivel de aprobación de facturas de proveedores',
                    description:
                        'Una vez aprobada una factura de proveedor en Expensify y exportada a NetSuite, puede establecer un nivel adicional de aprobación en NetSuite antes de su contabilización.',
                    values: {
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED_NONE]: 'Preferencia predeterminada de NetSuite',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVAL_PENDING]: 'Aprobación pendiente',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED]: 'Aprobado para publicación',
                    },
                },
                exportJournalsTo: {
                    label: 'Nivel de aprobación de asientos contables',
                    description: 'Una vez aprobado un asiento en Expensify y exportado a NetSuite, puede establecer un nivel adicional de aprobación en NetSuite antes de contabilizarlo.',
                    values: {
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED_NONE]: 'Preferencia predeterminada de NetSuite',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVAL_PENDING]: 'Aprobación pendiente',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED]: 'Aprobado para publicación',
                    },
                },
                error: {
                    customFormID: 'Introduzca un ID numérico válido para el formulario personalizado',
                },
                fxExpenseAccount: 'Cuenta de comisión por conversión de moneda',
                fxExpenseAccountDescription:
                    'Cuando tu empresa cubra el coste de conversión de divisa en un reembolso pagado en el extranjero, registraremos ese coste en la cuenta de NetSuite de abajo como un asiento contable.',
            },
            noAccountsFound: 'No se han encontrado cuentas',
            noAccountsFoundDescription: 'Añade la cuenta en NetSuite y sincroniza la conexión de nuevo',
            noVendorsFoundDescription: 'Añade proveedores en NetSuite y sincroniza la conexión de nuevo',
            exportGuestReportsTo: 'Exportar informes con rol de invitado a',
            matchEmail: 'Coincidir correo electrónico',
            inactiveGuestEntity: 'Registro inactivo',
            inactiveGuestEmployeeDescription: 'Este empleado ya no está activo en NetSuite. Selecciona otro empleado o cambia a Coincidir correo electrónico.',
            inactiveGuestVendorDescription: 'Este proveedor ya no está activo en NetSuite. Selecciona otro proveedor o cambia a Coincidir correo electrónico.',
            noEmployeesFound: 'No se encontraron empleados',
            noEmployeesFoundDescription: 'Añade empleados en NetSuite y sincroniza la conexión de nuevo',
            noItemsFound: 'No se han encontrado artículos de factura',
            noItemsFoundDescription: 'Añade artículos de factura en NetSuite y sincroniza la conexión de nuevo',
            noSubsidiariesFound: 'No se ha encontrado subsidiarias',
            noSubsidiariesFoundDescription: 'Añade la subsidiaria en NetSuite y sincroniza de nuevo la conexión',
            tokenInput: {
                title: 'Netsuite configuración',
                tokenAuthenticationPrompt: {
                    beforeLink: 'O conéctate con',
                    link: 'autenticación basada en tokens',
                    afterLink: '(SOAP) en su lugar.',
                },
                formSteps: {
                    installBundle: {
                        title: 'Instala el paquete de Expensify',
                        description: 'En NetSuite, ir a *Personalización > SuiteBundler > Buscar e Instalar Paquetes* > busca "Expensify" > instala el paquete.',
                    },
                    enableTokenAuthentication: {
                        title: 'Habilitar la autenticación basada en token',
                        description: 'En NetSuite, ir a *Configuración > Empresa > Habilitar Funciones > SuiteCloud* > activar *autenticación basada en token*.',
                    },
                    enableSoapServices: {
                        title: 'Habilitar servicios web SOAP',
                        description: 'En NetSuite, ir a *Configuración > Empresa > Habilitar funciones > SuiteCloud* > habilitar *Servicios Web SOAP*.',
                    },
                    enableOAuth: {
                        title: 'Habilitar OAuth 2.0',
                        description: 'En NetSuite, ve a *Setup > Company > Enable Features > SuiteCloud* y, en *Manage Authentication*, habilita *OAuth 2.0*.',
                    },
                    enableRestWebServices: {
                        title: 'Habilitar servicios web REST',
                        description: 'En NetSuite, ve a *Setup > Company > Enable Features > SuiteCloud* y, en *SuiteTalk (Web Services)*, habilita *REST Web Services*.',
                    },
                    createAccessToken: {
                        title: 'Crear un token de acceso',
                        description:
                            'En NetSuite, ir a *Configuración > Usuarios/Roles > Tokens de Acceso* > crear un token de acceso para la aplicación "Expensify" y tambiém para el rol de "Integración Expensify" o "Administrador".\n\n*Importante:* Asegúrese de guardar el ID y el secreto del Token en este paso. Los necesitará para el siguiente paso.',
                    },
                    enterCredentials: {
                        title: 'Ingresa tus credenciales de NetSuite',
                        formInputs: {
                            netSuiteAccountID: 'ID de Cuenta NetSuite',
                            netSuiteTokenID: 'ID de Token',
                            netSuiteTokenSecret: 'Secreto de Token',
                        },
                        netSuiteAccountIDDescription: 'En NetSuite, ir a *Configuración > Integración > Preferencias de Servicios Web SOAP*.',
                    },
                },
            },
            import: {
                expenseCategories: 'Categorías de gastos',
                expenseCategoriesDescription: 'Las categorías de gastos de NetSuite se importan a Expensify como categorías.',
                crossSubsidiaryCustomers: 'Clientes/proyectos entre subsidiaria',
                importFields: {
                    departments: {
                        title: 'Departamentos',
                        subtitle: 'Elige cómo manejar los *departamentos* de NetSuite en Expensify.',
                    },
                    classes: {
                        title: 'Clases',
                        subtitle: 'Elige cómo manejar las *clases* en Expensify.',
                    },
                    locations: {
                        title: 'Ubicaciones',
                        subtitle: 'Elija cómo manejar *ubicaciones* en Expensify.',
                    },
                },
                customersOrJobs: {
                    title: 'Clientes/proyectos',
                    subtitle: 'Elija cómo manejar los *clientes* y *proyectos* de NetSuite en Expensify.',
                    importCustomers: 'Importar clientes',
                    importJobs: 'Importar proyectos',
                    customers: 'clientes',
                    jobs: 'proyectos',
                    label: (importFields, importType) => `${importFields.join(' y ')}, ${importType}`,
                },
                importTaxDescription: 'Importar grupos de impuestos desde NetSuite.',
                importCustomFields: {
                    chooseOptionBelow: 'Elija una de las opciones siguientes:',
                    label: (importedTypes) => `Importados como ${importedTypes.join(' y ')}`,
                    requiredFieldError: (fieldName) => `Por favor, introduzca el ${fieldName}`,
                    customSegments: {
                        title: 'Segmentos/registros personalizados',
                        addText: 'Añadir segmento/registro personalizado',
                        recordTitle: 'Segmento/registro personalizado',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS,
                        helpLinkText: 'Ver instrucciones detalladas',
                        helpText: ' sobre la configuración de segmentos/registros personalizado.',
                        emptyTitle: 'Añadir un segmento personalizado o un registro personalizado',
                        fields: {
                            segmentName: 'Name',
                            internalID: 'Identificación interna',
                            scriptID: 'ID de guión',
                            mapping: 'Mostrado como',
                            customRecordScriptID: 'ID de columna de transacción',
                        },
                        removeTitle: 'Eliminar segmento/registro personalizado',
                        removePrompt: '¿Está seguro de que desea eliminar este segmento/registro personalizado?',
                        addForm: {
                            customSegmentName: 'nombre de segmento personalizado',
                            customRecordName: 'nombre de registro personalizado',
                            segmentTitle: 'Segmento personalizado',
                            customSegmentAddTitle: 'Añadir segmento personalizado',
                            customRecordAddTitle: 'Añadir registro personalizado',
                            recordTitle: 'Registro personalizado',
                            segmentRecordType: '¿Desea añadir un segmento personalizado o un registro personalizado?',
                            customSegmentNameTitle: '¿Cuál es el nombre del segmento personalizado?',
                            customRecordNameTitle: '¿Cuál es el nombre del registro personalizado?',
                            customSegmentNameFooter: `Puede encontrar los nombres de los segmentos personalizados en NetSuite en la página *Personalizaciones > Vínculos, registros y campos > Segmentos personalizados*.\nn_Para obtener instrucciones más detalladas, [visite nuestro sitio de ayuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customRecordNameFooter: `Puede encontrar nombres de registros personalizados en NetSuite introduciendo el "Campo de columna de transacción" en la búsqueda global.\nn_Para obtener instrucciones más detalladas, [visite nuestro sitio de ayuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentInternalIDTitle: '¿Cuál es la identificación interna?',
                            customSegmentInternalIDFooter: `En primer lugar, asegúrese de que ha habilitado los ID internos en NetSuite en *Inicio > Establecer preferencias > Mostrar ID interno*. *Personalización > Listas, registros y campos > Segmentos personalizados*.\n2. Haga clic en un segmento personalizado. Haga clic en un segmento personalizado. Haga clic en el hipervínculo situado junto a *Tipo de registro personalizado*.\n4. Para obtener instrucciones más detalladas, [visite nuestro sitio de ayuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordInternalIDFooter: `Puede encontrar IDs internos de registros personalizados en NetSuite siguiendo estos pasos:\n\n1. Introduzca "Campos de línea de transacción" en la búsqueda global. Haga clic en un registro personalizado. Para obtener instrucciones más detalladas, [visite nuestro sitio de ayuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentScriptIDTitle: '¿Cuál es el ID del guión?',
                            customSegmentScriptIDFooter: `Puede encontrar IDs de script de segmentos personalizados en NetSuite en: \n\n1. *Personalización > Listas, Registros y Campos > Segmentos Personalizados*.\n2. Haga clic en un segmento personalizado. a. Si desea mostrar el segmento personalizado como una *etiqueta* (a nivel de partida) en Expensify, haga clic en la subpestaña *Columnas de transacción* y utilice el *ID de campo*. b. Si desea mostrar el segmento personalizado como una *etiqueta* (a nivel de partida) en Expensify, haga clic en la subpestaña *Columnas de transacción* y utilice el *ID de campo*. Si desea mostrar el segmento personalizado como un *campo de informe* (a nivel de informe) en Expensify, haga clic en la subpestaña *Transacciones* y utilice el *ID de campo*. Para obtener instrucciones más detalladas, [visite nuestro sitio de ayuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordScriptIDTitle: '¿Cuál es el ID de columna de la transacción?',
                            customRecordScriptIDFooter: `Puede encontrar IDs de script de registro personalizados en NetSuite en:\n\n1. Introduzca "Campos de línea de transacción" en la búsqueda global.\n2. Haga clic en un registro personalizado.\n3. Para obtener instrucciones más detalladas, [visite nuestro sitio de ayuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentMappingTitle: '¿Cómo debería mostrarse este segmento personalizado en Expensify?',
                            customRecordMappingTitle: '¿Cómo debería mostrarse este registro de segmento personalizado en Expensify?',
                        },
                        errors: {
                            uniqueFieldError: (fieldName) => `Ya existe un segmento/registro personalizado con este ${fieldName?.toLowerCase()}`,
                        },
                    },
                    customLists: {
                        title: 'Listas personalizadas',
                        addText: 'Añadir lista personalizada',
                        recordTitle: 'Lista personalizado',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS,
                        helpLinkText: 'Ver instrucciones detalladas',
                        helpText: ' sobre cómo configurar listas personalizada.',
                        emptyTitle: 'Añadir una lista personalizado',
                        fields: {
                            listName: 'Nombre',
                            internalID: 'Identificación interna',
                            transactionFieldID: 'ID del campo de transacción',
                            mapping: 'Mostrado como',
                        },
                        removeTitle: 'Eliminar lista personalizado',
                        removePrompt: '¿Está seguro de que desea eliminar esta lista personalizado?',
                        addForm: {
                            listNameTitle: 'Elija una lista personalizada',
                            transactionFieldIDTitle: '¿Cuál es el ID del campo de transacción?',
                            transactionFieldIDFooter: `Puede encontrar los ID de campo de transacción en NetSuite siguiendo estos pasos:\n\n1. Introduzca "Campos de línea de transacción" en búsqueda global. Introduzca "Campos de línea de transacción" en la búsqueda global.\n2. Haga clic en una lista personalizada.\n3. Para obtener instrucciones más detalladas, [visite nuestro sitio de ayuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            mappingTitle: '¿Cómo debería mostrarse esta lista personalizada en Expensify?',
                        },
                        errors: {
                            uniqueTransactionFieldIDError: `Ya existe una lista personalizada con este ID de campo de transacción`,
                        },
                    },
                },
                importTypes: {
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: {
                        label: 'Predeterminado del empleado NetSuite',
                        description: 'No importado a Expensify, aplicado en exportación',
                        footerContent: (importField) =>
                            `Si usa ${importField} en NetSuite, aplicaremos el conjunto predeterminado en el registro del empleado al exportarlo a Informe de gastos o Entrada de diario.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: {
                        label: 'Etiquetas',
                        description: 'Nivel de línea de pedido',
                        footerContent: (importField) => `Se podrán seleccionar ${importField} para cada gasto individual en el informe de un empleado.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: {
                        label: 'Campos de informe',
                        description: 'Nivel de informe',
                        footerContent: (importField) => `La selección de ${importField} se aplicará a todos los gastos en el informe de un empleado.`,
                    },
                },
            },
        },
        intacct: {
            sageIntacctSetup: 'Sage Intacct configuración',
            prerequisitesTitle: 'Antes de conectar...',
            downloadExpensifyPackage: 'Descargar el paquete Expensify para Sage Intacct',
            followSteps: 'Siga los pasos de nuestras instrucciones Cómo: Instrucciones para conectarse a Sage Intacct',
            enterCredentials: 'Introduzca sus credenciales de Sage Intacct',
            entity: 'Entidad',
            employeeDefault: 'Sage Intacct empleado por defecto',
            employeeDefaultDescription: 'El departamento por defecto del empleado se aplicará a sus gastos en Sage Intacct si existe.',
            displayedAsTagDescription: 'Se podrá seleccionar el departamento para cada gasto individual en el informe de un empleado.',
            displayedAsReportFieldDescription: 'La selección de departamento se aplicará a todos los gastos que figuren en el informe de un empleado.',
            toggleImportTitle: (mappingTitle) => `Elija cómo gestionar Sage Intacct <strong>${mappingTitle}</strong> en Expensify.`,
            expenseTypes: 'Tipos de gastos',
            expenseTypesDescription: 'Los tipos de gastos de Sage Intacct se importan a Expensify como categorías.',
            accountTypesDescription: 'Su plan de cuentas de Sage Intacct se importará a Expensify como categorías.',
            importTaxDescription: 'Importar el tipo impositivo de compra desde Sage Intacct.',
            userDefinedDimensions: 'Dimensiones definidas por el usuario',
            addUserDefinedDimension: 'Añadir dimensión definida por el usuario',
            integrationName: 'Nombre de la integración',
            dimensionExists: 'Ya existe una dimensión con ese nombre.',
            removeDimension: 'Eliminar dimensión definida por el usuario',
            removeDimensionPrompt: 'Está seguro de que desea eliminar esta dimensión definida por el usuario?',
            userDefinedDimension: 'Dimensión definida por el usuario',
            addAUserDefinedDimension: 'Añadir una dimensión definida por el usuario',
            detailedInstructionsLink: 'Ver instrucciones detalladas',
            detailedInstructionsRestOfSentence: ' para añadir dimensiones definidas por el usuario.',
            userDimensionsAdded: () => ({
                one: '1 UDD añadido',
                other: (count: number) => `${count} UDDs añadido`,
            }),
            mappingTitle: (mappingName) => {
                switch (mappingName) {
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.DEPARTMENTS:
                        return 'departamentos';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CLASSES:
                        return 'clases';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.LOCATIONS:
                        return 'lugares';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CUSTOMERS:
                        return 'clientes';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.PROJECTS:
                        return 'proyectos (empleos)';
                    default:
                        return 'asignaciones';
                }
            },
        },
        rillet: {
            rilletSetup: 'Configuración de Rillet',
            enterCredentials: 'Introduce tu clave de API de Rillet',
            howToFindAPIKey:
                '<strong>Encontrar tu clave API.</strong><ol><li>Inicia sesión en Rillet</li><li>Ve a [organization name] -> Configuración de la organización -> Acceso a la API</li><li>Crea una clave API</li><li>Pega la clave API abajo</li></ol>',
            entity: 'Entidad',
            entitySelectDescription: 'Elige la entidad en Rillet desde la que te gustaría importar datos.',
            noEntitiesFound: 'No se han encontrado entidades',
            noEntitiesFoundDescription: 'Añade una entidad en Rillet y sincroniza la conexión de nuevo',
            accountTypesDescription: 'Tus cuentas de Rillet se importarán como categorías.',
            enableNewAccountsTitle: 'Habilitar cuentas recién importadas',
            enableNewAccountsDescription: 'Las nuevas cuentas de Rillet estarán disponibles como categorías.',
            dimensionsImport: 'Todas las dimensiones de Rillet se importan como etiquetas',
            importDescription: 'Elige qué configuraciones de codificación quieres importar desde Rillet.',
            noVendorsFoundDescription: 'Por favor, añade proveedores en Rillet y sincroniza la conexión de nuevo',
            noAccountsFound: 'No se encontraron cuentas',
            noAccountsFoundDescription: 'Por favor, añade cuentas en Rillet y sincroniza la conexión de nuevo',
            exportDescription: 'Configura cómo se exportan los datos de Expensify a Rillet.',
            exportReimbursable: {
                label: 'Exportar gastos reembolsables como',
                values: {
                    REIMBURSEMENT: {label: 'Reembolsos desglosados'},
                    VENDOR_BILL: {label: 'Facturas de proveedor desglosadas'},
                },
                description:
                    'Crearemos una factura de proveedor o un reembolso detallado para cada informe de Expensify. Si el período está cerrado, lo registraremos en el siguiente período abierto.',
            },
            exportDate: {
                label: 'Fecha de impacto en el libro mayor',
                description: 'Usa esta fecha al exportar informes a Rillet.',
                values: {
                    [CONST.RILLET_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Fecha del último gasto',
                        description: 'Fecha del gasto más reciente del informe.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Fecha de exportación',
                        description: 'Fecha en que se exportó el informe a Rillet.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Fecha de envío',
                        description: 'Fecha en que se envió el informe para su aprobación.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Exportar gastos de tarjetas de empresa como',
                values: {[CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE]: {label: 'Tarjetas de crédito'}},
            },
            defaultCompanyCardVendor: {
                label: 'Proveedor predeterminado de la tarjeta de empresa',
                description: 'Elige un proveedor Rillet predeterminado para los gastos que no se asignen automáticamente.',
            },
            companyCardAccount: {label: 'Cuenta de tarjeta de empresa', description: 'Elige dónde exportar las transacciones de las tarjetas de la empresa.'},
            noBankAccountsFound: 'No se encontraron cuentas bancarias',
            noBankAccountsFoundDescription: 'Por favor, añade cuentas bancarias en Rillet y sincroniza la conexión de nuevo',
            autoSyncDescription: 'Sincroniza Rillet y Expensify automáticamente, todos los días. Los informes se sincronizan en tiempo real.',
            accountingMethods: {
                label: 'Método de exportación',
                description: 'Elige cuándo exportar los gastos.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando se aprueben de forma definitiva',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando se paguen',
                },
            },
            syncReimbursedReports: 'Sincronizar informes reembolsados',
            syncReimbursedReportsDescription: 'Cuando un informe se pague mediante ACH o se marque como pagado, se generará un pago en esta cuenta.',
            syncExpensifyCardSettlements: 'Sincronizar liquidaciones de la Tarjeta Expensify',
            settlementAccount: {label: 'Cuenta de liquidación de la Tarjeta Expensify', description: 'Elige tu cuenta de liquidación y crearemos el pago en Rillet.'},
            syncTravelBillingSettlements: 'Sincronizar liquidaciones de facturación de viajes consolidadas',
            travelBillingSettlementAccount: {
                label: 'Cuenta de liquidación de facturación consolidada de viajes',
                description: 'Elige tu cuenta de liquidación y crearemos el pago en Rillet.',
            },
            exportToMultipleAccounts: 'Configura la exportación a varias cuentas',
            cardProgramAccount: {
                label: 'Cuenta del programa de tarjetas',
                description: 'Reemplaza la cuenta del espacio de trabajo para estos programas de tarjetas.',
                descriptionLevel2: 'Sobrescribe la cuenta del espacio de trabajo para este programa de tarjetas.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todos los programas usan la cuenta predeterminada';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programa con cuenta personalizada`;
                    }
                    return `${customAccountsCount} programas con cuentas personalizadas`;
                },
            },
            cardAccount: {
                label: 'Cuenta por tarjeta',
                description: 'Sobrescribe la cuenta del programa para tarjetas individuales.',
                descriptionLevel2: 'Reemplaza la cuenta del programa para estas tarjetas.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todas las tarjetas usan cuentas de programa';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} tarjeta con cuenta personalizada`;
                    }
                    return `${customAccountsCount} tarjetas con cuentas personalizadas`;
                },
            },
            fxExpenseAccount: {
                label: 'Cuenta de comisión por conversión de divisa de Rillet',
                description:
                    'Cuando tu empresa cubra el coste de conversión de divisa en un pago realizado en el extranjero, registraremos ese coste en esta cuenta en Rillet como un asiento contable.',
            },
            reimbursementAccount: {
                label: 'Cuenta de reembolso',
                description: 'Elige dónde exportar los gastos reembolsables.',
                accountRequiredError: 'Selecciona una cuenta de reembolso de Rillet.',
            },
            autoCreateVendor: 'Crear proveedores automáticamente',
            autoCreateVendorDescription: 'Crear automáticamente los registros de proveedor de los empleados en Rillet si aún no existen.',
            achPaymentAccount: {label: 'Cuenta de pago ACH', description: 'Elige desde dónde pagar los informes y crearemos el pago en Rillet.'},
        },
        dualEntry: {
            dualEntrySetup: 'Configuración de DualEntry',
            enterCredentials: 'Introduce tu clave de API de DualEntry',
            howToFindAPIKey:
                '<strong>Encontrar tu clave de API.</strong><ol><li>Inicia sesión en DualEntry</li><li>Ve a [organization name] -> Settings -> Developer access -> API keys</li><li>Crea una clave de API</li><li>Pega la clave de API abajo</li></ol>',
            company: 'Empresa',
            companySelectDescription: 'Elige la empresa en DualEntry desde la que te gustaría importar datos.',
            noCompaniesFound: 'No se han encontrado empresas',
            noCompaniesFoundDescription: 'Por favor, añade una empresa en DualEntry y sincroniza la conexión de nuevo',
            noVendorsFoundDescription: 'Por favor, añade proveedores en DualEntry y sincroniza la conexión de nuevo',
            noAccountsFound: 'No se han encontrado cuentas',
            noAccountsFoundDescription: 'Por favor, añade cuentas en DualEntry y sincroniza la conexión de nuevo',
            accountTypesDescription: 'Tus cuentas de DualEntry se importarán como categorías.',
            enableNewAccountsTitle: 'Habilitar cuentas recién importadas',
            enableNewAccountsDescription: 'Las nuevas cuentas DualEntry estarán disponibles como categorías.',
            classificationsImport: 'Todas las clasificaciones de DualEntry se importan como etiquetas',
            importDescription: 'Elige qué configuraciones de codificación importar desde DualEntry.',
            exportDescription: 'Configura cómo se exportan los datos de Expensify a DualEntry.',
            exportReimbursable: {
                label: 'Exportar gastos reembolsables como',
                values: {
                    [CONST.DUALENTRY_EXPORT_REIMBURSABLE.VENDOR_BILL]: {
                        label: 'Facturas de proveedor',
                    },
                },
            },
            exportDate: {
                label: 'Fecha de factura del proveedor',
                description: 'Usa esta fecha al exportar informes a DualEntry.',
                values: {
                    [CONST.DUALENTRY_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Fecha del último gasto',
                        description: 'Fecha del gasto más reciente del informe.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Fecha de exportación',
                        description: 'Fecha en que se exportó el informe a DualEntry.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Fecha de envío',
                        description: 'Fecha en que se envió el informe para su aprobación.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Exportar gastos de tarjetas de empresa como',
                values: {
                    [CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE.DIRECT_EXPENSE]: {
                        label: 'Gastos directos',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Proveedor predeterminado para todas las tarjetas de empresa',
                description: 'Elige un proveedor DualEntry predeterminado para los gastos que no se asignen automáticamente.',
            },
            companyCardAccount: {
                label: 'Cuenta de tarjeta de empresa',
                description: 'Elige dónde exportar las transacciones de las tarjetas de la empresa.',
            },
            exportToMultipleAccounts: 'Configura la exportación a varias cuentas',
            cardProgramAccount: {
                label: 'Cuenta del programa de tarjetas',
                description: 'Reemplaza la cuenta del espacio de trabajo para estos programas de tarjetas.',
                descriptionLevel2: 'Sobrescribe la cuenta del espacio de trabajo para este programa de tarjetas.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todos los programas usan la cuenta predeterminada';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programa con cuenta personalizada`;
                    }
                    return `${customAccountsCount} programas con cuentas personalizadas`;
                },
            },
            cardAccount: {
                label: 'Cuenta por tarjeta',
                description: 'Sobrescribe la cuenta del programa para tarjetas individuales.',
                descriptionLevel2: 'Reemplaza la cuenta del programa para estas tarjetas.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todas las tarjetas usan cuentas de programa';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} tarjeta con cuenta personalizada`;
                    }
                    return `${customAccountsCount} tarjetas con cuentas personalizadas`;
                },
            },
            autoSyncDescription: 'Sincroniza DualEntry y Expensify automáticamente cada día. Los informes se sincronizan en tiempo real.',
            accountingMethods: {
                label: 'Método de exportación',
                description: 'Elige cuándo exportar los gastos.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando estén aprobados de forma definitiva',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando se paguen',
                },
            },
            autoCreateVendor: 'Crear proveedores automáticamente',
            autoCreateVendorDescription: 'Crear automáticamente los registros de proveedor de los empleados en DualEntry si aún no existen.',
            syncReimbursedReports: 'Sincronizar informes reembolsados',
            syncReimbursedReportsDescription: 'Cuando un informe se pague mediante ACH o se marque como pagado, se generará un pago de factura en esta cuenta.',
            billPaymentAccount: {label: 'Cuenta de pago de facturas', description: 'Elige desde dónde pagar las facturas y crearemos el pago en DualEntry.'},
            fxExpenseAccount: {
                label: 'Cuenta de comisión por conversión de divisa de DualEntry',
                description:
                    'Cuando tu empresa cubra el coste de conversión de divisa en un pago realizado en el extranjero, registraremos ese coste en esta cuenta en DualEntry como un asiento contable.',
            },
            syncExpensifyCardSettlements: 'Sincronizar liquidaciones de la Tarjeta Expensify',
            settlementAccount: {label: 'Cuenta de liquidación de la Tarjeta Expensify', description: 'Elige tu cuenta de liquidación y crearemos el pago en DualEntry.'},
            settlementStream: {
                sync: (currency: string) => `Sincronizar liquidaciones de la Tarjeta Expensify en ${currency}`,
                description: (currency: string) => `Crearemos cada liquidación en ${currency} en DualEntry como una transferencia entre las dos cuentas siguientes.`,
                selectAccountsFirst: 'Selecciona ambas cuentas para activarlo.',
                bankAccount: {
                    label: (currency: string) => `Cuenta de liquidación en ${currency}`,
                    description: (currency: string) => `Elige la cuenta bancaria en ${currency} desde la que se pagan las liquidaciones de tu Tarjeta Expensify.`,
                },
                cardAccount: {
                    label: (currency: string) => `Cuenta de la Tarjeta Expensify en ${currency}`,
                    description: (currency: string) => `Elige la cuenta en ${currency} que registra el saldo de tu Tarjeta Expensify en DualEntry.`,
                },
            },
            syncTravelBillingSettlements: 'Sincronizar liquidaciones de facturación de viajes consolidadas',
            travelBillingSettlementAccount: {
                label: 'Cuenta de liquidación de facturación de viajes consolidada',
                description: 'Elige tu cuenta de liquidación y crearemos el pago en DualEntry.',
            },
            travelBillingPayableAccount: {label: 'Cuenta por pagar de facturación consolidada de viajes'},
        },
        type: {
            free: 'Gratis',
            control: 'Controlar',
            collect: 'Recopilar',
            submit: 'Enviar',
        },
        companyCards: {
            balance: {
                currentBalance: 'Saldo actual',
                remainingLimit: 'Límite restante',
                notAvailable: 'No disponible',
                currentBalanceDescription: ({lastUpdated}: CompanyCardBalanceParams) => `El saldo actual es informado por tu banco y se actualizó por última vez el ${lastUpdated}.`,
                remainingLimitDescription: ({lastUpdated}: CompanyCardBalanceParams) => `El límite restante lo informa tu banco y se actualizó por última vez el ${lastUpdated}.`,
                currentBalanceDescriptionNoTimestamp: 'Tu banco informa del saldo actual.',
                remainingLimitDescriptionNoTimestamp: 'El límite restante lo indica tu banco.',
            },
            addCards: 'Añadir tarjetas',
            selectCards: 'Seleccionar tarjetas',
            fromOtherWorkspaces: 'De otros espacios de trabajo',
            addWorkEmail: 'Añade tu correo electrónico de trabajo',
            addWorkEmailDescription:
                'Añade tu correo electrónico del trabajo y establécelo como tu método de contacto principal para poder usar los feeds existentes de otros espacios de trabajo.',
            error: {
                workspaceFeedsCouldNotBeLoadedTitle: 'Error al cargar las fuentes de tarjetas del espacio de trabajo',
                workspaceFeedsCouldNotBeLoadedMessage:
                    'Ocurrió un error al cargar las fuentes de tarjetas del espacio de trabajo. Por favor, inténtelo de nuevo o contacte a su administrador.',
                feedCouldNotBeLoadedTitle: 'Error al cargar esta fuente de tarjetas',
                feedCouldNotBeLoadedMessage: 'Ocurrió un error al cargar esta fuente de tarjetas. Por favor, inténtelo de nuevo o contacte a su administrador.',
            },
            addNewCard: {
                other: 'Otros',
                fileImport: 'Importar transacciones desde un archivo',
                fileImportDescription: 'Una opción manual si tu banco no puede enviar un feed.',
                createFileFeedHelpText: {
                    instructionStart: 'En la página siguiente, subirás un CSV con las transacciones de tu tarjeta. ',
                    templateLink: 'Descarga nuestra plantilla',
                    instructionMiddle: ' o consulta nuestra ',
                    helpGuideLink: 'guía de ayuda',
                    instructionEnd: ' antes de subirlo.',
                },
                companyCardLayoutName: 'Nombre del layout de la tarjeta de empresa',
                cardLayoutNameRequired: 'El nombre del layout de la tarjeta de empresa es requerido',
                downloadTemplate: 'Descarga nuestra plantilla',
                cardProviders: {
                    gl1025: 'Tarjetas de empresa American Express',
                    cdf: 'Tarjetas comerciales Mastercard',
                    vcf: 'Tarjetas comerciales Visa',
                    stripe: 'Tarjetas comerciales Stripe',
                },
                yourCardProvider: `¿Quién es su proveedor de tarjetas?`,
                whoIsYourBankAccount: '¿Cuál es tu banco?',
                whereIsYourBankLocated: '¿Dónde está ubicado tu banco?',
                howDoYouWantToConnect: '¿Cómo deseas conectarte a tu banco?',
                learnMoreAboutOptions: `<muted-text>Obtén más información sobre estas <a href="${CONST.COMPANY_CARDS_CONNECT_CREDIT_CARDS_HELP_URL}">opciones</a>.</muted-text>`,
                commercialFeedDetails: 'Requiere configuración con tu banco. Esto suele ser utilizado por empresas más grandes y a menudo es la mejor opción si calificas.',
                commercialFeedPlaidDetails: 'Requiere configurarlo con tu banco, pero te guiaremos. Esto suele estar limitado a empresas más grandes.',
                directFeedDetails: 'El enfoque más simple. Conéctate de inmediato usando tus credenciales maestras. Este método es el más común.',
                enableFeed: {
                    title: (provider) => `Habilita tu feed ${provider}`,
                    heading:
                        'Tenemos una integración directa con el emisor de su tarjeta y podemos importar los datos de sus transacciones a Expensify de forma rápida y precisa.\n\nPara empezar, simplemente:',
                    visa: 'Contamos con integraciones globales con Visa, aunque la elegibilidad varía según el banco y el programa de la tarjeta.\n\nTPara empezar, simplemente:',
                    mastercard: 'Contamos con integraciones globales con Mastercard, aunque la elegibilidad varía según el banco y el programa de la tarjeta.\n\nPara empezar, simplemente:',
                    vcf: `1. Visite [este artículo de ayuda](${CONST.COMPANY_CARDS_VISA_COMMERCIAL_CARD_HELP}) para obtener instrucciones detalladas sobre cómo configurar sus tarjetas comerciales Visa.\n\n2. Póngase en contacto con su banco para comprobar que admiten un feed personalizado para su programa, y pídales que lo activen.\n\n3. *Una vez que el feed esté habilitado y tengas sus datos, pasa a la siguiente pantalla.*`,
                    gl1025: `1. Visite [este artículo de ayuda](${CONST.COMPANY_CARDS_AMEX_COMMERCIAL_CARD_HELP}) para saber si American Express puede habilitar un feed personalizado para su programa.\n\n2. Una vez activada la alimentación, Amex le enviará una carta de producción.\n\n3. *Una vez que tenga la información de alimentación, continúe con la siguiente pantalla.*`,
                    cdf: `1. Visite [este artículo de ayuda](${CONST.COMPANY_CARDS_MASTERCARD_COMMERCIAL_CARDS}) para obtener instrucciones detalladas sobre cómo configurar sus tarjetas comerciales Mastercard.\n\n 2. Póngase en contacto con su banco para verificar que admiten un feed personalizado para su programa, y pídales que lo habiliten.\n\n3. *Una vez que el feed esté habilitado y tengas sus datos, pasa a la siguiente pantalla.*`,
                    stripe: `1. Visita el Panel de Stripe y ve a [Configuraciones](${CONST.COMPANY_CARDS_STRIPE_HELP}).\n\n2. En Integraciones de Productos, haz clic en Habilitar junto a Expensify.\n\n3. Una vez que la fuente esté habilitada, haz clic en Enviar abajo y comenzaremos a añadirla.`,
                },
                whatBankIssuesCard: '¿Qué banco emite estas tarjetas?',
                enterNameOfBank: 'Introduzca el nombre del banco',
                feedDetails: {
                    vcf: {
                        title: '¿Cuáles son los datos de alimentación de Visa?',
                        processorLabel: 'ID del procesador',
                        bankLabel: 'Identificación de la institución financiera (banco)',
                        companyLabel: 'Empresa ID',
                        helpLabel: '¿Dónde encuentro estos IDs?',
                    },
                    gl1025: {
                        title: `¿Cuál es el nombre del archivo de entrega de Amex?`,
                        fileNameLabel: 'Nombre del archivo de entrega',
                        helpLabel: '¿Dónde encuentro el nombre del archivo de entrega?',
                    },
                    cdf: {
                        title: `¿Cuál es el identificador de distribución de Mastercard?`,
                        distributionLabel: 'ID de distribución',
                        helpLabel: '¿Dónde encuentro el ID de distribución?',
                    },
                },
                amexCorporate: 'Seleccione esto si el frente de sus tarjetas dice “Corporativa”',
                amexBusiness: 'Seleccione esta opción si el frente de sus tarjetas dice “Negocios”',
                amexPersonal: 'Selecciona esta opción si tus tarjetas son personales',
                error: {
                    pleaseSelectProvider: 'Seleccione un proveedor de tarjetas antes de continuar',
                    pleaseSelectBankAccount: 'Seleccione una cuenta bancaria antes de continuar',
                    pleaseSelectBank: 'Seleccione una bancaria antes de continuar',
                    pleaseSelectCountry: 'Seleccione un país antes de continuar',
                    pleaseSelectFeedType: 'Seleccione un tipo de pienso antes de continuar',
                },
                exitModal: {
                    title: '¿Algo no funciona?',
                    prompt: 'Notamos que no terminaste de añadir tus tarjetas. Si encontraste un problema, háznoslo saber para que podamos ayudarte a solucionarlo.',
                    confirmText: 'Informar problema',
                    cancelText: 'Saltar',
                },
                csvColumns: {
                    cardNumber: 'Número de la tarjeta',
                    cardName: 'Nombre de la tarjeta',
                    postedDate: 'Fecha',
                    merchant: 'Comercio',
                    amount: 'Importe',
                    currency: 'Moneda',
                    ignore: 'Ignorar',
                    originalTransactionDate: 'Fecha original de la transacción',
                    originalAmount: 'Importe de la compra',
                    originalCurrency: 'Moneda de la compra',
                    comment: 'Descripción',
                    category: 'Categoría',
                    tag: 'Etiqueta',
                    uniqueID: 'ID única',
                },
                csvErrors: {
                    requiredColumns: (missingColumns: string) => `Por favor, asigna una columna a cada uno de los atributos: ${missingColumns}.`,
                    duplicateColumns: (duplicateColumn: string) => `¡Ups! Has asignado un solo campo ("${duplicateColumn}") a múltiples columnas. Por favor, revisa y vuelve a intentarlo.`,
                    cardIdentityColumn: 'Asocia un número de tarjeta o un nombre de tarjeta para que las transacciones puedan vincularse a una tarjeta.',
                },
                duplicateFeedModal: {title: 'Feed de tarjeta ya conectado', prompt: 'No puedes añadir el mismo flujo de tarjeta al mismo espacio de trabajo dos veces.'},
            },
            statementCloseDate: {
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH]: 'Último día del mes',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH]: 'Último día hábil del mes',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.CUSTOM_DAY_OF_MONTH]: 'Día personalizado del mes',
            },
            reimbursable: {
                title: 'Reembolsable',
                description: 'Elige cómo se deben crear las transacciones de tarjeta. Las nuevas transacciones seguirán estas reglas.',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES]: 'Siempre reembolsable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES}Description`]: 'Siempre se reembolsa a los empleados',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO]: 'Siempre no reembolsable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO}Description`]: 'Nunca se reembolsa a los empleados',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES]: 'Reembolsable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES}Description`]: 'Se reembolsa a los empleados con más frecuencia',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO]: 'No reembolsable',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO}Description`]: 'Se reembolsa a los empleados de forma ocasional',
            },
            assign: 'Asignar',
            assignCard: 'Asignar tarjeta',
            findCompanyCard: 'Encontrar tarjeta de empresa',
            cardNumber: 'Número de la tarjeta',
            commercialFeed: 'Fuente comercial',
            feedName: (feedName) => `Tarjetas ${feedName}`,
            deletedFeed: 'Feed eliminado',
            directFeed: 'Fuente directa',
            whoNeedsCardAssigned: '¿Quién necesita una tarjeta?',
            chooseTheCardholder: 'Elige el titular de la tarjeta',
            pleaseSelectACardholder: 'Selecciona un titular de la tarjeta para continuar',
            chooseCard: 'Elige una tarjeta',
            chooseCardFor: (assignee) => `Elige una tarjeta para <strong>${assignee}</strong>. ¿No encuentras la tarjeta que buscas? <concierge-link>Avísanos.</concierge-link>`,
            noActiveCards: 'No hay tarjetas activas en este feed',
            somethingMightBeBroken:
                '<muted-text><centered-text>O algo podría estar roto. De cualquier manera, si tienes alguna pregunta, <concierge-link>contacta a Concierge</concierge-link>.</centered-text></muted-text>',
            chooseTransactionStartDate: 'Elige una fecha de inicio de transacciones',
            startDateDescription: 'Importaremos todas las transacciones desde esta fecha en adelante. Si no se especifica una fecha, iremos tan atrás como lo permita tu banco.',
            editStartDateDescription:
                'Elige una nueva fecha de inicio de transacciones. Sincronizaremos todas las transacciones a partir de esa fecha, excepto las que ya hayamos importado.',
            bulkEditStartDateDescription:
                'Elige una fecha de inicio de transacciones para todas las tarjetas seleccionadas. Sincronizaremos las transacciones a partir de esa fecha, excepto las que ya hayamos importado.',
            bulkStartDateUpdated: 'Fecha de inicio de transacciones actualizada',
            fromTheBeginning: 'Desde el principio',
            customStartDate: 'Fecha de inicio personalizada',
            customCloseDate: 'Fecha de cierre personalizada',
            letsDoubleCheck: 'Verifiquemos que todo esté bien.',
            confirmationDescription: 'Comenzaremos a importar transacciones inmediatamente.',
            card: 'Tarjeta',
            cardName: 'Nombre de la tarjeta',
            brokenConnectionError:
                '<rbr>La conexión de la fuente de tarjetas está rota. Por favor, <a href="#">inicia sesión en tu banco</a> para que podamos restablecer la conexión.</rbr>',
            assignedCard: (assignee, link) => `ha asignado a ${assignee} una ${link}! Las transacciones importadas aparecerán en este chat.`,
            companyCard: 'tarjeta de empresa',
            chooseCardFeed: 'Elige feed de tarjetas',
            ukRegulation:
                'Expensify Limited es un agente de Plaid Financial Ltd., una institución de pago autorizada y regulada por la Financial Conduct Authority conforme al Reglamento de Servicios de Pago de 2017 (Número de Referencia de la Firma: 804718). Plaid te proporciona servicios regulados de información de cuentas a través de Expensify Limited como su agente.',
            assignCardFailedError: 'Error al asignar la tarjeta.',
            unassignCardFailedError: 'Error al desasignar la tarjeta.',
            cardAlreadyAssignedError: 'Esta tarjeta ya está asignada a un usuario en otro espacio de trabajo.',
            importTransactions: {
                title: 'Importar transacciones desde archivo',
                description: 'Por favor, ajusta la configuración de archivo que se aplicará al importar.',
                cardDisplayName: 'Nombre de la tarjeta',
                currency: 'Moneda',
                transactionsAreReimbursable: 'Las transacciones son reembolsables',
                flipAmountSign: 'Invertir el signo del importe',
                importButton: 'Importar transacciones',
            },
            assignNewCards: {
                title: 'Asignar nuevas tarjetas',
                description: 'Obtén las últimas tarjetas para asignar desde tu banco',
            },
            unavailableCard: 'Tarjeta no disponible',
        },
        expensifyCard: {
            issueAndManageCards: 'Emitir y gestionar Tarjetas Expensify',
            getStartedIssuing: 'Empieza emitiendo tu primera tarjeta virtual o física.',
            verificationInProgress: 'Verificación en curso...',
            verifyingTheDetails: 'Estamos verificando algunos detalles. Concierge te avisará cuando las tarjetas de Expensify estén listas para emitirse.',
            disclaimer:
                'La tarjeta comercial Expensify Visa® es emitida por The Bancorp Bank, N.A., miembro de la FDIC, en virtud de una licencia de Visa U.S.A. Inc. y no puede utilizarse en todos los comercios que aceptan tarjetas Visa. Apple® y el logotipo de Apple® son marcas comerciales de Apple Inc. registradas en EE.UU. y otros países. App Store es una marca de servicio de Apple Inc. Google Play y el logotipo de Google Play son marcas comerciales de Google LLC.',
            euUkDisclaimer:
                'Las tarjetas proporcionadas a residentes del EEE son emitidas por Transact Payments Malta Limited, y las proporcionadas a residentes del Reino Unido son emitidas por Transact Payments Limited con licencia de Visa Europe Limited. Transact Payments Malta Limited está debidamente autorizada y regulada por la Autoridad de Servicios Financieros de Malta como Institución Financiera, de conformidad con la Ley de Instituciones Financieras de 1994. Número de registro: C 91879. Transact Payments Limited está autorizada y regulada por la Comisión de Servicios Financieros de Gibraltar.',
            issueCard: 'Emitir tarjeta',
            exportAsCSV: 'Exportar como CSV',
            csvColumnType: 'Tipo',
            csvColumnLimitType: 'Tipo de límite',
            csvColumnLimit: 'Límite',
            findCard: 'Encontrar tarjeta',
            newCard: 'Nueva tarjeta',
            name: 'Nombre',
            lastFour: '4 últimos',
            statusPendingOrder: 'Pedido pendiente',
            statusShipped: 'Enviada',
            statusActive: 'Activa',
            statusInactive: 'Inactiva',
            limit: 'Limite',
            currentBalance: 'Saldo actual',
            currentBalanceDescription:
                'El saldo actual es la suma de todas las transacciones contabilizadas con la Tarjeta Expensify que se han producido desde la última fecha de liquidación.',
            balanceWillBeSettledOn: (settlementDate) => `El saldo se liquidará el ${settlementDate}.`,
            settleBalance: 'Liquidar saldo',
            settleBalanceConfirmationTitle: '¿Liquidar saldo?',
            settleBalanceConfirmationPrompt: 'Esto liquidará tu saldo actual el próximo día hábil. Una vez completado, el importe se sumará de nuevo a tu límite restante.',
            cardLimit: 'Límite de la tarjeta',
            remaining: 'Restante',
            remainingLimit: 'Límite restante',
            requestLimitIncrease: 'Solicitar aumento de límite',
            remainingLimitDescription:
                'A la hora de calcular tu límite restante, tenemos en cuenta una serie de factores: su antigüedad como cliente, la información relacionada con tu negocio que nos facilitaste al darte de alta y el efectivo disponible en tu cuenta bancaria comercial. Tu límite restante puede fluctuar a diario.',
            earnedCashback: 'Reembolso',
            earnedCashbackDescription: 'El saldo de devolución se basa en el gasto mensual realizado con la tarjeta Expensify en tu espacio de trabajo.',
            issueNewCard: 'Emitir nueva tarjeta',
            finishSetup: 'Terminar configuración',
            chooseBankAccount: 'Elegir cuenta bancaria',
            chooseExistingBank: 'Elige una cuenta bancaria comercial existente para pagar el saldo de su Tarjeta Expensify o añade una nueva cuenta bancaria.',
            chooseExistingBankForTravelBilling: 'Elige una cuenta bancaria empresarial existente para pagar tu saldo de Facturación de Viajes Consolidada o añade una nueva cuenta bancaria',
            accountEndingIn: 'Cuenta terminada en',
            addNewBankAccount: 'Añadir nueva cuenta bancaria',
            settlementAccount: 'Cuenta de liquidación',
            settlementAccountDescription: 'Elige una cuenta para pagar el saldo de tu Tarjeta Expensify.',
            settlementAccountInfo: (reconciliationAccountSettingsLink, accountNumber) =>
                `Asegúrate de que esta cuenta coincide con tu <a href="${reconciliationAccountSettingsLink}">Cuenta de conciliación</a> (${accountNumber}) para que Reconciliación Continua funcione correctamente.`,
            settlementFrequency: 'Frecuencia de liquidación',
            settlementFrequencyDescription: 'Elige con qué frecuencia pagarás el saldo de tu Tarjeta Expensify',
            settlementFrequencyInfo:
                'Si deseas cambiar a la liquidación mensual, deberás conectar tu cuenta bancaria a través de Plaid y tener un historial de saldo positivo en los últimos 90 días.',
            monthlySettlementDate: (date: string) => `Las Tarjetas Expensify se liquidarán el ${date} de cada mes.`,
            applyCashbackToBill: 'Aplicar reembolso a mi factura de Expensify',
            applyCashbackToBillDescription: 'El reembolso de la Tarjeta Expensify se utilizará para el pago de tu factura de Expensify.',
            frequency: {
                daily: 'Cada día',
                monthly: 'Mensual',
            },
            cardDetails: 'Datos de la tarjeta',
            virtual: 'Virtual',
            physical: 'Física',
            deactivate: 'Desactivar tarjeta',
            changeCardLimit: 'Modificar el límite de la tarjeta',
            changeLimit: 'Modificar límite',
            smartLimitWarning: (limit) => `Si cambias el límite de esta tarjeta a ${limit}, las nuevas transacciones serán rechazadas hasta que apruebes antiguos gastos de la tarjeta.`,
            monthlyLimitWarning: (limit) => `Si cambias el límite de esta tarjeta a ${limit}, las nuevas transacciones serán rechazadas hasta el próximo mes.`,
            fixedLimitWarning: (limit) => `Si cambias el límite de esta tarjeta a ${limit}, se rechazarán las nuevas transacciones.`,
            changeCardLimitType: 'Modificar el tipo de límite de la tarjeta',
            changeLimitType: 'Modificar el tipo de límite',
            changeCardSmartLimitTypeWarning: (limit) =>
                `Si cambias el tipo de límite de esta tarjeta a Límite inteligente, las nuevas transacciones serán rechazadas porque ya se ha alcanzado el límite de ${limit} no aprobado.`,
            changeCardMonthlyLimitTypeWarning: (limit) =>
                `Si cambias el tipo de límite de esta tarjeta a Mensual, las nuevas transacciones serán rechazadas porque ya se ha alcanzado el límite de ${limit} mensual.`,
            addShippingDetails: 'Añadir detalles de envío',
            addPersonalDetails: 'Añadir datos personales',
            issuedCard: (assignee) => `emitió a ${assignee} una Tarjeta Expensify. La tarjeta llegará en 2-3 días laborables.`,
            issuedCardNoShippingDetails: (assignee) => `emitió a ${assignee} una Tarjeta Expensify. La tarjeta se enviará una vez que se confirmen los detalles de envío.`,
            issuedCardVirtual: (assignee, link) => `emitió a ${assignee} una ${link} virtual. La tarjeta puede utilizarse inmediatamente.`,
            addedShippingDetails: (assignee) => `${assignee} agregó los detalles de envío. La Tarjeta Expensify llegará en 2-3 días hábiles.`,
            replacedCard: (assignee) => `${assignee} reemplazó su Tarjeta Expensify. La nueva tarjeta llegará en 2-3 días hábiles.`,
            replacedVirtualCard: (assignee, link) => `${assignee} reemplazó su Tarjeta Expensify virtual! La ${link} puede utilizarse inmediatamente.`,
            card: 'tarjeta',
            replacementCard: 'tarjeta de reemplazo',
            verifyingHeader: 'Verificando',
            bankAccountVerifiedHeader: 'Cuenta bancaria verificada',
            verifyingBankAccount: 'Verificando cuenta bancaria...',
            verifyingBankAccountDescription: 'Por favor, espere mientras confirmamos que esta cuenta se puede utilizar para emitir tarjetas Expensify.',
            bankAccountVerified: '¡Cuenta bancaria verificada!',
            bankAccountVerifiedDescription: 'Ahora puedes emitir tarjetas de Expensify para los miembros de tu espacio de trabajo.',
            oneMoreStep: 'Un paso más',
            oneMoreStepDescription: 'Parece que tenemos que verificar manualmente tu cuenta bancaria. Dirígete a Concierge, donde te esperan las instrucciones.',
            gotIt: 'Entendido',
            goToConcierge: 'Ir a Concierge',
            noCardFeedsAvailable: 'No hay feeds de tarjetas disponibles',
            noCardFeedsAvailableDescription: 'No hay feeds de tarjetas disponibles para este espacio de trabajo.',
            addCardFeed: 'Añadir flujo de tarjeta',
            shareCardFeedPrompt: 'Confirma que quieres compartir este flujo de tarjetas y transacciones con los administradores de este espacio de trabajo.',
        },
        categories: {
            deleteCategories: 'Eliminar categorías',
            deleteCategoriesPrompt: '¿Estás seguro de que quieres eliminar estas categorías?',
            deleteCategory: 'Eliminar categoría',
            deleteCategoryPrompt: '¿Estás seguro de que quieres eliminar esta categoría?',
            disableCategories: 'Desactivar categorías',
            disableCategory: 'Desactivar categoría',
            enableCategories: 'Activar categorías',
            enableCategory: 'Activar categoría',
            defaultSpendCategories: 'Categorías de gasto predeterminadas',
            spendCategoriesDescription: 'Personaliza cómo se categorizan los gastos de los comerciantes para las transacciones con tarjeta de crédito y los recibos escaneados.',
            deleteFailureMessage: 'Se ha producido un error al intentar eliminar la categoría. Por favor, inténtalo más tarde.',
            categoryName: 'Nombre de la categoría',
            requiresCategory: 'Los miembros deben clasificar todos los gastos',
            autoCategorizeNewExpenses: 'Categorizar automáticamente los gastos nuevos',
            enableAtLeastOneCategory: 'Activa al menos una categoría.',
            showCategoryGLCodes: 'Mostrar códigos GL al categorizar gastos',
            needCategoryForExportToIntegration: (connectionName) => `Todos los gastos deben estar categorizados para poder exportar a ${connectionName}.`,
            subtitle: 'Obtén una visión general de dónde te gastas el dinero. Utiliza las categorías predeterminadas o añade las tuyas propias.',
            emptyCategories: {
                title: 'Todavía no hay categorías',
                subtitle: 'Añade una categoría para organizar tu gasto.',
                subtitleWithAccounting: (accountingPageURL, canManage = true) =>
                    `<muted-text><centered-text>Tus categorías se están importando actualmente desde una conexión de contabilidad.${canManage ? ` Dirígete a <a href="${accountingPageURL}">contabilidad</a> para hacer cualquier cambio.` : ''}</centered-text></muted-text>`,
            },
            updateFailureMessage: 'Se ha producido un error al intentar eliminar la categoría. Por favor, inténtalo más tarde.',
            createFailureMessage: 'Se ha producido un error al intentar crear la categoría. Por favor, inténtalo más tarde.',
            addCategory: 'Añadir categoría',
            createCategoryFromSearch: (categoryName: string) => `Crear categoría «${categoryName}»`,
            availableToMember: (memberName: string) => `Disponible para ${memberName}`,
            notAvailableToMember: (memberName: string) => `No disponible para ${memberName}`,
            editCategory: 'Editar categoría',
            editCategories: 'Editar categorías',
            findCategory: 'Encontrar categoría',
            categoryRequiredError: 'Lo nombre de la categoría es obligatorio',
            existingCategoryError: 'Ya existe una categoría con este nombre',
            invalidCategoryName: 'Lo nombre de la categoría es invalido',
            importedFromAccountingSoftware: 'Categorías importadas desde',
            payrollCode: 'Código de nómina',
            updatePayrollCodeFailureMessage: 'Se produjo un error al actualizar el código de nómina, por favor intente nuevamente',
            glCode: 'Código de Libro Mayor',
            updateGLCodeFailureMessage: 'Se produjo un error al actualizar el código de Libro Mayor. Inténtelo nuevamente.',
            importCategories: 'Importar categorías',
            cannotDeleteOrDisableAllCategories: {
                title: 'No se pueden eliminar ni deshabilitar todas las categorías',
                description: `Debe quedar al menos una categoría habilitada porque tu espacio de trabajo requiere categorías.`,
            },
            visibleTo: 'Visible para',
            editVisibility: 'Editar visibilidad',
            membersCount: ({count}: {count: number}) => ({
                one: '1 miembro',
                other: `${count} miembros`,
            }),
            visibleToDescription: ({categoryName}: {categoryName: string}) => `Elige qué miembros pueden usar la categoría ${categoryName} al enviar gastos.`,
            bulkVisibleToDescription: 'Elige qué miembros pueden usar estas categorías al enviar gastos.',
            cannotDisableCategoryForMembers: {
                title: ({categoryName}: {categoryName: string}) => `No se puede desactivar ${categoryName}`,
                bulkTitle: 'No se pueden deshabilitar estas categorías',
                removeAccessTitle: ({categoryName}: {categoryName: string}) => `No se puede eliminar el acceso a ${categoryName}`,
                bulkRemoveAccessTitle: 'No se puede eliminar el acceso a estas categorías',
                description: ({count}: {count: number}) => ({
                    one: '1 miembro se quedaría sin categorías para elegir. Actualiza la visibilidad de sus categorías y vuelve a intentarlo:',
                    other: `${count} miembros se quedarían sin categorías para elegir. Actualiza la visibilidad de sus categorías y vuelve a intentarlo:`,
                }),
                andMore: ({count}: {count: number}) => `y ${count} más`,
            },
        },
        moreFeatures: {
            subtitle: 'Utiliza los botones de abajo para activar más funciones a medida que creces. Cada función aparecerá en el menú de navegación para una mayor personalización.',
            spendSection: {
                title: 'Gasto',
                subtitle: 'Habilita otras funcionalidades que ayudan a aumentar tu equipo.',
            },
            manageSection: {
                title: 'Gestionar',
                subtitle: 'Añade controles que ayudan a mantener los gastos dentro del presupuesto.',
            },
            earnSection: {
                title: 'Gane',
                subtitle: 'Agiliza tus ingresos y recibe pagos más rápido.',
            },
            organizeSection: {
                title: 'Organizar',
                subtitle: 'Agrupa y analiza el gasto, registra cada impuesto pagado.',
            },
            configureSection: {
                title: 'Configurar',
            },
            distanceRates: {
                title: 'Tasas de distancia',
                subtitle: 'Añade, actualiza y haz cumplir las tasas.',
                commuterExclusionsOnTitle: 'Las exclusiones de desplazamiento están activadas',
                disableLockedByCommuterExclusionsPrompt: 'Para desactivar las tarifas de distancia, primero establece Excluir desplazamientos a “No excluir desplazamientos”.',
            },
            perDiem: {
                title: 'Per diem',
                subtitle: 'Establece las tasas per diem para controlar los gastos diarios de los empleados.',
            },
            travel: {
                title: 'Viajes',
                subtitle: 'Reserva, gestiona y concilia todos tus viajes de negocios.',
                disableTravelTitle: 'Desactiva primero la Facturación de Viajes Consolidada',
                disableTravelPrompt: 'La facturación consolidada de viajes está habilitada para este espacio de trabajo. Desactívala antes de poder deshabilitar Viajes.',
                disableTravelButton: 'Ve a la configuración de Viajes',
                getStarted: {
                    title: 'Comienza con Expensify Travel',
                    subtitle: 'Solo necesitamos algunos datos más sobre tu empresa y estarás listo para despegar.',
                    ctaText: 'Vamos allá',
                },
                reviewingRequest: {
                    title: 'Prepara las maletas, tenemos tu solicitud...',
                    subtitle: 'Estamos revisando tu solicitud para habilitar Expensify Travel. No te preocupes, te avisaremos cuando esté listo.',
                    ctaText: 'Solicitud enviada',
                },
                bookOrManageYourTrip: {
                    title: 'Reserva de viajes',
                    subtitle: '¡Felicidades! Ya puedes reservar y gestionar viajes en este espacio de trabajo.',
                    ctaText: 'Gestionar viajes',
                },
                settings: {
                    autoAddTripName: {
                        title: 'Añadir nombres de viajes a los gastos',
                        subtitle: 'Añade automáticamente los nombres de viajes a las descripciones de los gastos reservados en Expensify.',
                    },
                    codingSync: {
                        title: 'Sincronizar codificación con Expensify Travel',
                        subtitle:
                            'Envía las categorías, etiquetas y campos de informe de este espacio de trabajo a Expensify Travel para que los viajeros los completen en el momento de la reserva.',
                    },
                },
                members: {
                    offDescription: 'No puede reservar viajes',
                    onDescription: 'Puede reservar viajes',
                    travelAccess: 'Acceso a viajes',
                },
                travelBilling: {
                    travelBookingSection: {
                        title: 'Reserva de viajes',
                        subtitle: '¡Felicidades! Todo está listo para reservar y gestionar viajes en este espacio de trabajo.',
                        manageTravelLabel: 'Gestionar viajes',
                    },
                    travelBillingSection: {
                        title: 'Facturación consolidada de viajes',
                        subtitle: 'Centraliza todos los gastos de viaje en una factura mensual en lugar de pagar en el momento de la compra.',
                        learnHow: 'Aprende cómo.',
                        setUpNewFeed: 'Configura un nuevo feed de viajes',
                        subsections: {
                            currentTravelSpendLabel: 'Gasto actual en viajes',
                            currentTravelSpendPaymentQueued: (amount: string) => `El pago de ${amount} está en cola y se procesará pronto.`,
                            currentTravelSpendInvoiceQueued: 'Pronto se creará y enviará una nueva factura por tus gastos de viaje.',
                            currentTravelSpendInvoicePending: (amount: string) => `Se ha enviado una factura por ${amount} y está a la espera de pago.`,
                            currentTravelSpendCta: 'Pagar saldo',
                            sendInvoiceNowCta: 'Enviar factura ahora',
                            viewOnSpend: 'Ver en Gastos',
                            currentTravelLimitLabel: 'Límite actual de viajes',
                            settlementAccountLabel: 'Cuenta de liquidación',
                            settlementFrequencyLabel: 'Frecuencia de liquidación',
                            settlementFrequencyDescription:
                                'Con qué frecuencia Expensify retirará fondos de la cuenta bancaria de tu empresa para liquidar transacciones recientes de Expensify Travel.',
                            monthlySpendLimitLabel: 'Límite de gasto mensual por miembro',
                            monthlySpendLimitDescription: 'El importe máximo que cada miembro puede gastar en viajes por mes.',
                            reduceLimitTitle: '¿Reducir el límite de gasto en viajes?',
                            reduceLimitWarning: 'Si reduces el límite, los miembros que ya hayan gastado más de este importe no podrán hacer nuevas reservas de viaje hasta el próximo mes.',
                            provisioningError:
                                'No hemos podido aprovisionar a algunos miembros de tu espacio de trabajo para la Facturación de Viajes Consolidada. Por favor, inténtalo de nuevo más tarde o contacta con Concierge para obtener ayuda.',
                            limitExceedsTravelLimit: ({travelLimit}: {travelLimit: string}) =>
                                `El límite de gasto mensual por miembro no puede superar el límite de viaje actual de ${travelLimit}.`,
                        },
                        feedSelectorIntro:
                            'Tu organización ya tiene configurado un feed de facturación de viajes consolidada. Selecciónalo para mantener los gastos de viaje de este espacio de trabajo en la misma factura mensual.',
                    },
                    disableModal: {
                        title: '¿Desactivar la facturación consolidada de viajes?',
                        body: 'Es posible que las próximas reservas de hotel y alquiler de coches deban volver a reservarse con un método de pago diferente para evitar su cancelación.',
                        confirm: 'Desactivar',
                    },
                    outstandingBalanceModal: {
                        title: 'No se puede desactivar la Facturación de Viajes Consolidada',
                        body: 'Aún tienes un saldo pendiente de viajes. Por favor, paga tu saldo primero.',
                        confirm: 'Entendido',
                    },
                    payBalanceModal: {
                        title: (amount: string) => `¿Pagar el saldo de ${amount}?`,
                        body: 'El pago se pondrá en cola y se procesará poco después. Esta acción no se puede deshacer una vez iniciada.',
                    },
                    sendInvoiceModal: {
                        title: (amount: string) => `¿Enviar factura por ${amount}?`,
                        body: 'Crearemos una factura por tus gastos de viaje actuales. Tu límite de viaje se libera una vez que se pague la factura.',
                    },
                    exportToPDF: 'Exportar a PDF',
                    exportToCSV: 'Exportar a CSV',
                    selectDateRangeError: 'Por favor, selecciona un rango de fechas para exportar',
                    invalidDateRangeError: 'La fecha de inicio debe ser anterior a la fecha de fin',
                    enabled: '¡Facturación de viajes consolidada habilitada!',
                    enabledDescription: 'Todos los gastos de viaje de este espacio de trabajo ahora se centralizarán en una factura mensual.',
                },
                personalDetailsDescription: 'Para poder reservar el viaje, por favor ingrese su nombre legal tal como aparece en su identificación oficial emitida por el gobierno.',
            },
            expensifyCard: {
                title: 'Tarjeta Expensify',
                subtitle: 'Obtén información y control sobre tus gastos.',
                disableCardTitle: 'Deshabilitar la Tarjeta Expensify',
                disableCardPrompt: 'No puedes deshabilitar la Tarjeta Expensify porque ya está en uso. Por favor, contacta con Concierge para conocer los pasos a seguir.',
                disableCardButton: 'Chatear con Concierge',
                feed: {
                    title: 'Consigue la Tarjeta Expensify',
                    subTitle: 'Simplifica los gastos de tu empresa y ahorra hasta un 50 % en tu factura de Expensify, además:',
                    features: {
                        cashBack: 'Devolución de dinero en cada compra en Estados Unidos',
                        unlimited: 'Un número ilimitado de tarjetas virtuales',
                        spend: 'Controles de gastos y límites personalizados',
                    },
                    ctaTitle: 'Emitir nueva tarjeta',
                    existingFeedTitle: 'Gestiona tus Tarjetas Expensify',
                    viewCards: 'Ver tarjetas',
                },
            },
            companyCards: {
                title: 'Tarjetas de empresa',
                subtitle: 'Conecta las tarjetas que ya tienes.',
                feed: {
                    title: 'Trae tus propias tarjetas (BYOC)',
                    subtitle: 'Vincula las tarjetas que ya tienes para la importación automática de transacciones, coincidencia de recibos y conciliación.',
                    features: {
                        support: 'Conecta tarjetas de más de 10,000 bancos',
                        assignCards: 'Vincula las tarjetas existentes de tu equipo',
                        automaticImport: 'Importaremos las transacciones automáticamente',
                    },
                },
                bankConnectionError: 'Problema de conexión bancaria',
                connectWithPlaid: 'Conectarse a través de Plaid',
                connectWithExpensifyCard: 'Pruebe la tarjeta Expensify',
                bankConnectionDescription: 'Intente agregar sus tarjetas de nuevo. De lo contrario, puede',
                disableCardTitle: 'Deshabilitar tarjetas de empresa',
                disableCardPrompt: 'No puedes deshabilitar las tarjetas de empresa porque esta función está en uso. Por favor, contacta a Concierge para los próximos pasos.',
                disableCardButton: 'Chatear con Concierge',
                cardDetails: 'Datos de la tarjeta',
                cardNumber: 'Número de la tarjeta',
                cardholder: 'Titular de la tarjeta',
                cardName: 'Nombre de la tarjeta',
                allCards: 'Todas las tarjetas',
                assignedCards: 'Asignadas',
                unassignedCards: 'No asignadas',
                matchesLastFourDigitsOnly: 'Solo coincide con los últimos 4 dígitos',
                integrationExport: (integration, type) => (integration && type ? `Exportación a ${integration} ${type.toLowerCase()}` : `Exportación a ${integration}`),
                integrationExportTitle: (integration, exportPageLink) =>
                    `Seleccione la cuenta ${integration} donde se deben exportar las transacciones.${exportPageLink ? ` Seleccione una cuenta diferente <a href="${exportPageLink}">opción de exportación</a> para cambiar las cuentas disponibles.` : ''}`,
                lastUpdated: 'Última actualización',
                transactionStartDate: 'Fecha de inicio de transacciones',
                bulkUpdateTransactionStartDate: 'Actualizar fecha de inicio de transacciones',
                updateCard: 'Actualizar tarjeta',
                unassignCard: 'Desasignar tarjeta',
                unassignCards: 'Desasignar tarjetas',
                unassign: 'Desasignar',
                unassignCardDescription: (transactionsUrl: string) =>
                    `Desasignar esta tarjeta eliminará permanentemente todas sus <a href="${transactionsUrl}">transacciones no enviadas</a>, incluidas las transacciones no reportadas y las que están en informes en borrador. Esta acción no se puede deshacer.`,
                unassignCardsDescription: (transactionsUrl: string) =>
                    `Desasignar eliminará permanentemente todas las <a href="${transactionsUrl}">transacciones no enviadas</a> de las tarjetas seleccionadas, incluidas las transacciones no reportadas y las que están en informes en borrador. Esta acción no se puede deshacer.`,
                removeCard: 'Eliminar tarjeta',
                remove: 'Eliminar',
                removeCardDescription: (transactionsUrl: string) =>
                    `Eliminar esta tarjeta eliminará permanentemente todas sus <a href="${transactionsUrl}">transacciones no enviadas</a>, incluidas las transacciones no reportadas y las que están en informes en borrador. Esta acción no se puede deshacer.`,
                assignCard: 'Asignar tarjeta',
                cardFeedName: 'Nombre del feed de tarjeta',
                cardFeedNameDescription: 'Dale al feed de tarjeta un nombre único para que puedas distinguirlo de los demás.',
                cardFeedTransaction: 'Eliminar transacciones',
                cardFeedTransactionDescription: 'Elige si los titulares de tarjetas pueden eliminar transacciones de tarjetas. Las nuevas transacciones seguirán estas reglas.',
                cardFeedRestrictDeletingTransaction: 'Restringir eliminación de transacciones',
                cardFeedAllowDeletingTransaction: 'Permitir eliminación de transacciones',
                removeCardFeed: 'Quitar la alimentación de tarjetas',
                removeCardFeedTitle: (feedName) => `Eliminar el feed de ${feedName}`,
                removeCardFeedDescription: '¿Seguro que quieres eliminar este suministro de tarjetas? Esto desasignará todas las tarjetas y eliminará las transacciones no enviadas.',
                error: {
                    feedNameRequired: 'Se requiere el nombre de la fuente de la tarjeta',
                    statementCloseDateRequired: 'Por favor, selecciona una fecha de cierre del estado de cuenta.',
                },
                corporate: 'Restringir eliminación de transacciones',
                personal: 'Permitir que los titulares de la tarjeta eliminen transacciones',
                setFeedNameDescription: 'Dale al feed de tarjeta un nombre único para que puedas distinguirlo de los demás',
                setTransactionLiabilityDescription: 'Se aplica solo a transacciones nuevas. Los administradores pueden eliminar transacciones con esta configuración desactivada.',
                emptyAddedFeedTitle: 'Asignar tarjetas de empresa',
                emptyAddedFeedDescription: 'Comienza asignando tu primera tarjeta a un miembro.',
                pendingFeedTitle: `Estamos revisando tu solicitud...`,
                pendingFeedDescription: `Actualmente estamos revisando los detalles de tu feed. Una vez hecho esto, nos pondremos en contacto contigo a través de`,
                pendingBankTitle: 'Comprueba la ventana de tu navegador',
                pendingBankDescription: (bankName) => `Conéctese a ${bankName} a través de la ventana del navegador que acaba de abrir. Si no se abrió, `,
                pendingBankLink: 'por favor haga clic aquí',
                giveItNameInstruction: 'Nombra la tarjeta para distingirla de las demás.',
                updating: 'Actualizando...',
                neverUpdated: 'Nunca',
                noAccountsFound: 'No se han encontrado cuentas',
                defaultCard: 'Tarjeta predeterminada',
                downgradeTitle: 'No se puede degradar el espacio de trabajo',
                downgradeSubTitle: `No es posible cambiar a una versión inferior de este espacio de trabajo porque hay varias fuentes de tarjetas conectadas (excluidas las tarjetas Expensify). Por favor <a href="#">mantenga solo una tarjeta</a> para continuar.`,
                noAccountsFoundDescription: (connection) => `Añade la cuenta en ${connection} y sincroniza la conexión de nuevo`,
                expensifyCardBannerTitle: 'Obtén la Tarjeta Expensify',
                expensifyCardBannerSubtitle:
                    'Disfruta de una devolución en cada compra en Estados Unidos, hasta un 50% de descuento en tu factura de Expensify, tarjetas virtuales ilimitadas y mucho más.',
                expensifyCardBannerLearnMoreButton: 'Más información',
                statementCloseDateTitle: 'Fecha de cierre del estado de cuenta',
                statementCloseDateDescription: 'Indícanos cuándo cierra el estado de cuenta de tu tarjeta y crearemos uno correspondiente en Expensify.',
                exportAccount: 'Exportar cuenta',
            },
            workflows: {
                title: 'Flujos de trabajo',
                subtitle: 'Configura cómo se aprueba y paga los gastos.',
                disableApprovalPrompt:
                    'Las Tarjetas Expensify de este espacio de trabajo dependen actualmente de la aprobación para definir sus Límites Inteligentes. Por favor, modifica los tipos de límite de cualquier Tarjeta Expensify con Límites Inteligentes antes de deshabilitar las aprobaciones.',
            },
            invoices: {
                title: 'Facturas',
                subtitle: 'Enviar y recibir facturas.',
            },
            categories: {
                title: 'Categorías',
                subtitle: 'Monitoriza y organiza los gastos.',
            },
            tags: {
                title: 'Etiquetas',
                subtitle: 'Clasifica costes y rastrea gastos facturables.',
            },
            taxes: {
                title: 'Impuestos',
                subtitle: 'Documenta y reclama los impuestos aplicables.',
            },
            vendors: {
                title: 'Proveedores',
                subtitle: 'Asocia los gastos de tarjeta con los proveedores importados de tu software de contabilidad.',
                disabledTitle: 'No tan rápido...',
                disabledMessage: 'Para activar o desactivar esta función, deberás cambiar la configuración de importación de contabilidad.',
            },
            reportFields: {
                title: 'Campos de informes',
                subtitle: 'Configura campos personalizados para los gastos.',
            },
            connections: {
                title: 'Contabilidad',
                subtitle: 'Sincroniza tu plan de cuentas y otras opciones.',
            },
            mcp: {
                title: 'MCP',
            },
            receiptPartners: {
                title: 'Socios de recibos',
            },
            connectionsWarningModal: {
                featureEnabledTitle: 'No tan rápido...',
                featureEnabledText: 'Para activar o desactivar esta función, cambia la configuración de importación contable.',
                manageSettings: 'Gestionar la configuración',
            },
            receiptPartnersWarningModal: {
                featureEnabledTitle: 'Desconectar Uber',
                description: '¿Está seguro de que desea desconectar esta integración?',
            },
            workflowWarningModal: {
                featureEnabledTitle: 'No tan rápido...',
                featureEnabledText:
                    'Las Tarjetas Expensify de este espacio de trabajo dependen actualmente de la aprobación para definir sus Límites Inteligentes.\n\nPor favor, modifica los tipos de límite de cualquier Tarjeta Expensify con Límites Inteligentes antes de deshabilitar las flujos de trabajo.',
                confirmText: 'Ir a Tarjeta Expensify',
            },
            rules: {
                title: 'Reglas',
                subtitle: 'Solicita recibos, resalta gastos de alto importe y mucho más.',
            },
            timeTracking: {
                title: 'Tiempo',
                subtitle: 'Establecer una tarifa por hora facturable para el seguimiento de tiempo.',
                defaultHourlyRate: 'Tarifa por hora predeterminada',
            },
            hr: {
                subtitle: 'Conecta herramientas de HR y mantén sincronizadas las aprobaciones de empleados.',
            },
        },
        reports: {
            reportsCustomTitleExamples: 'Ejemplos:',
            customReportNamesSubtitle: `<muted-text>Personaliza los títulos de los informes usando nuestras <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">amplias fórmulas</a>.</muted-text>`,
            customNameTitle: 'Título de informe predeterminado',
            customNameDescription: `Elige un nombre personalizado para los informes de gastos usando nuestras <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">fórmulas variadas</a>.`,
            customNameInputLabel: 'Nombre',
            customNameEmailPhoneExample: 'Correo electrónico o teléfono del miembro: {report:submit:from}',
            customNameStartDateExample: 'Fecha de inicio del informe: {report:startdate}',
            customNameWorkspaceNameExample: 'Nombre del espacio de trabajo: {report:workspacename}',
            customNameReportIDExample: 'ID del informe: {report:id}',
            customNameTotalExample: 'Total: {report:total}.',
            preventMembersFromChangingCustomNamesTitle: 'Evitar que los miembros cambien los nombres personalizados de los informes',
        },
        reportFields: {
            addField: 'Añadir campo',
            delete: 'Eliminar campo',
            deleteFields: 'Eliminar campos',
            findReportField: 'Encontrar campo del informe',
            deleteConfirmation: '¿Está seguro de que desea eliminar este campo del informe?',
            deleteFieldsConfirmation: '¿Está seguro de que desea eliminar estos campos del informe?',
            emptyReportFields: {title: 'Aún no hay campos de informe', subtitle: 'Añade un campo personalizado (texto, fecha o desplegable) que aparezca en los informes.'},
            subtitle: 'Los campos de informe se aplican a todos los gastos y pueden ser útiles cuando quieras solicitar información adicional.',
            disableReportFields: 'Desactivar campos de informe',
            disableReportFieldsConfirmation: 'Estás seguro? Se eliminarán los campos de texto y fecha y se desactivarán las listas.',
            cannotDisableImportedReportFields: 'Los campos de informe importados desde tu conexión de contabilidad no se pueden deshabilitar.',
            importedFromAccountingSoftware: 'Campos de informes importadas desde',
            textType: 'Texto',
            dateType: 'Fecha',
            dropdownType: 'Lista',
            formulaType: 'Fórmula',
            textAlternateText: 'Añade un campo para introducir texto libre.',
            dateAlternateText: 'Añade un calendario para la selección de fechas.',
            dropdownAlternateText: 'Añade una lista de opciones para elegir.',
            formulaAlternateText: 'Añade un campo con una fórmula.',
            nameInputSubtitle: 'Elige un nombre para el campo del informe.',
            typeInputSubtitle: 'Elige qué tipo de campo de informe utilizar.',
            initialValueInputSubtitle: 'Ingresa un valor inicial para mostrar en el campo del informe.',
            listValuesInputSubtitle: 'Estos valores aparecerán en el desplegable del campo de tu informe. Los miembros pueden seleccionar los valores habilitados.',
            listInputSubtitle: 'Estos valores aparecerán en la lista de campos de tu informe. Los miembros pueden seleccionar los valores habilitados.',
            deleteValue: 'Eliminar valor',
            deleteValues: 'Eliminar valores',
            disableValue: 'Desactivar valor',
            disableValues: 'Desactivar valores',
            enableValue: 'Habilitar valor',
            enableValues: 'Habilitar valores',
            emptyReportFieldsValues: {title: 'Aún no hay valores en la lista', subtitle: 'Añade valores personalizados para que aparezcan en los informes.'},
            deleteValuePrompt: '¿Estás seguro de que quieres eliminar este valor de la lista?',
            deleteValuesPrompt: '¿Estás seguro de que quieres eliminar estos valores de la lista?',
            listValueRequiredError: 'Ingresa un nombre para el valor de la lista',
            existingListValueError: 'Ya existe un valor en la lista con este nombre',
            editValue: 'Editar valor',
            listValues: 'Valores de la lista',
            addValue: 'Añade valor',
            existingReportFieldNameError: 'Ya existe un campo de informe con este nombre',
            reportFieldNameRequiredError: 'Ingresa un nombre de campo de informe',
            reportFieldTypeRequiredError: 'Elige un tipo de campo de informe',
            circularReferenceError: 'Este campo no puede hacer referencia a sí mismo. Por favor, actualizar.',
            unsupportedFormulaValueError: (value) => `El campo de fórmula ${value} no se reconoce`,
            reportFieldInitialValueRequiredError: 'Elige un valor inicial de campo de informe',
            genericFailureMessage: 'Se ha producido un error al actualizar el campo de informe. Por favor, inténtalo de nuevo.',
        },
        invoiceFields: {
            subtitle: 'Los campos de factura pueden ayudarte cuando quieras incluir información adicional.',
            importedFromAccountingSoftware: 'Campos de factura importados desde',
            disableInvoiceFields: 'Desactivar campos de factura',
            disableInvoiceFieldsConfirmation: '¿Estás seguro? Los campos de factura se desactivarán en las facturas.',
            delete: 'Eliminar campo de factura',
            deleteConfirmation: '¿Seguro que deseas eliminar este campo de factura?',
            findInvoiceField: 'Buscar campo de factura',
            nameInputSubtitle: 'Elige un nombre para el campo de factura.',
            typeInputSubtitle: 'Elige qué tipo de campo de factura usar.',
            initialValueInputSubtitle: 'Ingresa un valor inicial para mostrar en el campo de factura.',
            listValuesInputSubtitle: 'Estos valores aparecerán en el menú desplegable del campo de factura. Los miembros pueden seleccionar los valores activados.',
            listInputSubtitle: 'Estos valores aparecerán en la lista del campo de factura. Los miembros pueden seleccionar los valores activados.',
            emptyInvoiceFieldsValues: {
                title: 'Aún no hay valores de lista',
                subtitle: 'Agrega valores personalizados para que aparezcan en las facturas.',
            },
            existingInvoiceFieldNameError: 'Ya existe un campo de factura con este nombre',
            invoiceFieldNameRequiredError: 'Ingresa un nombre para el campo de factura',
            invoiceFieldTypeRequiredError: 'Elige un tipo de campo de factura',
            invoiceFieldInitialValueRequiredError: 'Elige un valor inicial para el campo de factura',
            addField: 'Añadir campo',
        },
        vendors: {
            emptyTitle: 'Todavía no hay proveedores',
            emptySubtitle: 'Los proveedores aparecerán aquí una vez que se complete la sincronización de contabilidad.',
            findVendor: 'Buscar proveedor',
            managedInAccountingSoftware: 'Los proveedores se gestionan en tu',
            enableVendor: 'Habilitar proveedor',
            enableVendors: 'Habilitar proveedores',
            disableVendor: 'Deshabilitar proveedor',
            disableVendors: 'Deshabilitar proveedores',
            updateFailureMessage: 'Se ha producido un error al actualizar el proveedor, inténtalo de nuevo por favor',
            externalID: 'ID externo',
            defaultVendorTooltipPrefix: 'Para deshabilitar este proveedor, cambia tu',
            accountingExportSettings: 'configuración de exportación contable',
        },
        tags: {
            tagName: 'Nombre de etiqueta',
            requiresTag: 'Los miembros deben etiquetar todos los gastos',
            trackBillable: 'Permitir marcar gastos como facturables',
            customTagName: 'Nombre de etiqueta personalizada',
            enableTag: 'Habilitar etiqueta',
            enableTags: 'Habilitar etiquetas',
            requireTag: 'Requerir etiqueta',
            requireTags: 'Requerir etiquetas',
            notRequireTags: 'No requerir etiquetas',
            disableTag: 'Desactivar etiqueta',
            disableTags: 'Desactivar etiquetas',
            addTag: 'Añadir etiqueta',
            editTag: 'Editar etiqueta',
            editTags: 'Editar etiquetas',
            findTag: 'Encontrar etiquetas',
            subtitle: 'Las etiquetas añaden formas más detalladas de clasificar los costos.',
            subtitleWithDependentTags: (importSpreadsheetLink, canReimport = true) =>
                `<muted-text>Las etiquetas añaden formas más detalladas de clasificar los costos. Estás usando <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL_DEPENDENT_TAGS}">etiquetas dependientes</a>.${canReimport ? ` Puedes <a href="${importSpreadsheetLink}">reimportar una hoja de cálculo</a> para actualizar tus etiquetas.` : ''}</muted-text>`,
            emptyTags: {
                title: 'Aún no hay etiquetas',
                subtitle: 'Añade una etiqueta para realizar el seguimiento de proyectos, ubicaciones, departamentos y otros.',
                subtitleHTML: `<muted-text><centered-text>Importa una hoja de cálculo para añadir etiquetas y organizar proyectos, ubicaciones, departamentos y más. <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL}">Obtén más información</a> sobre cómo dar formato a los archivos de etiquetas.</centered-text></muted-text>`,
                subtitleWithAccounting: (accountingPageURL, canManage = true) =>
                    `<muted-text><centered-text>Tus etiquetas se están importando actualmente desde una conexión de contabilidad.${canManage ? ` Dirígete a <a href="${accountingPageURL}">contabilidad</a> para hacer cualquier cambio.` : ''}</centered-text></muted-text>`,
            },
            deleteTag: 'Eliminar etiqueta',
            deleteTags: 'Eliminar etiquetas',
            deleteTagConfirmation: '¿Estás seguro de que quieres eliminar esta etiqueta?',
            deleteTagsConfirmation: '¿Estás seguro de que quieres eliminar estas etiquetas?',
            deleteFailureMessage: 'Se ha producido un error al intentar eliminar la etiqueta. Por favor, inténtalo más tarde.',
            tagRequiredError: 'Lo nombre de la etiqueta es obligatorio',
            existingTagError: 'Ya existe una etiqueta con este nombre',
            invalidTagNameError: 'El nombre de la etiqueta no puede ser 0. Por favor, elige un valor diferente.',
            genericFailureMessage: 'Se ha producido un error al actualizar la etiqueta. Por favor, inténtelo nuevamente.',
            importedFromAccountingSoftware: 'Las etiquetas se gestionan en tu',
            employeesSeeTagsAs: 'Los empleados ven las etiquetas como',
            glCode: 'Código de Libro Mayor',
            updateGLCodeFailureMessage: 'Se produjo un error al actualizar el código de Libro Mayor. Por favor, inténtelo nuevamente.',
            tagRules: 'Reglas de etiquetas',
            approverDescription: 'Aprobador',
            importTags: 'Importar categorías',
            appendCustomTagList: 'Añadir lista de etiquetas personalizada',
            importTagsSupportingText: 'Clasifica tus gastos con un tipo de etiqueta o con varios.',
            configureMultiLevelTags: 'Configura etiquetas multinivel',
            importMultiLevelTagsSupportingText: `Aquí tienes una vista previa de tus etiquetas. Si todo se ve bien, haz clic abajo para importarlas.`,
            importMultiLevelTags: {
                firstRowTitle: 'La primera fila es el título de cada lista de etiquetas',
                independentTags: 'Estas son etiquetas independientes',
                glAdjacentColumn: 'Hay un código GL en la columna adyacente',
            },
            tagLevel: {
                singleLevel: 'Nivel único de etiquetas',
                multiLevel: 'Etiquetas multinivel',
            },
            switchSingleToMultiLevelTagWarning: {
                title: 'Cambiar niveles de etiquetas',
                prompt1: 'Cambiar el nivel de etiquetas eliminará todas las etiquetas actuales.',
                prompt2: ' Te recomendamos primero',
                prompt3: ' descargar una copia de seguridad',
                prompt4: ' exportando tus etiquetas.',
                prompt5: ' Aprende más',
                prompt6: ' sobre los niveles de etiquetas.',
            },
            overrideMultiTagWarning: {
                title: 'Importar etiquetas',
                prompt1: '¿Estás seguro?',
                prompt2: ' Las etiquetas existentes se sobrescribirán, pero puedes',
                prompt3: ' descargar una copia de seguridad',
                prompt4: ' primero.',
            },
            importedTagsMessage: (columnCounts) =>
                `Hemos encontrado *${columnCounts} columnas* en su hoja de cálculo. Seleccione *Nombre* junto a la columna que contiene los nombres de las etiquetas. También puede seleccionar *Habilitado* junto a la columna que establece el estado de la etiqueta.`,
            cannotDeleteOrDisableAllTags: {
                title: 'No se pueden eliminar ni deshabilitar todas las etiquetas',
                description: `Debe quedar al menos una etiqueta habilitada porque tu espacio de trabajo requiere etiquetas.`,
            },
            cannotMakeAllTagsOptional: {
                title: 'No se pueden hacer opcionales todas las etiquetas',
                description: `Debe haber al menos una etiqueta obligatoria porque la configuración de tu espacio de trabajo requiere etiquetas.`,
            },
            cannotMakeTagListRequired: {
                title: 'No se puede hacer que la lista de etiquetas sea obligatoria',
                description: 'Solo puedes hacer que una lista de etiquetas sea obligatoria si tu política tiene varios niveles de etiquetas configurados.',
            },
            tagCount: () => ({
                one: '1 etiqueta',
                other: (count: number) => `${count} etiquetas`,
            }),
            showTagGLCodes: 'Mostrar códigos del libro mayor al seleccionar una etiqueta',
            showTagGLCodesSubtitle: 'Si no se muestra un código del libro mayor, no está disponible para esa etiqueta en tu sistema contable.',
        },
        taxes: {
            subtitle: 'Añade nombres, tasas y establezca valores por defecto para los impuestos.',
            addRate: 'Añadir tasa',
            workspaceDefault: 'Moneda por defecto del espacio de trabajo',
            foreignDefault: 'Moneda extranjera por defecto',
            customTaxName: 'Nombre del impuesto',
            value: 'Valor',
            taxRate: 'Tasa de impuesto',
            findTaxRate: 'Encontrar tasa de impuesto',
            taxReclaimableOn: 'Impuesto recuperable en',
            error: {
                taxRateAlreadyExists: 'Ya existe un impuesto con este nombre',
                taxCodeAlreadyExists: 'Ya existe un código de impuesto con este nombre',
                customNameRequired: 'El nombre del impuesto es obligatorio',
                valuePercentageRange: 'Por favor, introduce un porcentaje entre 0 y 100',
                deleteFailureMessage: 'Se ha producido un error al intentar eliminar la tasa de impuesto. Por favor, inténtalo más tarde.',
                updateFailureMessage: 'Se ha producido un error al intentar modificar la tasa de impuesto. Por favor, inténtalo más tarde.',
                createFailureMessage: 'Se ha producido un error al intentar crear la tasa de impuesto. Por favor, inténtalo más tarde.',
                updateTaxClaimableFailureMessage: 'La parte recuperable no puede ser superior al importe de la tasa por distancia',
            },
            deleteTaxConfirmation: '¿Estás seguro de que quieres eliminar este impuesto?',
            deleteMultipleTaxConfirmation: (taxAmount) => `¿Estás seguro de que quieres eliminar ${taxAmount} impuestos?`,
            actions: {
                delete: 'Eliminar tasa',
                deleteMultiple: 'Eliminar tasas',
                enable: 'Activar tasa',
                disable: 'Desactivar tasa',
                enableTaxRates: () => ({
                    one: 'Activar tasa',
                    other: 'Activar tasas',
                }),
                disableTaxRates: () => ({
                    one: 'Desactivar tasa',
                    other: 'Desactivar tasas',
                }),
            },
            importedFromAccountingSoftware: 'Impuestos importadas desde',
            taxCode: 'Código de impuesto',
            updateTaxCodeFailureMessage: 'Se produjo un error al actualizar el código tributario, inténtelo nuevamente',
            taxRates: 'Tipos impositivos',
        },
        duplicateWorkspace: {
            title: 'Nombra tu nuevo espacio de trabajo',
            selectFeatures: 'Selecciona las funciones a copiar',
            whichFeatures: '¿Qué funciones deseas copiar a tu nuevo espacio de trabajo?',
            confirmDuplicate: '\n\n¿Quieres continuar?',
            categories: 'categorías y tus reglas de auto-categorización',
            reimbursementAccount: 'cuenta de reembolso',
            delayedSubmission: 'presentación retrasada',
            welcomeNote: 'Por favor, comience a utilizar mi nuevo espacio de trabajo.',
            merchantRules: 'Valores predeterminados de gastos',
            merchantRulesCount: () => ({
                one: '1 gasto predeterminado',
                other: (count: number) => `${count} valores predeterminados de gastos`,
            }),
            confirmTitle: ({newWorkspaceName, totalMembers}) =>
                `Estás a punto de crear y compartir ${newWorkspaceName ?? ''} con ${totalMembers ?? 0} miembros del espacio de trabajo original.`,
            error: 'Se produjo un error al duplicar tu nuevo espacio de trabajo. Inténtalo de nuevo.',
        },
        copyPolicySettings: {
            title: 'Copiar configuración',
            error: 'Se produjo un error al copiar la configuración del espacio de trabajo. Por favor, inténtalo de nuevo.',
            selectWorkspaces: {
                title: 'Selecciona espacios de trabajo',
                description: 'Elige los espacios de trabajo a los que quieres copiar la configuración y luego selecciona los ajustes que quieras copiar.',
                searchPlaceholder: 'Buscar espacios de trabajo',
            },
            selectSettings: {
                title: 'Selecciona las funciones que quieres copiar',
                description: 'Selecciona los ajustes que se sobrescribirán en tus espacios de trabajo existentes.',
                accountingMismatch: ({part}: {part: string}) =>
                    `Solo puedes copiar ${part} si todos los espacios de trabajo usan el mismo sistema de contabilidad y la misma conexión de empresa.`,
                travelAddressMismatch: 'Solo puedes copiar los viajes si cada espacio de trabajo seleccionado tiene una dirección de empresa.',
                currencyBlockedByBankAccount:
                    'Solo puedes copiar la divisa si todos los espacios de trabajo seleccionados con una cuenta bancaria conectada usan la divisa del espacio de trabajo de origen.',
            },
            confirmSettings: {
                title: 'Vamos a asegurarnos de que todo se vea bien.',
                description: ({workspaceName}: {workspaceName: string}) =>
                    `Copiaríamos los siguientes ajustes de <strong>${workspaceName}</strong> a los espacios de trabajo que has especificado`,
            },
            confirmWorkflows: {
                continue: 'Continuar sin miembros',
                description: 'Copiar flujos de trabajo sin miembros no copiará los flujos de aprobación. La configuración de envío y pago sí se copiará.',
            },
            confirmMembers: {
                title: 'Copiar miembros',
                prompt: ({count, targetWorkspaceName}: {count: number; targetWorkspaceName: string}) => ({
                    one: `¿Seguro que quieres reemplazar los miembros de ${targetWorkspaceName} por los miembros de este espacio de trabajo?`,
                    other: `¿Seguro que quieres reemplazar los miembros de ${count} espacios de trabajo por los miembros de este espacio de trabajo?`,
                }),
            },
            progress: {
                copyInProgressTitle: 'Copia en curso...',
                copyInProgressDescription: 'Puedes esperar a que el proceso termine o Concierge puede avisarte cuando esté listo.',
                letMeKnowPrompt: 'Avísame cuando esté listo',
                conciergeNotificationTitle: 'Concierge te avisará',
                conciergeNotificationDescription: 'Cuando el proceso se complete, Concierge te enviará un mensaje.',
                copyCompleted: 'Se han copiado la configuración de tu espacio de trabajo.',
                copyFailedTitle: 'Error al copiar',
            },
            upgrade: {
                title: 'Algunas funciones requieren un plan Controlar',
                description: ({workspaceName, features}: {workspaceName: string; features: string}) => `${workspaceName} usa ${features}, que requieren un plan Controlar.

Para llevar estas funciones a tus otros espacios de trabajo, mejóralos para continuar.

El plan Controlar empieza en 9 $ por miembro activo al mes.`,
            },
        },
        emptyWorkspace: {
            title: 'Aún no hay espacios de trabajo',
            subtitle: 'Crea un espacio de trabajo para gestionar tus gastos, reembolsos y tarjetas de empresa.',
            createAWorkspaceCTA: 'Comenzar',
            features: {
                trackAndCollect: 'Organiza recibos',
                reimbursements: 'Reembolsa a los empleados',
                companyCards: 'Gestiona tarjetas de la empresa',
            },
            notFound: 'No se encontró ningún espacio de trabajo',
            description: 'Las salas son un gran lugar para discutir y trabajar con varias personas. Para comenzar a colaborar, cree o únase a un espacio de trabajo',
        },
        new: {
            newWorkspace: 'Nuevo espacio de trabajo',
            getTheExpensifyCardAndMore: 'Consigue la Tarjeta Expensify y más',
            confirmWorkspace: 'Confirmar espacio de trabajo',
            myGroupWorkspace: ({workspaceNumber}) => `Mi Espacio de Trabajo en Grupo${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
            workspaceName: (userName, workspaceNumber) => `Espacio de trabajo${workspaceNumber ? ` ${workspaceNumber}` : ''} de ${userName}`,
        },
        people: {
            genericFailureMessage: 'Se ha producido un error al intentar eliminar a un miembro del espacio de trabajo. Por favor, inténtalo más tarde.',
            approveOnlyRoleBlockedTitle: 'No se puede cambiar este rol',
            approveOnlyRoleBlockedConfirm: 'Entendido',
            approveOnlyRoleBlockedDescription: 'Los miembros de solo aprobación no pueden crear gastos en este espacio de trabajo. Primero deben resolverse lo siguiente:',
            approveOnlyRoleBlockedReasons: {
                hasCardOnPolicy: 'Tienen una tarjeta asignada en este espacio de trabajo. Un administrador del espacio de trabajo o de tarjetas debe desasignarla primero.',
                isRestrictedByDomainGroup:
                    'Este espacio de trabajo es el espacio de trabajo preferido de un grupo de dominio al que pertenecen. Un administrador de dominio debe cambiarlo primero.',
                isDefaultPolicy: 'Este es su espacio de trabajo predeterminado. Deberán establecer uno diferente antes de que puedas actualizar su rol.',
            },
            removeMembersPrompt: ({memberName}) => ({
                one: `¿Estás seguro de que deseas eliminar ${memberName}`,
                other: '¿Estás seguro de que deseas eliminar a estos miembros?',
            }),
            removeMembersWarningPrompt: (memberName, ownerName) =>
                `${memberName} es un aprobador en este espacio de trabajo. Cuando lo elimine de este espacio de trabajo, los sustituiremos en el flujo de trabajo de aprobación por el propietario del espacio de trabajo, ${ownerName}`,
            removeMembersTitle: () => ({
                one: 'Eliminar miembro',
                other: 'Eliminar miembros',
            }),
            findMember: 'Encontrar miembro',
            removeWorkspaceMemberButtonTitle: 'Eliminar del espacio de trabajo',
            removeGroupMemberButtonTitle: 'Eliminar del grupo',
            removeRoomMemberButtonTitle: 'Eliminar del chat',
            removeMemberPrompt: (memberName) => `¿Estás seguro de que deseas eliminar a ${memberName}?`,
            removeMemberTitle: 'Eliminar miembro',
            transferOwner: 'Transferir la propiedad',
            changeRole: 'Cambiar rol',
            makeMember: () => ({
                one: 'Convertir en miembro',
                other: 'Convertir en miembros',
            }),
            makeAdmin: () => ({
                one: 'Hacer administrador del espacio de trabajo',
                other: 'Convertir en administradores del espacio de trabajo',
            }),
            makeGroupAdmin: () => ({
                one: 'Hacer administrador',
                other: 'Convertir en administradores',
            }),
            makeAuditor: () => ({
                one: 'Convertir en auditor',
                other: 'Convertir en auditores',
            }),
            makeGuest: () => ({
                one: 'Hacer invitado',
                other: 'Hacer invitados',
            }),
            makePeopleAdmin: () => ({
                one: 'Hacer administrador de personas',
                other: 'Hacer administradores de personas',
            }),
            makePaymentsAdmin: () => ({
                one: 'Hacer administrador de pagos',
                other: 'Hacer administradores de pagos',
            }),
            selectAll: 'Seleccionar todo',
            error: {
                genericAdd: 'Ha ocurrido un problema al añadir el miembro al espacio de trabajo',
                cannotRemove: 'No puedes eliminarte ni a ti mismo ni al dueño del espacio de trabajo',
                genericRemove: 'Ha ocurrido un problema al eliminar al miembro del espacio de trabajo',
            },
            makeApproveOnly: () => ({
                one: 'Convertir en solo aprobación',
                other: 'Convertir en miembros de solo aprobación',
            }),
            addedWithPrimary: 'Se agregaron algunos miembros con sus nombres de usuario principales.',
            invitedBySecondaryLogin: (secondaryLogin) => `Agregado por nombre de usuario secundario ${secondaryLogin}.`,
            workspaceMembersCount: (count) => `Total de miembros del espacio de trabajo: ${count}`,
            allMembers: 'Todos los miembros',
            admins: 'Administradores del espacio de trabajo',
            approvers: 'Aprobadores',
            auditors: 'Auditores',
            approveOnly: 'Solo aprobación',
            guests: 'Invitados',
            editors: 'Editores',
            emptyRoleFilter: {
                title: 'Ningún miembro coincide con este filtro',
                subtitle: 'Invita a un miembro o cambia el filtro anterior.',
            },
            importMembers: 'Importar miembros',
            removeMemberPromptApprover: (approver: string, workspaceOwner: string) =>
                `Si eliminas a ${approver} de este espacio de trabajo, lo reemplazaremos en el flujo de aprobación por ${workspaceOwner}, el propietario del espacio de trabajo.`,
            removeMemberPromptReimburser: ({memberName}: {memberName: string}) =>
                `No puedes eliminar a ${memberName} de este espacio de trabajo. Por favor, establece un nuevo reembolsador en Flujos de trabajo > Realizar o rastrear pagos y vuelve a intentarlo.`,
            removeMemberPromptExpensifyCard: ({memberName}: {memberName: string}) =>
                `No puedes eliminar a ${memberName} de este espacio de trabajo mientras tenga una Tarjeta Expensify. Desactiva su tarjeta en Espacio de trabajo > Tarjeta Expensify y vuelve a intentarlo.`,
            removeMemberPromptExporter: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Si eliminas a ${memberName} de este espacio de trabajo, lo reemplazaremos como el exportador preferido por ${workspaceOwner}, el propietario del espacio de trabajo.`,
            removeMemberPromptTechContact: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Si eliminas a ${memberName} de este espacio de trabajo, lo reemplazaremos como contacto técnico por ${workspaceOwner}, el propietario del espacio de trabajo.`,
            removeMemberPromptPendingApproval: (memberName: string) =>
                `${memberName} tiene gastos pendientes por aprobar. Por favor, pídeles que aprueben o tomen el control de sus informes antes de eliminarlos del espacio de trabajo.`,
            cannotRemoveUserDueToReport: ({memberName}: {memberName: string}) =>
                `${memberName} tiene un informe en proceso pendiente de acción. Pídele que complete la acción requerida antes de eliminarlo del espacio de trabajo.`,
            configureHRSync: (providerName: string) => `Configura la sincronización de ${providerName}.`,
            syncWithHR: (providerName: string) => `Sincronizar con ${providerName}`,
            makeCardAdmin: () => ({one: 'Hacer administrador de tarjetas', other: 'Hacer administradores de tarjetas'}),
            cardAdmins: 'Administradores de tarjetas',
            peopleAdmins: 'Administradores de personas',
            paymentsAdmins: 'Administradores de pagos',
            members: 'Miembros',
            workArrangement: 'Modalidad de trabajo',
            officeBased: 'En oficina',
            noRegularWorkspace: 'Remoto o móvil',
            workArrangementPage: {
                title: 'Modalidad de trabajo',
                optionOfficeBasedHelp: 'La persona se desplaza habitualmente a una oficina. Los desplazamientos ordinarios quedan excluidos del reembolso.',
                optionNoRegularWorkspaceHelp:
                    'La persona miembro trabaja desde casa o viaja entre ubicaciones sin una oficina fija, por lo que no se aplican las normas sobre desplazamientos.',
                futureOnlyNote: 'Los cambios se aplican solo a los cálculos de kilometraje futuros. Los gastos de kilometraje existentes no se recalculan.',
            },
            officeLocation: 'Ubicación de la oficina',
            officeLocationWithAddress: ({name, address}: {name: string; address: string}) => `${name} (${address})`,
            categoryVisibility: 'Visibilidad de categorías',
            allCategories: 'Todas las categorías',
            categoriesCount: ({count}: {count: number}) => ({
                one: '1 categoría',
                other: `${count} categorías`,
            }),
            categoryVisibilityRequiredModal: {title: 'Los miembros deben tener al menos una categoría', description: 'Selecciona al menos una categoría que esta persona pueda usar.'},
            changeOfficeLocation: 'Cambiar ubicación de la oficina',
            changeWorkArrangement: 'Cambiar modalidad de trabajo',
            editCategoryVisibility: 'Editar visibilidad de categoría',
            bulkCategoryVisibilitySaved: ({categoryCount, memberCount}: {categoryCount: string; memberCount: string}) =>
                `Establece ${categoryCount} para ${memberCount}. Esto reemplaza su visibilidad de categorías actual.`,
            newRolesBanner: {
                title: 'Nuevos roles disponibles',
                subtitle: '<label-text>Da a los miembros solo el acceso que necesitan con los nuevos roles de <strong>Solo aprobación</strong> e <strong>Invitado</strong>.</label-text>',
            },
        },
        accounting: {
            settings: 'configuración',
            title: 'Conexiones',
            qbo: 'QuickBooks Online',
            intuitEnterpriseSuite: 'Intuit Enterprise Suite',
            qbd: 'QuickBooks Desktop',
            xero: 'Xero',
            netsuite: 'NetSuite',
            intacct: 'Sage Intacct',
            rillet: 'Rillet',
            dualEntry: 'DualEntry',
            sap: 'SAP',
            oracle: 'Oracle',
            microsoftDynamics: 'Microsoft Dynamics',
            connectionName: (connectionName: AllConnectionName) => {
                switch (connectionName) {
                    case CONST.POLICY.CONNECTIONS.NAME.QBO:
                        return 'QuickBooks Online';
                    case CONST.POLICY.CONNECTIONS.NAME.XERO:
                        return 'Xero';
                    case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
                        return 'NetSuite';
                    case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT:
                        return 'Sage Intacct';
                    case CONST.POLICY.CONNECTIONS.NAME.RILLET:
                        return 'Rillet';
                    case CONST.POLICY.CONNECTIONS.NAME.DUALENTRY:
                        return 'DualEntry';
                    case CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE:
                        return 'Campfire';
                    case CONST.POLICY.CONNECTIONS.NAME.DIGITS:
                        return 'Digits';
                    case CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS:
                        return 'Zoho Books';
                    case CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL:
                        return 'Dynamics 365 Business Central';
                    case CONST.POLICY.CONNECTIONS.NAME.ODOO:
                        return 'Odoo';
                    case CONST.POLICY.CONNECTIONS.NAME.COUNT:
                        return 'COUNT';
                    default: {
                        return '';
                    }
                }
            },
            errorODIntegration: (oldDotPolicyConnectionsURL) =>
                `Hay un error con una conexión que se ha configurado en Expensify Classic. [Ve a Expensify Classic para solucionar este problema.](${oldDotPolicyConnectionsURL})`,
            goToODToSettings: 'Ve a Expensify Classic para gestionar tus configuraciones.',
            integrationWaitlist: {
                comingSoon: 'Próximamente',
                joinWaitlist: 'Unirse a la lista de espera',
                onWaitlist: 'Estás en la lista de espera',
                onWaitlistButton: 'En lista de espera',
                onTheList: '¡Estás en la lista!',
                waitlistDescription: 'Concierge te enviará un mensaje para avisarte cuando esta integración esté lista y cómo conectarla.',
            },
            setup: 'Configurar',
            connectToSandbox: 'Conectar con Sandbox',
            lastSync: (relativeDate) => `Recién sincronizado ${relativeDate}`,
            notSync: 'No sincronizado',
            import: 'Importar',
            export: 'Exportar',
            advanced: 'Avanzado',
            other: 'Otro',
            syncNow: 'Sincronizar ahora',
            disconnect: 'Desconectar',
            reinstall: 'Reinstalar el conector',
            disconnectTitle: (connectionName = 'integración') => `Desconectar ${connectionName}`,
            syncError: (connectionName) => `No se puede conectar a ${connectionName}`,
            accounts: 'Plan de cuentas',
            taxes: 'Impuestos',
            imported: 'Importado',
            notImported: 'No importado',
            importAsCategory: 'Importado como categorías',
            importTypes: {
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.IMPORTED]: 'Importado',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: 'Importado como etiquetas',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT]: 'Importado',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NOT_IMPORTED]: 'No importado',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE]: 'No importado',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: 'Importado como campos de informe',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: 'Predeterminado del empleado NetSuite',
            },
            disconnectPrompt: (connectionName = 'integración') => `¿Estás seguro de que quieres desconectar ${connectionName}?`,
            enterCredentials: 'Ingresa tus credenciales',
            reconnect: 'Reconectar',
            updateCredentials: 'Actualizar credenciales',
            claimOffer: {
                xero: {
                    headline: '¡Obtén Xero gratis por 6 meses!',
                    description:
                        '<muted-text><centered-text>¿Nuevo en Xero? Los clientes de Expensify obtienen 6 meses gratis. Reclama tu oferta a continuación.</centered-text></muted-text>',
                    connectButton: 'Conectar con Xero',
                },
                uber: {
                    headerTitle: 'Uber for Business',
                    headline: 'Obtén 5% de descuento en viajes de Uber',
                    description: `<muted-text><centered-text>Activa Uber for Business a través de Expensify y ahorra 5% en todos los viajes de negocios hasta junio. <a href="${CONST.UBER_TERMS_LINK}">Aplican términos.</a></centered-text></muted-text>`,
                    connectButton: 'Conectar con Uber for Business',
                },
            },
            connections: {
                syncStageName: (stage: PolicyConnectionSyncStage, integrationName = 'QuickBooks Online') => {
                    switch (stage) {
                        case 'quickbooksOnlineImportCustomers':
                        case 'quickbooksDesktopImportCustomers':
                            return 'Importando clientes';
                        case 'quickbooksOnlineImportEmployees':
                        case 'netSuiteSyncImportEmployees':
                        case 'intacctImportEmployees':
                        case 'quickbooksDesktopImportEmployees':
                            return 'Importación de empleados';
                        case 'quickbooksOnlineImportAccounts':
                        case 'quickbooksDesktopImportAccounts':
                            return 'Importando cuentas';
                        case 'quickbooksOnlineImportClasses':
                        case 'quickbooksDesktopImportClasses':
                            return 'Importar clases';
                        case 'quickbooksOnlineImportLocations':
                            return 'Importando ubicaciones';
                        case 'quickbooksOnlineImportProcessing':
                            return 'Procesando datos importados';
                        case 'quickbooksOnlineSyncBillPayments':
                        case 'intacctImportSyncBillPayments':
                            return 'Sincronización de informes reembolsados y pagos de facturas';
                        case 'quickbooksOnlineSyncTaxCodes':
                            return 'Importando códigos de impuestos';
                        case 'quickbooksOnlineCheckConnection':
                            return `Comprobando la conexión de ${integrationName}`;
                        case 'quickbooksOnlineImportMain':
                            return `Importando datos de ${integrationName}`;
                        case 'startingImportXero':
                            return 'Importando datos de Xero';
                        case 'startingImportQBO':
                            return `Importando datos de ${integrationName}`;
                        case 'startingImportQBD':
                        case 'quickbooksDesktopImportMore':
                            return 'Importar datos de QuickBooks Desktop';
                        case 'quickbooksDesktopImportTitle':
                            return 'Título de importación';
                        case 'quickbooksDesktopImportApproveCertificate':
                            return 'Importando certificado de aprobación';
                        case 'quickbooksDesktopImportDimensions':
                            return 'Importando dimensiones';
                        case 'quickbooksDesktopImportSavePolicy':
                            return 'Importando política de guardado';
                        case 'quickbooksDesktopWebConnectorReminder':
                            return 'Todavía se están sincronizando los datos con QuickBooks... Asegúrate de que Web Connector esté en ejecución';
                        case 'quickbooksOnlineSyncTitle':
                            return `Sincronizando datos de ${integrationName}`;
                        case 'quickbooksOnlineSyncLoadData':
                        case 'xeroSyncStep':
                        case 'intacctImportData':
                            return 'Cargando datos';
                        case 'quickbooksOnlineSyncApplyCategories':
                            return 'Actualizando categorías';
                        case 'quickbooksOnlineSyncApplyCustomers':
                            return 'Actualización de clientes/proyectos';
                        case 'quickbooksOnlineSyncApplyEmployees':
                            return 'Actualizando la lista de personas';
                        case 'quickbooksOnlineSyncApplyClassesLocations':
                            return 'Actualizando campos del informe';
                        case 'jobDone':
                            return 'Esperando a que se carguen los datos importados';
                        case 'xeroSyncImportChartOfAccounts':
                            return 'Sincronizando plan de cuentas';
                        case 'xeroSyncImportCategories':
                            return 'Sincronizando categorías';
                        case 'xeroSyncImportCustomers':
                            return 'Sincronizando clientes';
                        case 'xeroSyncXeroReimbursedReports':
                            return 'Marcar los informes de Expensify como reembolsados';
                        case 'xeroSyncExpensifyReimbursedReports':
                            return 'Marcar facturas y cobros de Xero como pagados';
                        case 'xeroSyncImportTrackingCategories':
                            return 'Sincronizando categorías de seguimiento';
                        case 'xeroSyncImportBankAccounts':
                            return 'Sincronizando cuentas bancarias';
                        case 'xeroSyncImportTaxRates':
                            return 'Sincronizando tasas de impuestos';
                        case 'xeroCheckConnection':
                            return 'Comprobando la conexión con Xero';
                        case 'xeroSyncTitle':
                            return 'Sincronizando datos de Xero';
                        case 'netSuiteSyncConnection':
                            return 'Iniciando la conexión con NetSuite';
                        case 'netSuiteSyncCustomers':
                            return 'Importando clientes';
                        case 'netSuiteSyncInitData':
                            return 'Recuperando datos de NetSuite';
                        case 'netSuiteSyncImportTaxes':
                            return 'Importando impuestos';
                        case 'netSuiteSyncImportItems':
                            return 'Importando elementos';
                        case 'netSuiteSyncData':
                            return 'Importar datos en Expensify';
                        case 'netSuiteSyncAccounts':
                            return 'Sincronizando cuentas';
                        case 'netSuiteSyncCurrencies':
                            return 'Sincronizando divisas';
                        case 'netSuiteSyncCategories':
                            return 'Sincronizando categorías';
                        case 'netSuiteSyncReportFields':
                            return 'Importar datos como campos de informe de Expensify';
                        case 'netSuiteSyncTags':
                            return 'Importar datos como etiquetas de Expensify';
                        case 'netSuiteSyncUpdateConnectionData':
                            return 'Actualizando información de la conexión';
                        case 'netSuiteSyncNetSuiteReimbursedReports':
                            return 'Marcar los informes de Expensify como reembolsados';
                        case 'netSuiteSyncExpensifyReimbursedReports':
                            return 'Marcar las facturas y los recibos de NetSuite como pagados';
                        case 'netSuiteImportVendorsTitle':
                            return 'Importación de proveedores';
                        case 'netSuiteImportCustomListsTitle':
                            return 'Importación de listas personalizadas';
                        case 'netSuiteSyncImportCustomLists':
                            return 'Importación de listas personalizadas';
                        case 'netSuiteSyncImportSubsidiaries':
                            return 'Importación de subsidiarias';
                        case 'netSuiteSyncImportVendors':
                        case 'quickbooksDesktopImportVendors':
                            return 'Importación de proveedores';
                        case 'intacctCheckConnection':
                            return 'Comprobando la conexión con Sage Intacct';
                        case 'intacctImportDimensions':
                            return 'Importando dimensiones de Sage Intacct';
                        case 'intacctImportTitle':
                            return 'Importar datos de Sage Intacct';
                        case 'financialForceSyncTitle':
                            return 'Sincronizando datos de Certinia';
                        case 'financialForceSyncStep':
                            return 'Sincronizando conexión con Certinia';
                        case 'financialForceSyncCategories':
                            return 'Importando categorías';
                        case 'financialForceSyncTags':
                            return 'Importando etiquetas';
                        case 'financialForceSyncVendors':
                            return 'Importación de proveedores';
                        case 'financialForceSyncContacts':
                            return 'Importando contactos';
                        case 'financialForceSyncCompanies':
                            return 'Importando empresas';
                        case 'financialForceSyncUsers':
                            return 'Importando usuarios';
                        case 'financialForceSyncDimensions':
                            return 'Importando dimensiones';
                        case 'financialForceMarkAsReimbursed':
                            return 'Marcar informes como reembolsados';
                        case 'rilletSyncTitle':
                            return 'Sincronizando datos de Rillet';
                        case 'rilletSyncConnection':
                            return 'Inicializando la conexión con Rillet';
                        case 'rilletSyncImportData':
                            return 'Cargando datos';
                        case 'dualEntrySyncTitle':
                            return 'Sincronizando datos de DualEntry';
                        case 'dualEntrySyncConnection':
                            return 'Iniciando conexión con DualEntry';
                        case 'dualEntrySyncImportData':
                            return 'Cargando datos';
                        case 'dualEntrySyncPayments':
                            return 'Sincronizando pagos a proveedores';
                        case 'dualEntrySyncCardSettlements':
                            return 'Sincronizando liquidaciones de tarjetas';
                        case 'dualEntrySyncTravelSettlements':
                            return 'Sincronizando liquidaciones de viaje';
                        case 'campfireSyncTitle':
                            return 'Sincronizando datos de Campfire';
                        case 'campfireSyncConnection':
                            return 'Iniciando conexión con Campfire';
                        case 'zohoBooksSyncTitle':
                            return 'Sincronizando datos de Zoho Books';
                        case 'zohoBooksSyncConnection':
                            return 'Iniciando conexión con Zoho Books';
                        case 'odooSyncSubsidiaries':
                            return 'Sincronizando empresas';
                        case 'odooSyncAccounts':
                            return 'Sincronizando el plan de cuentas';
                        case 'odooSyncAnalyticPlans':
                            return 'Sincronizando planes analíticos';
                        case 'odooSyncTaxRates':
                            return 'Sincronizando tasas de impuestos';
                        case 'odooSyncVendors':
                            return 'Sincronizando proveedores';
                        case 'odooSyncConnection':
                            return 'Inicializando la conexión con Odoo';
                        case 'countSyncTitle':
                            return 'Sincronizando datos de COUNT';
                        case 'countSyncConnection':
                            return 'Iniciando conexión con COUNT';
                        case 'countSyncImportData':
                            return 'Cargando datos';
                        case 'countSyncPayments':
                            return 'Sincronizando pagos a proveedores';
                        case 'campfireSyncImportData':
                            return 'Cargando datos';
                        case 'campfireSyncPayments':
                            return 'Sincronizando pagos a proveedores';
                        case 'campfireSyncCardSettlements':
                            return 'Sincronizando liquidaciones de tarjetas';
                        case 'campfireSyncTravelSettlements':
                            return 'Sincronizando liquidaciones de viaje';
                        case 'digitsSyncTitle':
                            return 'Sincronizando datos de Digits';
                        case 'digitsSyncConnection':
                            return 'Iniciando conexión con Digits';
                        case 'digitsSyncImportData':
                            return 'Cargando datos';
                        case 'digitsSyncPayments':
                            return 'Sincronizando pagos a proveedores';
                        case 'digitsSyncCardSettlements':
                            return 'Sincronizando liquidaciones de tarjetas';
                        case 'digitsSyncTravelSettlements':
                            return 'Sincronizando liquidaciones de viaje';
                        case 'businessCentralSyncTitle':
                            return 'Sincronizando datos de Dynamics 365 Business Central';
                        case 'businessCentralSyncConnection':
                            return 'Iniciando la conexión a Dynamics 365 Business Central';
                        case 'businessCentralSyncImportData':
                            return 'Cargando datos';
                        default: {
                            return `Falta la traducción para la etapa: ${stage}`;
                        }
                    }
                },
            },
            preferredExporter: 'Exportador preferido',
            exportPreferredExporterNote: 'El exportador preferido puede ser cualquier administrador del espacio de trabajo.',
            exportPreferredExporterSubNote: 'Una vez configurado, el exportador preferido verá los informes para exportar en tu cuenta.',
            exportAs: 'Exportar cómo',
            exportOutOfPocket: ' Exportar gastos por cuenta propia como',
            exportCompanyCard: 'Exportar gastos de la tarjeta de empresa como',
            exportDate: 'Fecha de exportación',
            defaultVendor: 'Proveedor predeterminado',
            defaultVendorHelperText: (isSet: boolean, fallbackVendorName?: string) =>
                isSet || !fallbackVendorName
                    ? `Los gastos que no se concilien automáticamente se asignarán por defecto a este proveedor.`
                    : `Los gastos que no se concilien automáticamente se asignarán a este proveedor de forma predeterminada. En caso contrario, se exportarán como ${fallbackVendorName}.`,
            defaultVendorSelectHeader: `Elige un proveedor predeterminado para los gastos que no se asignen automáticamente.`,
            defaultAccount: 'Cuenta predeterminada',
            autoSync: 'Autosincronización',
            autoSyncDescription: 'Sincroniza NetSuite y Expensify automáticamente, todos los días. Exporta el informe finalizado en tiempo real',
            reimbursedReports: 'Sincronizar informes reembolsados',
            cardReconciliation: 'Conciliación de tarjetas',
            reconciliationAccount: 'Cuenta de conciliación',
            continuousReconciliation: 'Conciliación continua',
            saveHoursOnReconciliation:
                'Ahorra horas de conciliación en cada período contable haciendo que Expensify concilie continuamente los extractos y liquidaciones de la Tarjeta Expensify en tu nombre.',
            enableContinuousReconciliation: (accountingAdvancedSettingsLink, connectionName) =>
                `<muted-text-label>Para activar la Conciliación Continua, activa la <a href="${accountingAdvancedSettingsLink}">auto-sync</a> para ${connectionName}.</muted-text-label>`,
            chooseReconciliationAccount: {
                chooseBankAccount: 'Elige la cuenta bancaria con la que se conciliarán los pagos de tu Tarjeta Expensify.',
                settlementAccountReconciliation: (settlementAccountUrl, lastFourPAN) =>
                    `Asegúrate de que esta cuenta coincide con <a href="${settlementAccountUrl}">la cuenta de liquidación de tu Tarjeta Expensify</a> (que termina en ${lastFourPAN}) para que la conciliación continua funcione correctamente.`,
                chooseTravelBillingBankAccount: 'Elige la cuenta bancaria con la que se conciliarán los pagos de tu facturación de viajes consolidada.',
                travelBillingSettlementAccountReconciliation: (lastFourPAN: string) =>
                    `Asegúrate de que esta cuenta coincida con tu cuenta de liquidación de Facturación Consolidada de Viajes (terminada en ${lastFourPAN}) para que la Reconciliación Continua funcione correctamente.`,
            },
            syncTravelBillingSettlements: 'Sincronizar liquidaciones de facturación de viajes consolidadas',
            syncTravelBillingSettlementsNoAccountTooltip: 'Para desbloquearlo, configura una cuenta para tus exportaciones.',
            syncTravelBillingSettlementsNoAutoSyncTooltip: 'Para desbloquear, habilita la sincronización automática.',
            campfire: 'Campfire',
            digits: 'Digits',
            zohoBooks: 'Zoho Books',
            continuousReconciliationFeedSelection:
                '<muted-text-label>La conciliación continua se configura por cada fuente de tarjetas. Selecciona una fuente para cambiar cuál estás configurando.</muted-text-label>',
            businessCentral: 'Dynamics 365 Business Central',
            odoo: 'Odoo',
            count: 'COUNT',
            qboConnectionExpiring: ({date}: {date: string}) => `Tu conexión con QuickBooks Online caduca el ${date}.`,
            qboConnectionExpired: ({date}: {date: string}) => `Tu conexión con QuickBooks Online caducó el ${date}.`,
            netSuiteOAuthMigrationRequired: 'Actualiza tu conexión con NetSuite a OAuth 2.0 antes de febrero de 2027.',
            netSuiteOAuthMigrationRequiredUrgent: 'Tu conexión con NetSuite requiere una actualización inmediata a OAuth 2.0.',
            netSuiteOAuthUpgradeNow: 'Mejorar ahora',
            connectPage: {
                title: (integrationName: string) => `Conectar con ${integrationName}`,
                importChartOfAccounts: 'Importar plan de cuentas',
                importCodingFields: 'Importar campos de codificación',
                exportApprovedExpenses: 'Exportar gastos aprobados',
                exportPaymentsAndSettlements: 'Exportar pagos y liquidaciones',
            },
        },
        card: {
            issueCard: 'Emitir tarjeta',
            chooseRule: 'Elige una regla',
            searchRules: 'Buscar regla de gasto',
            getStartedIssuing: 'Empieza emitiendo tu primera tarjeta virtual o física.',
            issueNewCard: {
                whoNeedsCard: '¿Quién necesita una tarjeta?',
                inviteNewMember: 'Invitar nuevo miembro',
                findMember: 'Buscar miembro',
                chooseCardType: 'Elegir un tipo de tarjeta',
                physicalCard: 'Tarjeta física',
                physicalCardDescription: 'Ideal para los consumidores habituales',
                virtualCard: 'Tarjeta virtual',
                virtualCardDescription: 'Instantáneo y flexible',
                chooseLimitType: 'Elegir un tipo de límite',
                smartLimit: 'Límite inteligente',
                smartLimitDescription: 'Gasta hasta un determinado importe antes de requerir aprobación',
                smartLimitDisabledDescription: (workspaceWorkflowsLink?: string) =>
                    `<muted-text-label>Gasta hasta un determinado importe antes de requerir aprobación. ${workspaceWorkflowsLink ? `<a href="${workspaceWorkflowsLink}">Habilita las aprobaciones</a>` : 'Habilita las aprobaciones'} para seleccionar esta opción.</muted-text-label>`,
                monthly: 'Mensual',
                monthlyDescription: 'Gasta hasta un determinado importe al mes',
                fixedAmount: 'Importe fijo',
                fixedAmountDescription: 'Gasta hasta un determinado importe una vez',
                cardLimitError: 'Por favor, introduce un importe menor a $21,474,836',
                setLimit: 'Establecer un límite',
                giveItName: 'Dale un nombre',
                giveItNameInstruction: 'Hazlo lo suficientemente único para distinguirla de otras tarjetas. ¡Los casos de uso específicos son aún mejores!',
                cardName: 'Nombre de la tarjeta',
                letsDoubleCheck: 'Vuelve a comprobar que todo parece correcto. ',
                willBeReadyToUse: 'Esta tarjeta estará lista para su uso inmediato.',
                willBeReadyToShip: 'Esta tarjeta estará lista para enviarse de inmediato.',
                cardholder: 'Titular de la tarjeta',
                cardholderName: 'Nombre del titular de la tarjeta',
                cardholderContact: 'Contacto del titular de la tarjeta',
                cardType: 'Tipo de tarjeta',
                limit: 'Limite',
                limitType: 'Tipo de limite',
                disabledApprovalForSmartLimitError: 'Por favor, habilita las aprobaciones en <strong>Flujos de trabajo > Aprobaciones</strong> antes de configurar los límites inteligentes',
                singleUse: 'De un solo uso',
                singleUseDescription: 'Expira después de una transacción',
                validFrom: 'Válido desde',
                startDate: 'Fecha de inicio',
                endDate: 'Fecha de fin',
                noExpirationHint: 'Una tarjeta sin fecha de vencimiento no expirará',
                validFromTo: ({startDate, endDate}: {startDate: string; endDate: string}) => `Válido desde ${startDate} hasta ${endDate}`,
                validFromToWithoutText: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} a ${endDate}`,
                combineWithExpiration: 'Combina con opciones de vencimiento para un control de gasto adicional',
                enterValidDate: 'Ingresa una fecha válida',
                expirationDate: 'Fecha de vencimiento',
                limitAmount: 'Importe del límite',
                setCardRules: 'Configurar reglas de la tarjeta',
                addSpendRule: 'Añadir regla de gasto',
                addExpirationDate: 'Añade la fecha de vencimiento',
                addExpirationDateDescription: 'Si no se establece una fecha específica, la tarjeta caducará según la fecha de vencimiento existente en la tarjeta.',
                amount: 'Importe',
                copyExisting: 'Copiar existente',
                createNew: 'Crear nuevo',
                spendRulesEmptyStateTitle: 'No hay reglas para elegir',
                spendRulesEmptyStateSubtitle: 'Todavía no hay reglas. Puedes crear una desde la pantalla anterior.',
                enterShippingAddress: 'Introduce la dirección de envío',
                shippingAddressDescription: 'Dinos a dónde debemos enviar la nueva tarjeta.',
                promptCardholder: 'Solicitar al titular de la tarjeta',
                promptCardholderDescription: 'Se le pedirá a la persona titular de la tarjeta que introduzca o confirme su dirección de envío.',
                enterAddress: 'Introduce la dirección',
                enterAddressDescription: 'Introduce una dirección de envío para la tarjeta (por ejemplo, la dirección de casa del titular de la tarjeta o una dirección de oficina).',
                shippingAddress: 'Dirección de envío',
                enterPhoneNumber: 'Introduce el número de teléfono',
                phoneNumberDescription: 'La persona titular de la tarjeta aún no tiene un número de teléfono y necesitamos uno para enviar la tarjeta.',
            },
            deactivateCardModal: {
                deactivate: 'Desactivar',
                deactivateCard: 'Desactivar tarjeta',
                deactivateConfirmation: 'Al desactivar esta tarjeta, se rechazarán todas las transacciones futuras y no se podrá deshacer.',
            },
        },
        hr: {
            connectionsSubtitle:
                'Conéctate a tu sistema de RR. HH. para sincronizar los datos de empleados, emparejar automáticamente los reembolsos con las personas correctas y mantener los gastos de tu equipo precisos sin trabajo manual.',
            alreadyConnectedTitle: 'No se puede conectar a varias plataformas de RR. HH.',
            alreadyConnectedPrompt: 'Debes desconectar tu plataforma de RR. HH. actual antes de conectar otra.',
            connectionDescription: (providerName: string) => `Conecta ${providerName} para mantener sincronizadas las aprobaciones de empleados con tu espacio de trabajo.`,
            providerApprovalMode: (providerName: string) => `Modo de aprobación de ${providerName}`,
            providerFinalApprover: (providerName: string) => `Aprobador final de ${providerName}`,
            syncing: 'Sincronizando empleados',
            approvalModeDescription: (providerName: string) => `Los miembros y gerentes están configurados para sincronizarse con ${providerName}.`,
            approvalModeDescriptions: {
                basic: 'Todos los usuarios envían a una sola persona para su procesamiento y aprobación.',
                manager: (providerName: string) => `Los empleados envían informes a su gerente directo configurado en ${providerName}.`,
                custom: 'Configuraré manualmente los flujos de aprobación en Expensify.',
            },
            syncStageName: (stage) => {
                switch (stage) {
                    case 'gustoSyncTitle':
                        return 'Sincronizar empleados de Gusto';
                    case 'gustoSyncLoadData':
                        return 'Cargando datos desde Gusto';
                    case 'gustoSyncProvisioning':
                        return 'Aprovisionar empleados en la política';
                    case 'zenefitsSyncTitle':
                        return 'Sincronización de empleados de TriNet';
                    case 'zenefitsSyncLoadData':
                        return 'Cargando datos desde TriNet';
                    case 'zenefitsSyncProvisioning':
                        return 'Aprovisionar empleados en la política';
                    case 'jobDone':
                        return 'Esperando a que se carguen los datos importados';
                    default: {
                        return `Falta la traducción para la etapa: ${stage}`;
                    }
                }
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 empleado',
                    other: (count: number) => `${count} empleados`,
                }),
            },
            gusto: {
                title: 'Gusto',
            },
            zenefits: {
                title: 'TriNet',
            },
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Conectado. ${setupLink ? `<a href="${setupLink}">Completa la configuración</a>` : 'Completar configuración'} para importar empleados.</muted-text-label>`,
            mergeHR: {
                groups: {
                    title: 'Grupos',
                    description: 'Elige los grupos de empleados que te gustaría sincronizar con este espacio de trabajo',
                    staleSelectionError: (providerName: string) =>
                        `Algunos de los grupos que seleccionaste ya no existen en ${providerName}, por lo que sus empleados han dejado de sincronizarse.`,
                    updateSelectionLink: 'Actualiza tus grupos.',
                    noGroupsFound: 'No se han encontrado grupos',
                    noGroupsFoundDescription:
                        'No hay grupos para seleccionar ahora mismo. Guarda sin grupos seleccionados para sincronizar a todos los empleados o vuelve a sincronizar la conexión cuando existan nuevos grupos.',
                    unnamedGroup: (groupID: string) => `Grupo sin nombre (${groupID})`,
                },
            },
        },
        recruiting: {
            connectionsSubtitle:
                'Conéctate a tu sistema de selección para sincronizar los datos de los candidatos, vincular automáticamente los reembolsos con las personas correctas y mantener los gastos de tu equipo precisos sin trabajo manual.',
            alreadyConnectedTitle: 'No se puede conectar a varias plataformas ATS',
            alreadyConnectedPrompt: 'Debes desconectar tu ATS actual antes de conectar otro.',
            syncing: 'Sincronizando candidatos',
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Conectado. ${setupLink ? `<a href="${setupLink}">Completar configuración</a>` : 'Completar configuración'} para importar candidatos.</muted-text-label>`,
            importSettings: 'Importar ajustes',
            defaultApprover: 'Aprobador predeterminado',
            approverFields: {recruiter: 'Reclutador', recruitingCoordinator: 'Coordinador de selección', hiringManager: 'responsable de contratación'},
            filters: {
                description: (providerName: string) => `Selecciona qué miembros se importan desde ${providerName}. Puedes elegir entre etapas de trabajo, etiquetas y oficinas.`,
                stages: {
                    title: 'Etapa del trabajo',
                    description: 'Elige la fase del puesto de los candidatos que te gustaría sincronizar con este espacio de trabajo',
                    toggleTitle: 'Fases del trabajo',
                    allSelected: 'Todas las fases del trabajo',
                },
                tags: {
                    title: 'Etiqueta',
                    description: 'Elige las etiquetas de los candidatos que te gustaría sincronizar con este espacio de trabajo',
                    toggleTitle: 'Etiquetas',
                    allSelected: 'Todas las etiquetas',
                },
                offices: {
                    title: 'Oficina',
                    description: 'Elige las oficinas de las personas candidatas que te gustaría sincronizar con este espacio de trabajo',
                    toggleTitle: 'Oficinas',
                    allSelected: 'Todas las oficinas',
                },
                enableJobStagesOrTags: 'Selecciona al menos una etapa de trabajo o etiqueta para continuar',
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 candidato',
                    other: (count: number) => `${count} candidatos`,
                }),
            },
            approverField: `Primer aprobador`,
            finalApprover: `Aprobador final`,
            finalApproverOptional: 'Aprobador final (opcional)',
            approvalModeDescription: (providerName: string) => `Establece el aprobador para los nuevos miembros que se importen desde ${providerName} a Expensify.`,
            approverFieldDescription: (providerName: string, approverFields: string[]) => {
                const fieldNames = approverFields.map((approverField) => approverField.toLowerCase());
                const lastFieldName = fieldNames.at(-1) ?? '';
                const fieldList = fieldNames.length > 2 ? `su ${fieldNames.slice(0, -1).join(', ')}, o ${lastFieldName}` : `ya sea su ${fieldNames.join('o su')}`;
                return `Elige al primer aprobador para tus candidatos: ${fieldList} asignado en ${providerName}.`;
            },
            approvalModeDescriptions: {
                basic: 'Elige un único aprobador',
                advanced: `El reclutador o coordinador del candidato se convierte en su aprobador de gastos`,
                custom: 'Configura aprobadores manualmente en Expensify',
            },
        },
        merge: {
            syncNow: 'Sincronizar ahora',
            disconnect: 'Desconectar',
            disconnectTitle: (providerName: string) => `Desconectar ${providerName}`,
            disconnectPrompt: (providerName: string) => `¿Seguro que quieres desconectar ${providerName}?`,
            lastSync: (relativeDate: string) => `Última sincronización ${relativeDate}`,
            notSync: 'No sincronizado',
            syncError: (providerName: string) => `No se puede conectar con ${providerName}`,
            authenticationError: (providerName: string) => `No se puede conectar a ${providerName} porque la conexión ha caducado.`,
            reconnect: 'Volver a conectar',
            reconnectLink: 'Volver a conectar.',
            notSet: 'No configurado',
            completeSetup: 'Completar configuración',
            approvalMode: 'Modo de aprobación',
            finalApprover: 'Aprobador final',
            approvalModes: {
                basic: 'Aprobación básica',
                manager: 'Aprobación del gerente',
                custom: 'Aprobación personalizada',
                advanced: 'Aprobación avanzada',
            },
            approvalModeWarningTitle: '¿Cambiar modo de aprobación?',
            approvalModeWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `¿Seguro que quieres cambiar el modo de aprobación de este espacio de trabajo? Obtén más información sobre los diferentes modos de flujo de trabajo con ${providerName} en nuestro <a href="${helpSiteURL}">sitio de ayuda</a>.`,
            approvalModeDeleteWorkflowsWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Cambiar el modo de aprobación borrará todos los flujos de aprobación existentes. Obtén más información sobre los diferentes modos de flujo de trabajo habilitados por ${providerName} en nuestro <a href="${helpSiteURL}">sitio de ayuda</a>.`,
            approvalModeWarningConfirm: 'Cambiar modo de aprobación',
            syncingModalTitle: 'Tu conexión se está sincronizando',
            syncingModalDescription: 'La primera conexión puede tardar un poco. Se te notificará de cualquier error.',
            syncLimitReached: {title: 'Inténtalo de nuevo mañana', prompt: 'Has alcanzado tu límite de sincronización de hoy.'},
            syncResults: {
                title: (provider: string) => `Sincronización de ${provider} completada`,
                successTitle: (provider: string) => `¡Se ha sincronizado correctamente tu conexión con ${provider}!`,
                added: 'Añadido',
                removed: 'Eliminado',
                skipped: 'Omitido',
            },
        },
        export: {
            notReadyHeading: 'No está listo para exportar',
            notReadyDescription:
                'Los borradores o informes de gastos pendientes no se pueden exportar al sistema contabilidad. Por favor, apruebe o pague estos gastos antes de exportarlos.',
        },
        invoices: {
            sendInvoice: 'Enviar factura',
            sendFrom: 'Enviar desde',
            invoicingDetails: 'Detalles de facturación',
            invoicingDetailsDescription: 'Esta información aparecerá en tus facturas.',
            companyName: 'Nombre de la empresa',
            companyWebsite: 'Sitio web de la empresa',
            paymentMethods: {
                personal: 'Personal',
                business: 'Empresas',
                chooseInvoiceMethod: 'Elija un método de pago:',
                payingAsIndividual: 'Pago individual',
                payingAsBusiness: 'Pagar como una empresa',
            },
            invoiceBalance: 'Saldo de la factura',
            invoiceBalanceSubtitle: 'Este es tu saldo actual de la recaudación de pagos de facturas. Se transferirá automáticamente a tu cuenta bancaria si has agregado una.',
            bankAccountsSubtitle: 'Agrega una cuenta bancaria para hacer y recibir pagos de facturas.',
        },
        invite: {
            member: 'Invitar miembros',
            members: 'Invitar miembros',
            invitePeople: 'Invitar nuevos miembros',
            genericFailureMessage: 'Se ha producido un error al invitar al miembro al espacio de trabajo. Vuelva a intentarlo.',
            pleaseEnterValidLogin: `Asegúrese de que el correo electrónico o el número de teléfono sean válidos (p. ej. ${CONST.EXAMPLE_PHONE_NUMBER}).`,
            user: 'miembro',
            users: 'miembros',
            invited: 'invitó',
            removed: 'eliminó',
            to: 'a',
            from: 'de',
        },
        inviteMessage: {
            confirmDetails: 'Confirma los detalles',
            inviteMessagePrompt: '¡Añadir un mensaje para hacer tu invitación destacar!',
            personalMessagePrompt: 'Mensaje',
            inviteNoMembersError: 'Por favor, selecciona al menos un miembro a invitar.',
            genericFailureMessage: 'Se ha producido un error al invitar al miembro al espacio de trabajo. Por favor, vuelva a intentarlo.',
            joinRequest: ({user, workspaceName}) => `${user} solicitó unirse al espacio de trabajo ${workspaceName}`,
        },
        distanceRates: {
            oopsNotSoFast: 'Ups! No tan rápido...',
            workspaceNeeds: 'Un espacio de trabajo necesita al menos una tasa de distancia activa.',
            requireMapOrGPSDescription: 'Se deshabilitará la introducción manual y del cuentakilómetros.',
            requireMapOrGPSLockedByCommuterExclusions:
                'Excluir desplazamientos necesita datos de ruta, por lo que la distancia del mapa o del GPS siempre es obligatoria mientras esté activado. Para cambiar esta configuración, establece Excluir desplazamientos en «No excluir desplazamientos».',
            commuterExclusions: {
                title: 'Excluir desplazamientos al trabajo',
                summaryDisabled: 'Sin exclusión por desplazamiento al trabajo',
                summaryFixedDistance: ({distance, unit}: {distance: number; unit: string}) => `Excluir ${distance} ${unit} por reclamación`,
                summaryHomeAndOffice: 'Usa las ubicaciones de casa y oficina',
                optionDisabledTitle: 'No excluir desplazamientos al trabajo',
                optionDisabledHelp: 'No se ha eliminado ningún trayecto al trabajo de las reclamaciones.',
                optionFixedDistanceTitle: 'Eliminar distancia fija',
                optionFixedDistanceHelp: 'Resta la misma distancia de cada solicitud.',
                optionHomeAndOfficeTitle: 'Excluir desplazamiento habitual',
                optionHomeAndOfficeHelp: 'Resta el trayecto habitual de cada miembro según su hogar, modalidad de trabajo y oficina.',
                distanceLabel: 'Distancia',
                workspaceAddressRequired: {
                    title: 'No tan rápido...',
                    promptStart: 'No puedes habilitar la configuración de cálculo por casa y oficina hasta que primero añadas una ubicación de oficina en',
                    linkText: 'Resumen',
                    promptEnd: '.',
                    cta: 'Entendido',
                },
                errors: {
                    distanceMustBePositive: 'La distancia debe ser un número entero positivo.',
                    invalidAddress: 'Por favor, introduce una dirección válida',
                    distanceTooLarge: 'La distancia es demasiado grande.',
                },
                workArrangement: {
                    title: 'Modalidad de trabajo predeterminada',
                    officeBasedTitle: 'En oficina',
                    officeBasedHelp: 'El miembro se desplaza a una oficina. Los desplazamientos habituales quedan excluidos del reembolso.',
                    noRegularWorkplaceTitle: 'Remoto o móvil',
                    noRegularWorkplaceHelp: 'El miembro trabaja desde casa o se desplaza entre ubicaciones sin una oficina fija, por lo que las normas de desplazamiento no se aplican.',
                    startingPrompt: {
                        title: 'Configura una modalidad de trabajo habitual',
                        prompt: 'Elige la modalidad que se aplique a la mayoría de los miembros actuales. Más adelante podrás actualizar a los miembros individualmente o de forma masiva.',
                        officeBasedHelp: 'La mayoría de los miembros se desplazan a una oficina. Los desplazamientos habituales están excluidos.',
                        noRegularWorkplaceHelp: 'La mayoría de los miembros trabaja en remoto, así que las exclusiones de casa al trabajo normalmente no se aplican.',
                        confirm: 'Aplicar',
                    },
                },
            },
            distance: 'Distancia',
            centrallyManage: 'Gestiona centralizadamente las tasas, elige si contabilizar en millas o kilómetros, y define una categoría por defecto',
            emptyRates: {title: 'Aún no hay tasas de distancia', subtitle: 'Añade una tasa para reembolsar kilometraje con tasas personalizadas.'},
            rate: 'Tasa',
            addRate: 'Agregar tasa',
            findRate: 'Encontrar tasa',
            trackTax: 'Impuesto de seguimiento',
            deleteRates: () => ({
                one: 'Eliminar tasa',
                other: 'Eliminar tasas',
            }),
            enableRates: () => ({
                one: 'Activar tasa',
                other: 'Activar tasas',
            }),
            disableRates: () => ({
                one: 'Desactivar tasa',
                other: 'Desactivar tasas',
            }),
            enableRate: 'Activar tasa',
            status: 'Estado',
            statusActive: 'Activo',
            statusFuture: 'Futuro',
            statusExpired: 'Expirado',
            statusInactive: 'Inactivo',
            unit: 'Unidad',
            ukFuelRateTaxError: 'Añade una tasa impositiva del 20% para registrar los impuestos de las tarifas de combustible recomendadas del Reino Unido.',
            ukFuelRateTaxErrorWithIntegration: ({integrationName}: {integrationName: string}) =>
                `Añade una tasa impositiva del 20% en ${integrationName} para registrar los impuestos de las tarifas de combustible recomendadas del Reino Unido.`,
            taxFeatureNotEnabledMessage:
                '<muted-text>Los impuestos deben estar activados en el área de trabajo para poder utilizar esta función. Dirígete a <a href="#">Más funcionalidades</a> para hacer ese cambio.</muted-text>',
            deleteDistanceRate: 'Eliminar tasa de distancia',
            areYouSureDelete: () => ({
                one: '¿Estás seguro de que quieres eliminar esta tasa?',
                other: '¿Estás seguro de que quieres eliminar estas tasas?',
            }),
            errors: {
                rateNameRequired: 'El nombre de la tasa es obligatorio',
                existingRateName: 'Ya existe una tasa de distancia con este nombre',
                nameRequired: 'El nombre es obligatorio.',
                startDateMustBeBeforeEndDate: 'La fecha de inicio debe ser anterior a la fecha de fin',
                amountRequired: 'El importe es obligatorio.',
                taxReclaimableRequired: 'El impuesto recuperable en es obligatorio.',
                taxReclaimableMoreThanRate: (rate: string) => `El impuesto recuperable no puede ser mayor que la tasa (${rate}).`,
            },
            amountPerUnit: (unit: string) => `Importe por ${unit}`,
            startDate: 'Fecha de inicio',
            endDate: 'Fecha de fin',
            autoGeneratedRateTooltip: 'Esta tasa se genera automáticamente.',
            taxReclaimableOnAmount: (amount: string) => `Impuesto recuperable en ${amount}`,
            automaticRates: 'Tarifas automáticas',
            autoUpdateGovernmentRate: 'Actualizar automáticamente las tasas gubernamentales',
            autoUpdateGovernmentRateDescription: (countryPhrase: string) =>
                `Crea automáticamente nuevas tasas cuando ${countryPhrase} publique nuevas directrices. No modifica las tasas existentes.`,
            governmentRateCountries: {
                US: 'Estados Unidos',
                CA: 'Canadá',
                GB: 'Gran Bretaña',
                AU: 'Australia',
                AT: 'Austria',
                BE: 'Bélgica',
                FI: 'Finlandia',
                DE: 'Alemania',
                NL: 'los Países Bajos',
                PT: 'Portugal',
                ES: 'España',
                NO: 'Noruega',
                SE: 'Suecia',
                ZA: 'Sudáfrica',
                CH: 'Suiza',
                DK: 'Dinamarca',
                PL: 'Polonia',
            },
            governmentRateCountryGeneric: 'tu país',
            governmentRateSourceCountry: 'País de origen de las tasas de distancia',
            governmentRateCountrySelectionPrompt:
                'Para seguir usando la función de actualización automática de tasas de distancia gubernamentales, confirma qué país quieres usar en adelante.',
            currencyChangeGovernmentRateWarning: (currency: string, countryPhrase: string) =>
                `¡Atención! Cambiar la moneda del espacio de trabajo a ${currency} hará que se usen las tasas de kilometraje gubernamentales que publica ${countryPhrase}. ¿Seguro que quieres continuar?`,
            addRatePage: {
                basedOnDefaultCurrency: '<muted-text-label>Según la divisa predeterminada establecida en <a href="#">Espacio de trabajo &gt; Resumen</a></muted-text-label>',
                setInDistanceRateSettings: '<muted-text-label>Configurar en <a href="#">Tarifas de distancia &gt; Ajustes</a></muted-text-label>',
                whichCountry: '¿Para qué país es esta tasa?',
                otherCountry: 'Otro país',
                whatKindOfRate: '¿Qué tipo de tasa?',
                government: 'Gobierno',
                custom: 'Personalizado',
                matchesAuthority: (authority: string) => `Coincide con ${authority} y se actualiza automáticamente cuando cambie.`,
                alreadyHasGovernmentRate: 'Este espacio de trabajo ya tiene una tarifa gubernamental.',
                governmentRateAuthorities: {
                    US: 'el IRS',
                    CA: 'la ARC',
                    GB: 'HMRC',
                    AU: 'la ATO',
                    NO: 'la tasa estatal',
                    SE: 'Skatteverket',
                    ZA: 'SARS',
                    CH: 'la ESTV',
                    DK: 'Skattestyrelsen',
                    PL: 'el Ministerio de Infraestructuras de Polonia',
                    AT: 'la BMF',
                    BE: 'FPS BOSA',
                    FI: 'Vero',
                    DE: 'la BMF',
                    NL: 'la Belastingdienst',
                    PT: 'el IVA',
                    ES: 'la AEAT',
                },
                noGovernmentRateNotes: {
                    FR: 'El baremo de Francia varía según la potencia fiscal y la distancia anual, con una fórmula específica a partir de los 5.000 km.',
                    IT: 'Las tasas ACI de Italia se consultan según la marca, el modelo y el tipo de combustible.',
                    GR: 'Grecia no tiene una tasa gubernamental para empleadores privados.',
                    BG: 'Bulgaria reembolsa el combustible según el consumo normativo del coche, no según una tarifa por kilómetro.',
                    SK: 'Eslovaquia paga una cantidad fija más el combustible, lo que no encaja en una única tasa por kilómetro.',
                    CZ: 'Chequia paga una cantidad fija más combustible, lo que no encaja en una única tasa por km.',
                    HU: 'Hungría paga una cantidad fija más el combustible a los precios oficiales mensuales, lo que no encaja en una única tasa por kilómetro.',
                    RO: 'Rumanía reembolsa el combustible según una norma de consumo, no una tasa por kilómetro.',
                    SG: 'Singapur no tiene una tasa gubernamental. Los empleadores establecen la suya propia.',
                    HK: 'Hong Kong no tiene una tasa oficial del gobierno. Los empleadores establecen la suya propia.',
                },
                noGovernmentRateForOtherCountry: 'Todavía no hay una tasa gubernamental para este país.',
                noGovernmentRateForCountry: (country: string) => `Todavía no hay una tasa gubernamental para ${country}.`,
                unitPaidIn: (unit: string, currency: string) => `${unit}, pagado en ${currency}`,
                governmentRateNotes: {
                    AU: 'Exento de impuestos hasta 5.000 km al año. A partir de ahí, se retiene PAYG sobre el exceso.',
                    AT: 'Libre de impuestos hasta 30.000 km al año. A partir de esa cifra, la asignación es imponible',
                    NL: 'Una sola tasa cubre todos los tipos de transporte, incluida la bicicleta y caminar',
                    NO: 'Libre de impuestos hasta 3,50 NOK por km. El resto es salario sujeto a impuestos',
                    DK: 'Exento de impuestos hasta 20.000 km al año. A partir de esa cifra, se aplica una tarifa exenta más baja',
                    PL: 'El máximo para coches con motor de más de 900 cm³. Los motores más pequeños tienen un máximo más bajo',
                },
                governmentRateIndexedQuarterly: (date: string) => `Indexada cada trimestre. Esta es la tasa desde ${date}`,
                governmentRatePerSwedishMil: (amount: string) => `Skatteverket publica por milla sueca (10 km): ${amount} por milla para un coche`,
                tax: 'Impuesto',
                reclaimVATOnFuel: 'Recupera el IVA del combustible',
                fuelType: 'Tipo de combustible',
                taxOnlyReclaimableOnFuel: 'Solo se puede recuperar el impuesto sobre el combustible',
                savingTurnsOnTaxes: 'Al guardar, se activan los impuestos para este espacio de trabajo y se añade un impuesto estándar de IVA (20%).',
                savingTurnsOffTrackTax: 'Al guardar se desactiva la opción “Registrar impuestos” para todas las tasas de distancia de este espacio de trabajo.',
                addTaxRateInIntegration: (integrationName: string) =>
                    `Añade una tasa de impuesto del 20 % en ${integrationName} para recuperar el IVA. La vincularemos automáticamente a estas tasas.`,
                savingTurnsOnTaxesOnly: 'Al guardar, se activan los impuestos para este espacio de trabajo.',
                savingAddsUKFuelVATTaxRate: 'Al guardar se añade una tasa de IVA estándar (20%).',
            },
        },
        editor: {
            nameInputLabel: 'Nombre',
            descriptionInputLabel: 'Descripción',
            typeInputLabel: 'Tipo',
            initialValueInputLabel: 'Valor inicial',
            nameInputHelpText: 'Este es el nombre que verás en tu espacio de trabajo.',
            nameIsRequiredError: 'Debes definir un nombre para tu espacio de trabajo',
            currencyInputLabel: 'Moneda por defecto',
            currencyInputHelpText: 'Todas los gastos en este espacio de trabajo serán convertidos a esta moneda.',
            currencyInputDisabledText: (currency) => `La moneda predeterminada no se puede cambiar porque este espacio de trabajo está vinculado a una cuenta bancaria en ${currency}.`,
            save: 'Guardar',
            genericFailureMessage: 'Se ha producido un error al guardar el espacio de trabajo. Por favor, inténtalo de nuevo.',
            avatarUploadFailureMessage: 'No se pudo subir el avatar. Por favor, inténtalo de nuevo.',
            addressContext: 'Se requiere una dirección para habilitar Expensify Travel. Por favor, introduce una dirección asociada con tu negocio.',
            policy: 'Política de gastos',
            timezoneInputLabel: 'Zona horaria',
            timezoneInputHelpText: 'Tu zona horaria se usa para el envío automático de informes',
            timezoneErrorMessage: 'No se pudo cambiar la zona horaria. Por favor, inténtalo de nuevo o contacta con soporte.',
            directReimbursementCurrencyTitle: 'Moneda no disponible con el reembolso directo',
            directReimbursementCurrencyPrompt: (currency: string) =>
                `Este espacio de trabajo reembolsa a los miembros directamente a través de Expensify, lo cual no está disponible en ${currency}. Para usar ${currency}, ve a Flujos de trabajo y desactiva y vuelve a activar Realizar o seguir pagos, para que los pagos se hagan fuera de Expensify.`,
            goToWorkflows: 'Ir a flujos de trabajo',
        },
        officeLocations: {
            title: 'Ubicaciones de oficinas',
            subtitle: 'Añade ubicaciones de oficina para asignarlas a miembros para cosas como el seguimiento de distancias.',
            addOfficeLocation: 'Añadir ubicación de la oficina',
            editOfficeLocation: 'Editar ubicación de la oficina',
            locationName: 'Nombre de la ubicación',
            locationNameHint: 'Elige un nombre abreviado para la ubicación si estás añadiendo varias oficinas',
            defaultName: ({officeNumber}: {officeNumber: number}) => `Ubicación de la oficina ${officeNumber}`,
            setAsPrimary: 'Establecer como principal',
            primary: 'Principal',
            deleteOfficeLocation: '¿Eliminar la ubicación de la oficina?',
            deleteOfficeLocationConfirmation: '¿Seguro que quieres eliminar esta ubicación de oficina? Los miembros serán reasignados a la oficina principal.',
            existingOfficeLocationError: 'Ya existe una ubicación de oficina con este nombre',
            setCompanyAddressAsPrimaryConfirmation: '¿Establecer la dirección de la empresa como oficina principal?',
        },
        bankAccount: {
            continueWithSetup: 'Continuar con la configuración',
            youAreAlmostDone: 'Casi has acabado de configurar tu cuenta bancaria, que te permitirá emitir tarjetas corporativas, reembolsar gastos y cobrar pagar facturas.',
            streamlinePayments: 'Optimiza pagos',
            connectBankAccountNote: 'Nota: No se pueden usar cuentas bancarias personales para realizar pagos en los espacios de trabajo.',
            oneMoreThing: '¡Una cosa más!',
            allSet: '¡Todo listo!',
            accountDescriptionWithCards: 'Esta cuenta bancaria se utilizará para emitir tarjetas corporativas, reembolsar gastos y cobrar y pagar facturas.',
            letsFinishInChat: '¡Continuemos en el chat!',
            finishInChat: 'Continuemos en el chat',
            almostDone: '¡Casi listo!',
            disconnectBankAccount: 'Desconectar cuenta bancaria',
            startOver: 'Empezar de nuevo',
            updateDetails: 'Actualizar detalles',
            yesDisconnectMyBankAccount: 'Sí, desconecta mi cuenta bancaria',
            yesStartOver: 'Sí, empezar de nuevo',
            disconnectYourBankAccount: (bankName) => `Desconecta tu cuenta bancaria de <strong>${bankName}</strong>. Los reembolsos pendientes serán completados sin problemas.`,
            clearProgress: 'Empezar de nuevo descartará lo completado hasta ahora.',
            areYouSure: '¿Estás seguro?',
            workspaceCurrency: 'Moneda del espacio de trabajo',
            updateCurrencyPrompt:
                'Parece que tu espacio de trabajo está configurado actualmente en una moneda diferente a USD. Por favor, haz clic en el botón de abajo para actualizar tu moneda a USD ahora.',
            updateToUSD: 'Actualizar a USD',
            updateWorkspaceCurrency: 'Actualizar la moneda del espacio de trabajo',
            workspaceCurrencyNotSupported: 'Moneda del espacio de trabajo no soportada',
            notAllowedToAddBankAccount:
                'Tu espacio de trabajo está configurado en una moneda no compatible. Ponte en contacto con un administrador del espacio de trabajo que tenga permiso para cambiarla.',
            yourWorkspace: `Tu espacio de trabajo está configurado en una moneda no soportada. Consulta la <a href="${CONST.ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL}">lista de monedas soportadas</a>.`,
            chooseAnExisting: 'Elige una cuenta bancaria existente para pagar gastos o añade una nueva.',
            changeBankAccount: 'Cambiar cuenta bancaria',
            updateCurrencyForExpensifyCardTitle: 'Consigue la Tarjeta Expensify',
            euUkUpdateCurrencyForExpensifyCard:
                'La Tarjeta Expensify está disponible para emitirse en USD, GBP y EUR. Actualiza este espacio de trabajo a una moneda compatible o utiliza un espacio de trabajo diferente.',
        },
        changeOwner: {
            changeOwnerPageTitle: 'Transferir la propiedad',
            addPaymentCardTitle: 'Ingrese tu tarjeta de pago para transferir la propiedad',
            addPaymentCardButtonText: 'Aceptar términos y agregar tarjeta de pago',
            addPaymentCardReadAndAcceptText: `<muted-text-micro>Lea y acepte <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">los términos</a> y <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">la política de privacidad</a> para agregar tu tarjeta.</muted-text-micro>`,
            addPaymentCardPciCompliant: 'PCI-DSS obediente',
            addPaymentCardBankLevelEncrypt: 'Cifrado a nivel bancario',
            addPaymentCardRedundant: 'Infraestructura redundante',
            addPaymentCardLearnMore: `<muted-text>Conozca más sobre nuestra <a href="${CONST.PERSONAL_DATA_PROTECTION_INFO_URL}">seguridad</a>.</muted-text>`,
            amountOwedTitle: 'Saldo pendiente',
            amountOwedButtonText: 'OK',
            amountOwedText: 'Esta cuenta tiene un saldo pendiente de un mes anterior.\n\n¿Quiere liquidar el saldo y hacerse cargo de la facturación de este espacio de trabajo?',
            ownerOwesAmountTitle: 'Saldo pendiente',
            ownerOwesAmountButtonText: 'Transferir saldo',
            ownerOwesAmountText: (email, amount) =>
                `La cuenta propietaria de este espacio de trabajo (${email}) tiene un saldo pendiente de un mes anterior.\n\n¿Desea transferir este importe (${amount}) para hacerse cargo de la facturación de este espacio de trabajo? tu tarjeta de pago se cargará inmediatamente.`,
            subscriptionTitle: 'Asumir la suscripción anual',
            subscriptionButtonText: 'Transferir suscripción',
            subscriptionText: (usersCount, finalCount) =>
                `Al hacerse cargo de este espacio de trabajo se fusionará tu suscripción anual asociada con tu suscripción actual. Esto aumentará el tamaño de tu suscripción en ${usersCount} miembros, lo que hará que tu nuevo tamaño de suscripción sea ${finalCount}. ¿Te gustaria continuar?`,
            duplicateSubscriptionTitle: 'Alerta de suscripción duplicada',
            duplicateSubscriptionButtonText: 'Continuar',
            duplicateSubscriptionText: (email, workspaceName) =>
                `Parece que estás intentando hacerte cargo de la facturación de los espacios de trabajo de ${email}, pero para hacerlo, primero debes ser administrador de todos sus espacios de trabajo.\n\nHaz clic en "Continuar" si solo quieres tomar sobrefacturación para el espacio de trabajo ${workspaceName}.\n\nSi desea hacerse cargo de la facturación de toda tu suscripción, pídales que lo agreguen como administrador a todos sus espacios de trabajo antes de hacerse cargo de la facturación.`,
            hasFailedSettlementsTitle: 'No se puede transferir la propiedad',
            hasFailedSettlementsButtonText: 'Entiendo',
            hasFailedSettlementsText: (email) =>
                `No puede hacerse cargo de la facturación porque ${email} tiene una liquidación vencida de la tarjeta Expensify. Avíseles que se comuniquen con concierge@expensify.com para resolver el problema. Luego, podrá hacerse cargo de la facturación de este espacio de trabajo.`,
            failedToClearBalanceTitle: 'Fallo al liquidar el saldo',
            failedToClearBalanceButtonText: 'OK',
            failedToClearBalanceText: 'No hemos podido liquidar el saldo, por favor, inténtalo más tarde.',
            successTitle: '¡Guau! Todo listo.',
            successDescription: 'Ahora eres el propietario de este espacio de trabajo.',
            errorTitle: '¡Ups! No tan rapido...',
            errorDescription: `<muted-text><centered-text>Hubo un problema al transferir la propiedad de este espacio de trabajo. Inténtalo de nuevo, o <concierge-link>contacta con Concierge</concierge-link> por ayuda.</centered-text></muted-text>`,
            takeOverAllWorkspacesTitle: 'Hacerse cargo de espacios de trabajo',
            takeOverAllWorkspacesText: ({ownerName}: {ownerName: string}) => ({
                one: `${ownerName} es propietario de 1 espacio de trabajo en el que eres administrador. ¿Quieres hacerte cargo de él?`,
                other: (count: number) => `${ownerName} es propietario de ${count} espacios de trabajo en los que eres administrador. ¿Quieres hacerte cargo de todos o solo de este?`,
            }),
            takeOverAllWorkspacesButtonText: () => ({
                one: 'Sí, hacerme cargo',
                other: (count: number) => `Sí, los ${count}`,
            }),
            takeOverThisWorkspaceButtonText: 'No, solo este',
            successAllWorkspacesDescription: () => ({
                one: 'Serás el propietario de este espacio de trabajo en unos minutos.',
                other: (count: number) => `Serás el propietario de los ${count} espacios de trabajo en unos minutos.`,
            }),
            takeOverAllWorkspacesSubscriptionText: ({finalCount}: {finalCount: number}) => ({
                one: `Al hacerte cargo de todos, su suscripción anual se fusionará con la tuya. Esto aumentará el tamaño de tu suscripción en 1 miembro, y el nuevo tamaño de tu suscripción será de ${finalCount}.`,
                other: (count: number) =>
                    `Al hacerte cargo de todos, su suscripción anual se fusionará con la tuya. Esto aumentará el tamaño de tu suscripción en ${count} miembros, y el nuevo tamaño de tu suscripción será de ${finalCount}.`,
            }),
        },
        exportAgainModal: {
            title: '¡Cuidado!',
            description: ({
                reportName,
                connectionName,
                connectionNameFriendly,
            }) => `Los siguientes informes ya se han exportado a ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}. ¿Seguro que quieres exportarlos de nuevo?

${reportName}`,
            confirmText: 'Sí, exportar de nuevo',
            cancelText: 'Cancelar',
        },
        exportDifferentCompaniesModal: {
            title: '¡Cuidado!',
            description: (connectionName, connectionNameFriendly) =>
                `Los informes seleccionados están conectados a diferentes empresas ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}, por lo que no se pueden exportar juntos. Selecciona informes conectados a la misma empresa e inténtalo de nuevo.`,
            confirmText: 'Entendido',
        },
        exportPartialModal: {
            title: (exportableCount, selectedCount, integration, connectionNameFriendly) =>
                `¿Exportar ${exportableCount}/${selectedCount} informes a ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]}?`,
            description: (integration, hasReportsOnOtherIntegrations, hasIneligibleReports, connectionNameFriendly) => {
                const reasons: string[] = [];
                if (hasReportsOnOtherIntegrations) {
                    reasons.push(`Solo se exportarán los informes conectados a ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]}.`);
                }
                if (hasIneligibleReports) {
                    reasons.push(`Solo se exportarán los informes que sean aptos para exportarse.`);
                }
                return `${reasons.join('\n\n')}\n\nSe exportarán los siguientes informes:`;
            },
            confirmText: () => ({
                one: `Exportar 1 informe`,
                other: (count: number) => `Exportar ${count} informes`,
            }),
            cancelText: 'Cancelar',
        },
        planTypePage: {
            planTypes: {
                team: {
                    label: 'Recopilar',
                    description: 'Para equipos que buscan automatizar sus procesos.',
                },
                corporate: {
                    label: 'Controlar',
                    description: 'Para organizaciones con requisitos avanzados.',
                },
                submit2026: {
                    label: 'Enviar',
                    description: 'Para empleados que buscan enviar gastos a su empleador.',
                },
            },
            description: 'Elige el plan adecuado para ti.',
            subscriptionLink: 'Más información',
            lockedPlanDescription: ({count, annualSubscriptionEndDate}: {count: number; annualSubscriptionEndDate: string}) => ({
                one: `Tienes un compromiso anual de 1 miembro activo en el plan Controlar hasta el ${annualSubscriptionEndDate}. Puedes cambiar a una suscripción de pago por uso y desmejorar al plan Recopilar a partir del ${annualSubscriptionEndDate} desactivando la renovación automática en`,
                other: `Tienes un compromiso anual de ${count} miembros activos en el plan Controlar hasta el ${annualSubscriptionEndDate}. Puedes cambiar a una suscripción de pago por uso y desmejorar al plan Recopilar a partir del ${annualSubscriptionEndDate} desactivando la renovación automática en`,
            }),
            subscriptions: 'Suscripciones',
        },
        upgrade: {
            reportFields: {
                title: 'Los campos',
                description: `Los campos de informe permiten especificar detalles a nivel de cabecera, distintos de las etiquetas que pertenecen a los gastos en partidas individuales. Estos detalles pueden incluir nombres de proyectos específicos, información sobre viajes de negocios, ubicaciones, etc.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Los campos de informe sólo están disponibles en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            invoiceFields: {
                title: 'Campos de factura',
                description: `Los campos de factura te permiten incluir detalles adicionales a nivel de factura.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Los campos de factura sólo están disponibles en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                title: 'NetSuite',
                description: `Disfruta de la sincronización automática y reduce las entradas manuales con la integración Expensify + NetSuite. Obtén información financiera en profundidad y en tiempo real con la compatibilidad nativa y personalizada con segmentos, incluida la asignación de proyectos y clientes.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nuestra integración NetSuite sólo está disponible en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                title: 'Sage Intacct',
                description: `Disfruta de una sincronización automatizada y reduce las entradas manuales con la integración Expensify + Sage Intacct. Obtén información financiera en profundidad y en tiempo real con dimensiones definidas por el usuario, así como codificación de gastos por departamento, clase, ubicación, cliente y proyecto (trabajo).`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nuestra integración Sage Intacct sólo está disponible en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                title: 'QuickBooks Desktop',
                description: `Disfruta de la sincronización automática y reduce las entradas manuales con la integración de Expensify + QuickBooks Desktop. Obtén la máxima eficiencia con una conexión bidireccional en tiempo real y la codificación de gastos por clase, artículo, cliente y proyecto.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nuestra integración con QuickBooks Desktop solo está disponible en el plan Controlar, que comienza en <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE]: {
                title: 'Intuit Enterprise Suite',
                description: `Conecta Intuit Enterprise Suite con Expensify para sincronizar automáticamente tus datos contables y reducir las entradas manuales.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nuestra integración con Intuit Enterprise Suite solo está disponible en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                title: 'Certinia',
                description: `Disfruta de la sincronización automatizada y reduce las entradas manuales con la integración Expensify + Certinia. Alinea dimensiones de codificación de gastos y la sincronización de impuestos con tu configuración de Certinia para una visibilidad financiera más clara.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nuestra integración con Certinia solo está disponible en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                title: 'Rillet',
                description: `Disfruta de la sincronización automatizada y reduce las entradas manuales con la integración Expensify + Rillet. Alinea dimensiones de codificación de gastos y la sincronización de impuestos con tu configuración de Rillet para una visibilidad financiera más clara.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nuestra integración con Rillet solo está disponible en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                title: 'DualEntry',
                description: `Disfruta de la sincronización automatizada y reduce las entradas manuales con la integración Expensify + DualEntry. Alinea dimensiones de codificación de gastos y la sincronización de impuestos con tu configuración de DualEntry para una visibilidad financiera más clara.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nuestra integración con DualEntry solo está disponible en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                title: 'Campfire',
                description: `Disfruta de la sincronización automatizada y reduce las entradas manuales con la integración Expensify + Campfire. Alinea dimensiones de codificación de gastos y la sincronización de impuestos con tu configuración de Campfire para una visibilidad financiera más clara.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nuestra integración con Campfire solo está disponible en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                title: 'Digits',
                description: `Disfruta de la sincronización automatizada y reduce las entradas manuales con la integración Expensify + Digits. Alinea las dimensiones de codificación de gastos con tu configuración de Digits para una visibilidad financiera más clara.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nuestra integración con Digits solo está disponible en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                title: 'Dynamics 365 Business Central',
                description: `Disfruta de la sincronización automatizada y reduce las entradas manuales con la integración Expensify + Dynamics 365 Business Central. Alinea dimensiones de codificación de gastos y la sincronización de impuestos con tu configuración de Dynamics 365 Business Central para una visibilidad financiera más clara.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nuestra integración con Dynamics 365 Business Central solo está disponible en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id]: {
                title: 'Aprobaciones anticipadas',
                description: `Si quieres añadir más niveles de aprobación, o simplemente asegurarte de que los gastos más importantes reciben otro vistazo, no hay problema. Las aprobaciones avanzadas ayudan a realizar las comprobaciones adecuadas a cada nivel para mantener los gastos de tu equipo bajo control.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Las aprobaciones avanzadas sólo están disponibles en el plan Controlar, con precios desde <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            approvalSubmit: {
                title: 'Aprobaciones',
                description: 'Configura de forma centralizada a quién envían todos los miembros sus gastos al activar las aprobaciones.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Las aprobaciones están disponibles en los planes Recopilar y Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            approvalSubmitReport: {
                title: 'Aprobar informes',
                description:
                    'Revisa, aprueba y mantén los gastos bajo control en un solo lugar. Los flujos de aprobación te ayudan a controlar los costes, hacer cumplir las políticas de la empresa y reembolsar a tus empleados más rápido.',
                onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
                    `<muted-text>Los flujos de aprobación solo están disponibles en el plan Recopilar, desde <strong>${formattedPrice}</strong> por miembro activo al mes.</muted-text>`,
            },
            categories: {
                title: 'Categorías',
                description: 'Las categorías te permiten rastrear y organizar gastos. Usa nuestras categorías predeterminadas o añade las tuyas propias.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Las categorías están disponibles en el plan Recopilar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            glCodes: {
                title: 'Códigos de libro mayor',
                description: `Añada códigos de libro mayor a sus categorías para exportar fácilmente los gastos a sus sistemas de contabilidad y nómina.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Los códigos de libro mayor solo están disponibles en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            glAndPayrollCodes: {
                title: 'Códigos de libro mayor y nómina',
                description: `Añada códigos de libro mayor y nómina a sus categorías para exportar fácilmente los gastos a sus sistemas de contabilidad y nómina.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Los códigos de libro mayor y nómina solo están disponibles en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            taxCodes: {
                title: 'Código de impuesto',
                description: `Añada código de impuesto mayor a sus categorías para exportar fácilmente los gastos a sus sistemas de contabilidad y nómina.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Los código de impuesto mayor solo están disponibles en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            companyCards: {
                title: 'Tarjetas de empresa ilimitadas',
                description: `¿Necesita agregar más canales de tarjetas? Desbloquee tarjetas de empresa ilimitadas para sincronizar transacciones de todos los principales emisores de tarjetas.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Esto solo está disponible en el plan Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            companyCardSubmit: {
                title: 'Tarjetas de empresa',
                description: 'Trae tu propia tarjeta de empresa a Expensify para obtener importación automática, categorización automática, reglas personalizables y conciliación integrada.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>La importación de tarjetas de empresa está disponible en los planes Recopilar y Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            rules: {
                title: 'Reglas',
                description: `Las reglas se ejecutan en segundo plano y mantienen tus gastos bajo control para que no tengas que preocuparte por los detalles pequeños.\n\nExige detalles de los gastos, como recibos y descripciones, establece límites y valores predeterminados, y automatiza las aprobaciones y los pagos, todo en un mismo lugar.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Las reglas están disponibles solo en el plan Controlar, que comienza en <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
                onlyAvailableOnPlanUnlimited: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>El acceso ilimitado a las reglas solo está disponible en el plan Controlar, desde <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            perDiem: {
                title: 'Per diem',
                description:
                    'Las dietas per diem (ej.: $100 por día para comidas) son una excelente forma de mantener los gastos diarios predecibles y ajustados a las políticas de la empresa, especialmente si tus empleados viajan por negocios. Disfruta de funciones como tasas personalizadas, categorías por defecto y detalles más específicos como destinos y subtasas.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Las dietas per diem solo están disponibles en el plan Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            hr: {
                title: 'Integraciones de HR',
                description:
                    'Conecta tu proveedor de HR para sincronizar automáticamente empleados y gestionar los flujos de aprobación. Mantén actualizados el equipo y la estructura de informes sin trabajo manual.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Las integraciones de HR solo están disponibles en el plan Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            travel: {
                title: 'Viajes',
                description:
                    'Expensify Travel es una nueva plataforma corporativa de reserva y gestión de viajes que permite a los miembros reservar alojamientos, vuelos, transporte y mucho más.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Los viajes están disponibles en el plan Recopilar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            travelSubmit: {
                title: 'Expensify Travel',
                description: 'Reserva vuelos, hoteles, coches y trenes con descuento en todo el mundo desde Expensify, con informes de duty of care y gestión de gastos integrada.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Expensify Travel está disponible en los planes Recopilar y Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            reports: {
                title: 'Informes',
                description: 'Los informes te permiten agrupar gastos para un seguimiento y organización más fáciles.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Los informes están disponibles en el plan Recopilar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            multiLevelTags: {
                title: 'Etiquetas multinivel',
                description:
                    'Las etiquetas multinivel te ayudan a llevar un control más preciso de los gastos. Asigna múltiples etiquetas a cada partida, como departamento, cliente o centro de costos, para capturar el contexto completo de cada gasto. Esto permite informes más detallados, flujos de aprobación y exportaciones contables.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Las etiquetas multinivel solo están disponibles en el plan Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            distanceRates: {
                title: 'Tasas de distancia',
                description: 'Crea y gestiona tus propias tasas, realiza el seguimiento en millas o kilómetros y establece categorías predeterminadas para los gastos de distancia.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Las tasas de distancia están disponibles en el plan Recopilar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.id]: {
                title: 'Múltiples niveles de aprobación',
                description:
                    'Los múltiples niveles de aprobación son una herramienta de flujo de trabajo para empresas que requieren que más de una persona apruebe un informe antes de que pueda ser reembolsado.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Los múltiples niveles de aprobación solo están disponibles en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            roles: {
                title: 'Roles',
                description: 'Asigna diferentes roles a diferentes miembros para aumentar o disminuir la visibilidad y el control según corresponda.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Los roles están disponibles en los planes Recopilar y Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            payments: {
                title: 'Pagos',
                description: 'Reembolsa a los empleados directamente desde la cuenta bancaria de tu empresa.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Los pagos están disponibles en los planes Recopilar y Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            accounting: {
                title: 'Contabilidad',
                description:
                    'Sincroniza categorías, etiquetas, tasas de impuestos y más desde tu sistema contable a Expensify, además de exportar informes de gastos y transacciones de tarjetas, ¡sin necesidad de escribir (ni errores tipográficos)!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>La contabilidad está disponible en los planes Recopilar y Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            expensifyCard: {
                title: 'Tarjeta Expensify',
                description:
                    'Emite tarjetas de empresa (incluidas tarjetas virtuales) directamente desde tu propia cuenta bancaria para obtener control de gastos en tiempo real con una conexión irrompible, ¡y hasta un 2% de reembolso!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>La Tarjeta Expensify está disponible en los planes Recopilar y Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
                upgradeButton: 'Actualizar y activar',
            },
            invoicing: {
                title: 'Facturación',
                description: 'Crea, envía y rastrea facturas profesionales, todo dentro de Expensify. Recibe pagos más rápido con pagos integrados y visibilidad en tiempo real.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>La facturación está disponible en los planes Recopilar y Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            note: (subscriptionLink: string) => `<muted-text><a href="${subscriptionLink}">Obtén más información</a> sobre nuestros planes y precios.</muted-text>`,
            pricing: {
                perActiveMember: 'por miembro activo al mes.',
                perMember: 'por miembro al mes.',
            },
            upgradeToUnlock: 'Desbloquear esta función',
            completed: {
                headline: 'Has mejorado tu espacio de trabajo.',
                categorizeMessage: `Has actualizado con éxito al plan Recopilar. ¡Ahora puedes categorizar tus gastos!`,
                travelMessage: 'Has actualizado con éxito al plan Recopilar. ¡Ahora puedes comenzar a reservar y gestionar viajes!',
                successMessage: (policyName, planName, subscriptionLink) =>
                    `<centered-text>Has actualizado con éxito ${policyName} al plan ${planName}. <a href="${subscriptionLink}">Ver su suscripción</a> para obtener más información.</centered-text>`,
                distanceRateMessage: 'Has actualizado correctamente al plan Recopilar. ¡Ahora puedes cambiar la tasa de distancia!',
                gotIt: 'Entendido, gracias.',
                createdWorkspace: '¡Has creado un espacio de trabajo!',
            },
            commonFeatures: {
                title: 'Mejorar al plan Controlar',
                collect: {
                    title: 'Mejorar al plan Recopilar',
                    startsAtFull: (learnMoreMethodsRoute, formattedPrice, hasTeam2025Pricing) =>
                        `<muted-text>El plan Recopilar comienza desde <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`} <a href="${learnMoreMethodsRoute}">Más información</a> sobre nuestros planes y precios.</muted-text>`,
                    note: 'Desbloquea las funciones esenciales para tu negocio, incluyendo:',
                },
                note: 'Desbloquea nuestras funciones más potentes, incluyendo:',
                benefits: {
                    startsAtFull: (learnMoreMethodsRoute, formattedPrice, hasTeam2025Pricing) =>
                        `<muted-text>El plan Controlar comienza desde <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`} <a href="${learnMoreMethodsRoute}">Más información</a> sobre nuestros planes y precios.</muted-text>`,
                    benefit1: 'Conexiones avanzadas de contabilidad (NetSuite, Sage Intacct y más)',
                    benefit2: 'Reglas inteligentes de gastos',
                    benefit3: 'Flujos de aprobación de varios niveles',
                    benefit4: 'Controles de seguridad mejorados',
                    toUpgrade: 'Para mejorar, haz clic en',
                    selectWorkspace: 'selecciona un espacio de trabajo y cambia el tipo de plan a',
                },
                upgradeWorkspaceWarning: 'No se puede actualizar el espacio de trabajo',
                createWorkspaceWarning: `No se puede crear el espacio de trabajo`,
                upgradeWorkspaceWarningForRestrictedPolicyCreationPrompt:
                    'Su empresa ha restringido la creación de espacios de trabajo. Por favor, contacte a un administrador para obtener ayuda.',
            },
            controlPolicyRoles: {
                title: 'Controlar roles de la política',
                description: 'Concede acceso específico a los miembros asignando roles como Auditor o Administrador de tarjetas.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Los roles especializados del espacio de trabajo solo están disponibles en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            unlockFeatures: '¡Desbloquea estas funciones!',
            publicReceiptVisibility: {
                title: 'Visibilidad pública del recibo',
                description: 'Si quieres que los enlaces de tus recibos sean accesibles para cualquiera, como un cliente o un contable externo, esta función es para ti.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La visibilidad pública de recibos solo está disponible en el plan Controlar, desde <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            governmentDistanceRates: {
                title: 'Actualizar automáticamente las tasas gubernamentales',
                description: 'Si quieres que Expensify mantenga tus tasas de kilometraje actualizadas cada vez que tu gobierno publique nuevas directrices, esta función es para ti.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>La actualización automática de tasas gubernamentales solo está disponible en el plan Controlar, desde <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.recruiting.id]: {
                title: 'Varios niveles de aprobación',
                description:
                    'Los múltiples niveles de aprobación son una herramienta de flujo de trabajo para empresas que requieren que más de una persona apruebe un informe antes de poder reembolsarlo.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Los múltiples niveles de aprobación solo están disponibles en el plan Controlar, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por miembro al mes.` : `por miembro activo al mes.`}</muted-text>`,
            },
        },
        downgrade: {
            commonFeatures: {
                title: 'Reducir a Controlar',
                note: 'Perderás acceso a las siguientes funciones ',
                noteAndMore: 'y más:',
                benefits: {
                    important: '¡IMPORTANTE!',
                    confirm: 'Necesitarás cambiar el "Tipo de plan" de cada espacio de trabajo a "Controlar" para asegurar la tarifa Controlar.',
                    benefit1Label: 'Integraciones con ERP',
                    benefit1: 'NetSuite, Sage Intacct, QuickBooks Desktop, Oracle, Microsoft Dynamics, Certinia',
                    benefit2Label: 'Integraciones con RR. HH.',
                    benefit2: 'Gusto, TriNet, Workday',
                    benefit3Label: 'Seguridad',
                    benefit3: 'SSO/SAML',
                    benefit4Label: 'Avanzado',
                    benefit4: 'Reglas inteligentes de gastos, dietas, aprobaciones multinivel, informes personalizados y presupuestos',
                    headsUp: '¡Atención!',
                    multiWorkspaceNote:
                        'Tendrás que bajar de categoría todos tus espacios de trabajo antes de tu primer pago mensual para comenzar una suscripción con la tasa del plan Recopilar. Haz clic en',
                    selectStep: '> selecciona cada espacio de trabajo > cambia el tipo de plan a',
                },
            },
            completed: {
                headline: 'Tu espacio de trabajo ha sido bajado de categoría',
                description: 'Tienes otros espacios de trabajo en el plan Controlar. Para facturarte con la tasa del plan Recopilar, debes bajar de categoría todos los espacios de trabajo.',
                gotIt: 'Entendido, gracias.',
            },
        },
        payAndDowngrade: {
            title: 'Pagar y bajar de categoría',
            payAndCloseAccount: 'Pagar y cerrar cuenta',
            headline: 'Tu pago final',
            description1: (formattedAmount) => `Tu factura final por esta suscripción será <strong>${formattedAmount}</strong>`,
            description2: (date) => `Consulta el desglose a continuación para ${date}:`,
            subscription:
                '¡Atención! Esta acción finalizará tu suscripción a Expensify, eliminará este espacio de trabajo y eliminará a todos los miembros del espacio de trabajo. Si deseas conservar este espacio de trabajo y solo eliminarte a ti mismo, haz que otro administrador tome el control de la facturación primero.',
            genericFailureMessage: 'Ocurrió un error al pagar tu factura. Por favor, inténtalo de nuevo.',
        },
        restrictedAction: {
            restricted: 'Restringido',
            actionsAreCurrentlyRestricted: (workspaceName) => `Las acciones en el espacio de trabajo ${workspaceName} están actualmente restringidas`,
            workspaceOwnerWillNeedToAddOrUpdatePaymentCard: (workspaceOwnerName) =>
                `El propietario del espacio de trabajo, ${workspaceOwnerName} tendrá que añadir o actualizar la tarjeta de pago registrada para desbloquear nueva actividad en el espacio de trabajo.`,
            youWillNeedToAddOrUpdatePaymentCard: 'Debes añadir o actualizar la tarjeta de pago registrada para desbloquear nueva actividad en el espacio de trabajo.',
            addPaymentCardToUnlock: 'Añade una tarjeta para desbloquearlo!',
            addPaymentCardToContinueUsingWorkspace: 'Añade una tarjeta de pago para seguir utilizando este espacio de trabajo',
            pleaseReachOutToYourWorkspaceAdmin: 'Si tienes alguna pregunta, ponte en contacto con el administrador de su espacio de trabajo.',
            chatWithYourAdmin: 'Chatea con tu administrador',
            chatInAdmins: 'Chatea en #admins',
            addPaymentCard: 'Agregar tarjeta de pago',
            goToSubscription: 'Ir a Suscripción',
        },
        rules: {
            individualExpenseRules: {
                title: 'Gastos',
                subtitle: (categoriesPageLink, tagsPageLink) =>
                    `<muted-text>Establece controles y valores predeterminados para gastos individuales. También puedes crear reglas para <a href="${categoriesPageLink}">categorías</a> y <a href="${tagsPageLink}">etiquetas</a>.</muted-text>`,
                receiptRequiredAmount: 'Importe requerido para los recibos',
                receiptRequiredAmountDescription: 'Exige recibos cuando los gastos superen este importe, a menos que lo anule una regla de categoría.',
                receiptRequiredAmountError: ({amount}: {amount: string}) => `El importe no puede ser mayor que el importe requerido para recibos detallados (${amount})`,
                itemizedReceiptRequiredAmount: 'Importe requerido para recibos detallados',
                itemizedReceiptRequiredAmountDescription: 'Exige recibos detallados cuando los gastos superen este importe, a menos que lo anule una regla de categoría.',
                itemizedReceiptRequiredAmountError: ({amount}: {amount: string}) => `El importe no puede ser menor que el importe requerido para recibos normales (${amount})`,
                maxExpenseAmount: 'Importe máximo del gasto',
                maxExpenseAmountDescription: 'Marca los gastos que superen este importe, a menos que una regla de categoría lo anule.',
                maxAge: 'Antigüedad máxima',
                maxExpenseAge: 'Antigüedad máxima de los gastos',
                maxExpenseAgeDescription: 'Marca los gastos de más de un número determinado de días.',
                maxExpenseAgeDays: () => ({
                    one: '1 día',
                    other: (count: number) => `${count} días`,
                }),
                cashExpenseDefault: 'Valor predeterminado para gastos en efectivo',
                cashExpenseDefaultDescription:
                    'Elige cómo deben crearse los gastos en efectivo. Un gasto se considera en efectivo si no es una transacción importada desde una tarjeta de empresa. Esto incluye gastos creados manualmente, recibos, viáticos y gastos de distancia y tiempo.',
                reimbursableDefault: 'Reembolsable',
                reimbursableDefaultDescription: 'Los gastos suelen ser reembolsados a los empleados',
                nonReimbursableDefault: 'No reembolsable',
                nonReimbursableDefaultDescription: 'Los gastos ocasionalmente son reembolsados a los empleados',
                alwaysReimbursable: 'Siempre reembolsable',
                alwaysReimbursableDescription: 'Los gastos siempre se reembolsados a los empleados',
                alwaysNonReimbursable: 'Siempre no reembolsable',
                alwaysNonReimbursableDescription: 'Los gastos nunca son reembolsados a los empleados',
                billableDefaultDescription: 'Elige si los gastos en efectivo y con tarjeta de crédito deben ser facturables por defecto.',
                billable: 'Facturable',
                billableDescription: 'Los gastos se vuelven a facturar a los clientes en la mayoría de los casos',
                nonBillable: 'No facturable',
                nonBillableDescription: 'Los gastos se vuelven a facturar a los clientes en ocasiones',
                eReceipts: 'Recibos electrónicos',
                eReceiptsHint: `Los recibos electrónicos se crean automáticamente [para la mayoría de las transacciones en USD](${CONST.DEEP_DIVE_ERECEIPTS}).`,
                attendeeTracking: 'Seguimiento de asistentes',
                attendeeTrackingHint: 'Haz un seguimiento del coste por persona para cada gasto.',
                prohibitedDefaultDescription: 'Marque los recibos con estos conceptos para revisión manual',
                prohibitedExpenses: 'Gastos prohibidos',
                alcohol: 'Alcohol',
                hotelIncidentals: 'Gastos adicionales de hotel',
                gambling: 'Juegos de apuestas',
                tobacco: 'Tabaco',
                adultEntertainment: 'Entretenimiento para adultos',
                giftCard: 'Compras de tarjetas regalo',
                handwrittenReceipt: 'Recibos escritos a mano',
                requireCompanyCard: 'Requerir que todas las compras se hagan con la tarjeta de empresa',
                requireCompanyCardDescription: 'Marca todo gasto en efectivo, incluyendo kilometraje y gastos per diem.',
                requireCompanyCardDisabledTooltip: 'Habilita las tarjetas de empresa (bajo Más características) para desbloquearlo.',
                publicReceiptVisibility: 'Visibilidad pública del recibo',
                publicReceiptVisibilityHintEnabled: 'Cualquier persona con la URL puede ver los recibos. No es necesario tener acceso al informe con el recibo.',
                publicReceiptVisibilityHintDisabled: 'Solo los miembros de Expensify con acceso al informe que contiene el recibo pueden ver los recibos.',
                enableTagsToUnlockTitle: '¿Habilitar etiquetas?',
                enableTagsToUnlockPrompt: 'Habilita las etiquetas (en Más funciones) para desbloquear.',
                enableCategoriesToUnlockTitle: '¿Habilitar categorías?',
                enableCategoriesToUnlockPrompt: 'Activa Categorías (en Más funciones) para desbloquear.',
                enableCategoriesAndRequirePrompt: '¿Seguro que quieres habilitar las categorías y hacerlas obligatorias para todos los gastos?',
                enableTagsPrompt: '¿Seguro que quieres habilitar las etiquetas? Podrás exigirlas para todos los gastos cuando tengas al menos una etiqueta.',
                noTagsToRequirePrompt: 'No tienes ninguna etiqueta. Por favor, crea una etiqueta.',
                noCategoriesToRequirePrompt: 'No tienes ninguna categoría. Por favor, crea una categoría.',
            },
            expenseReportRules: {
                title: 'Avanzado',
                subtitle: 'Automatiza el cumplimiento, la aprobación y el pago de los informes de gastos.',
                preventSelfApprovalsTitle: 'Evitar autoaprobaciones',
                preventSelfApprovalsSubtitle: 'Evita que los miembros del espacio de trabajo aprueben sus propios informes de gastos.',
                autoApproveCompliantReportsTitle: 'Aprobación automática de informes conformes',
                autoApproveCompliantReportsSubtitle: 'Configura qué informes de gastos pueden aprobarse de forma automática.',
                autoApproveReportsUnderTitle: 'Aprobar automáticamente informes con todos los gastos por debajo de',
                autoApproveReportsUnderDescription: 'Los informes de gastos totalmente conformes en los que todos los gastos estén por debajo de este importe se aprobarán automáticamente.',
                randomReportAuditTitle: 'Auditoría aleatoria de informes',
                randomReportAuditDescription: 'Requiere que algunos informes sean aprobados manualmente, incluso si son elegibles para la aprobación automática.',
                autoPayApprovedReportsTitle: 'Pago automático de informes aprobados',
                autoPayApprovedReportsSubtitle: 'Configura qué informes de gastos pueden pagarse de forma automática.',
                autoPayApprovedReportsLockedSubtitle: 'Ve a más funciones y habilita flujos de trabajo, luego agrega pagos para desbloquear esta función.',
                autoPayApprovedReportsControlPlanSubtitle: (upgradeLink) =>
                    `El pago automático solo está disponible en el plan Controlar. [Mejora el plan](${upgradeLink}) para desbloquear esta función.`,
                autoPayReportsUnderTitle: 'Pagar automáticamente informes por debajo de',
                autoPayReportsUnderDescription: 'Los informes de gastos totalmente conformes por debajo de este importe se pagarán automáticamente.',
                autoPayCrossBorderFeesDisclosure:
                    'Los pagos internacionales usan el tipo de cambio medio del mercado en el momento del pago. Se aplica una comisión variable del 1% a todos los pagos internacionales, excepto en las siguientes monedas: CRC (1,32%), KES (1,01%), MAD (1,60%), NPR (1,05%), UGX (1,47%), UYU (1,12%).\n\nLos tipos de cambio y las comisiones exactos no se pueden consultar antes del pago cuando un informe se paga automáticamente. Un desglose detallado completo (incluidos el tipo de cambio exacto, las comisiones y el importe final) está disponible en el informe inmediatamente después del pago.',
                unlockFeatureEnableWorkflowsSubtitle: (featureName) => `Añade ${featureName} para desbloquear esta función.`,
                enableFeatureSubtitle: (featureName, moreFeaturesLink) => `Ir a [más características](${moreFeaturesLink}) y habilita ${featureName} para desbloquear esta función.`,
                preventPayoutNonReimbursableReportsTitle: 'Evitar marcar como pagados los informes no reembolsables',
                preventPayoutNonReimbursableReportsSubtitle: 'No permitir que los administradores marquen los informes no reembolsables como pagados.',
                preventPayoutNonReimbursableReportsPaymentsDisabledSubtitle: (paymentsLink) =>
                    `Para usar esta función, activa los [pagos](${paymentsLink}). Mientras los pagos estén desactivados, no podrás marcar informes como pagados.`,
            },
            agentsPromoBanner: {
                title: '¿No ves la regla que necesitas? Añade un agente',
                subtitle: 'Añade reglas complejas y reduce las aprobaciones manuales con agentes personalizados.',
                cta: 'Pruébalo',
            },
            quickbooksOnlineRulesImport: {
                title: 'Importar reglas de QuickBooks Online',
                instructionsTitle: 'Exporta tus reglas desde QuickBooks Online',
                instructionsSteps:
                    '<ol><li>En QuickBooks Online, ve a Contabilidad &gt; Reglas.</li><li>Selecciona la flecha junto a Nueva regla y luego selecciona Exportar reglas.</li><li>Guarda el archivo y súbelo aquí.</li></ol>',
                bankAccountNote: 'Una regla de QuickBooks Online para una cuenta bancaria se aplica a todos los gastos de este espacio de trabajo.',
                invalidFile: 'Este archivo no es una exportación de reglas de QuickBooks Online. Exporta tus reglas desde QuickBooks Online y luego sube ese archivo.',
                rulesFound: ({count}: {count: number}) => ({
                    one: 'Encontramos 1 regla en tu archivo.',
                    other: `Encontramos ${count} reglas en tu archivo.`,
                }),
                rulesToImport: ({count}: {count: number}) => ({
                    one: 'Se importará 1 regla',
                    other: `Se importarán ${count} reglas`,
                }),
                rulesWillOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 regla anulará una regla existente que está por encima',
                    other: `${count} reglas anularán reglas existentes que están por encima`,
                }),
                rulesNotImportable: ({count}: {count: number}) => ({
                    one: 'No se puede importar 1 regla',
                    other: `No se pueden importar ${count} reglas`,
                }),
                rulesAlreadyInWorkspace: ({count}: {count: number}) => ({
                    one: 'Ya existe 1 regla',
                    other: `Ya existen ${count} reglas`,
                }),
                fieldMappingTitle: 'Cómo se asignan los campos',
                payee: 'Beneficiario',
                memo: 'Memorando',
                class: 'Clase',
                customer: 'Cliente',
                location: 'Ubicación',
                tagListTag: ({tagListName}: {tagListName: string}) => `Etiqueta ${tagListName}`,
                rulesImported: ({count}: {count: number}) => ({
                    one: '1 regla importada.',
                    other: `${count} reglas importadas.`,
                }),
                rulesSkipped: ({count}: {count: number}) => ({
                    one: '1 regla omitida. Las reglas de Expensify no admiten sus condiciones o acciones.',
                    other: `${count} reglas omitidas. Las reglas de Expensify no admiten sus condiciones o acciones.`,
                }),
                rulesSkippedForReportFields: ({count}: {count: number}) => ({
                    one: 'Se ha omitido 1 regla. Solo establece valores que son campos de informe en este espacio de trabajo.',
                    other: `Se han omitido ${count} reglas. Solo establecen valores que son campos de informe en este espacio de trabajo.`,
                }),
                rulesImportedWithoutSomeSettings: ({count}: {count: number}) => ({
                    one: '1 regla importada sin algunos ajustes.',
                    other: `${count} reglas importadas sin algunos ajustes.`,
                }),
                rulesOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 regla anula una regla existente que está por encima en QuickBooks Online. Para mantener su orden, elimina las reglas importadas y vuelve a importar.',
                    other: `${count} reglas anulan reglas existentes que están por encima en QuickBooks Online. Para mantener su orden, elimina las reglas importadas y vuelve a importar.`,
                }),
                rulesAlreadyExist: ({count}: {count: number}) => ({
                    one: 'Ya existe 1 regla.',
                    other: `Ya existen ${count} reglas.`,
                }),
                classNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Clase no establecida en 1 regla. Las clases son campos de informe en este espacio de trabajo.',
                    other: `Clase no establecida en ${count} reglas. Las clases son campos de informe en este espacio de trabajo.`,
                }),
                customerNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Cliente no configurado en 1 regla. Los clientes son campos de informe en este espacio de trabajo.',
                    other: `Cliente no establecido en ${count} reglas. Los clientes son campos de informe en este espacio de trabajo.`,
                }),
                locationNotSetOnRules: ({count}: {count: number}) => ({
                    one: 'Ubicación no configurada en 1 regla. Las ubicaciones son campos de informe en este espacio de trabajo.',
                    other: `Ubicación no establecida en ${count} reglas. Las ubicaciones son campos de informe en este espacio de trabajo.`,
                }),
            },
            merchantRules: {
                title: 'Comerciante',
                subtitle: 'Configura las reglas de comerciante para que los gastos lleguen correctamente codificados y requieran menos limpieza.',
                addRule: 'Añadir regla de comerciante',
                findRule: 'Buscar regla de comerciante',
                addRuleTitle: 'Añadir regla',
                editRuleTitle: 'Editar regla',
                importRulesTitle: 'Importar reglas de comerciante',
                importRulesSupportingText:
                    'Asigna cada columna de tu hoja de cálculo a un campo de la regla de comerciante. Cuando todo esté correcto, haz clic abajo para importar tus reglas.',
                importColumnMerchantIs: 'El comerciante es',
                importColumnMerchantContains: 'El comerciante contiene',
                importColumnUpdatedMerchant: 'Comerciante actualizado',
                importColumnUpdatedCategory: 'Categoría actualizada',
                importColumnUpdatedTag: 'Etiqueta actualizada',
                importColumnUpdatedDescription: 'Descripción actualizada',
                importColumnUpdatedVendor: 'Proveedor actualizado',
                expensesWith: 'Para gastos con:',
                expensesExactlyMatching: 'Para gastos que coincidan exactamente con:',
                applyUpdates: 'Aplicar estas actualizaciones:',
                saveRule: 'Guardar regla',
                previewMatches: 'Vista previa de coincidencias',
                previewMatchesDescription: 'Mira cómo se aplica esta regla a tus gastos',
                preview: 'Vista previa',
                confirmError: 'Ingresa comerciante y aplica al menos una actualización',
                confirmErrorMerchant: 'Por favor ingresa comerciante',
                confirmErrorUpdate: 'Por favor aplica al menos una actualización',
                previewMatchesEmptyStateTitle: 'Nada que mostrar',
                previewMatchesEmptyStateSubtitle: 'No hay gastos no enviados que coincidan con esta regla.',
                deleteRule: 'Eliminar regla',
                deleteRuleConfirmation: '¿Estás seguro de que quieres eliminar esta regla?',
                ruleSummaryTitle: (merchantName: string, isExactMatch: boolean) => `Si el comerciante ${isExactMatch ? 'coincide exactamente con' : 'contiene'} "${merchantName}"`,
                ruleSummarySubtitleMerchant: (merchantName: string) => `Renombrar comerciante a "${merchantName}"`,
                ruleSummarySubtitleUpdateField: (fieldName: string, fieldValue: string) => `Actualizar ${fieldName} a "${fieldValue}"`,
                ruleSummarySubtitleReimbursable: (reimbursable: boolean) => `Marcar como "${reimbursable ? 'reembolsable' : 'no reembolsable'}"`,
                ruleSummarySubtitleBillable: (billable: boolean) => `Marcar como "${billable ? 'facturable' : 'no facturable'}"`,
                vendorUnavailable: 'Proveedor no disponible',
                matchType: 'Tipo de coincidencia',
                matchTypeContains: 'Contiene',
                matchTypeExact: 'Coincide exactamente',
                duplicateRuleTitle: 'Ya existe una regla similar',
                duplicateRulePrompt: (conditionName: string) => `Tu regla existente para «${conditionName}» tendrá prioridad sobre esta. ¿Quieres guardar igualmente?`,
                saveAnyway: 'Guardar de todos modos',
                applyToExistingUnsubmittedExpenses: 'Aplicar a gastos existentes no enviados',
                expenseDefaultsTitle: 'Valores predeterminados de gastos',
                expenseDefaultsSubtitle: 'Actualizar campos sin que quien los envía haga nada',
                ifAnyExpenseMatches: 'Si algún gasto coincide con:',
                thenApplyFollowingDefaults: 'Luego aplica las siguientes opciones predeterminadas:',
                confirmErrorCategory: 'Selecciona una categoría',
                confirmErrorCondition: 'Por favor, añade al menos una condición',
                confirmErrorConditionAndDefault: 'Añade al menos una condición y aplica al menos un valor predeterminado',
                createRuleFromExpenseAction: 'Crear una norma',
                createRuleFromExpensePrompt: 'para aplicar tus cambios a todos los gastos que coincidan con tus criterios.',
                merchantTypes: {
                    [CONST.RULES.MERCHANT_TYPE.AIRLINES]: 'Aerolíneas',
                    [CONST.RULES.MERCHANT_TYPE.ALCOHOL_AND_BARS]: 'Alcohol y bares',
                    [CONST.RULES.MERCHANT_TYPE.AMAZON_AND_BOOKSTORES]: 'Amazon y librerías',
                    [CONST.RULES.MERCHANT_TYPE.AUTOMOTIVE]: 'Automoción',
                    [CONST.RULES.MERCHANT_TYPE.CAR_RENTALS]: 'Alquiler de coches',
                    [CONST.RULES.MERCHANT_TYPE.DINING]: 'Restaurantes',
                    [CONST.RULES.MERCHANT_TYPE.FUEL_AND_GAS]: 'Combustible y gasolina',
                    [CONST.RULES.MERCHANT_TYPE.GOVERNMENT_AND_NON_PROFITS]: 'Gobierno y organizaciones sin ánimo de lucro',
                    [CONST.RULES.MERCHANT_TYPE.GROCERIES]: 'Comestibles',
                    [CONST.RULES.MERCHANT_TYPE.GYMS_AND_FITNESS]: 'Gimnasios y fitness',
                    [CONST.RULES.MERCHANT_TYPE.HEALTHCARE]: 'Sanidad',
                    [CONST.RULES.MERCHANT_TYPE.HOTELS]: 'Hoteles',
                    [CONST.RULES.MERCHANT_TYPE.INTERNET_AND_PHONE]: 'Internet y teléfono',
                    [CONST.RULES.MERCHANT_TYPE.OFFICE_SUPPLIES]: 'Suministros de oficina',
                    [CONST.RULES.MERCHANT_TYPE.PARKING_AND_TOLLS]: 'Aparcamiento y peajes',
                    [CONST.RULES.MERCHANT_TYPE.PROFESSIONAL_SERVICES]: 'Servicios profesionales',
                    [CONST.RULES.MERCHANT_TYPE.RETAIL]: 'Comercio minorista',
                    [CONST.RULES.MERCHANT_TYPE.SHIPPING_AND_DELIVERY]: 'Envío y entrega',
                    [CONST.RULES.MERCHANT_TYPE.SOFTWARE]: 'Software',
                    [CONST.RULES.MERCHANT_TYPE.TRANSIT_AND_RIDESHARE]: 'Transporte público y viajes compartidos',
                    [CONST.RULES.MERCHANT_TYPE.TRAVEL_AGENCIES]: 'Agencias de viajes',
                },
                dateMatchTypeOn: 'Activado',
                dateMatchTypeBefore: 'Antes',
                dateMatchTypeAfter: 'Después',
                hasOrDoesNotHave: 'Tiene/No tiene',
                amountMatchTypeEqualTo: 'Igual a',
                amountMatchTypeGreaterThan: 'Mayor que',
                amountMatchTypeLessThan: 'Menos que',
                cardClearsAmountTitle: '¿Quitar importe predeterminado?',
                cardClearsAmountPrompt: 'Los gastos de tarjeta ya tienen un importe. Si eliges una tarjeta, se eliminará el importe predeterminado de esta regla.',
                removeAmount: 'Eliminar importe',
                amountClearsCardTitle: '¿Eliminar condición de tarjeta?',
                amountClearsCardPrompt: 'Los gastos de tarjeta ya tienen un importe. Establecer un importe eliminará la condición de tarjeta de esta regla.',
                removeCard: 'Eliminar tarjeta',
                savingClearsAmountPrompt: 'Los gastos de tarjeta ya tienen un importe. Si guardas esta regla, se eliminará el importe predeterminado de ellos.',
            },
            categoryRules: {
                title: 'Reglas de categoría',
                approver: 'Aprobador',
                requireDescription: 'Requerir descripción',
                requireFields: 'Requerir campos',
                requiredFieldsTitle: 'Campos obligatorios',
                requiredFieldsDescription: (categoryName) => `Esto se aplicará a todos los gastos categorizados como <strong>${categoryName}</strong>.`,
                requireAttendees: 'Requerir asistentes',
                descriptionHint: 'Sugerencia de descripción',
                descriptionHintDescription: (categoryName) =>
                    `Recuerda a los empleados que deben proporcionar información adicional para los gastos de “${categoryName}”. Esta sugerencia aparece en el campo de descripción en los gastos.`,
                descriptionHintLabel: 'Sugerencia',
                descriptionHintSubtitle: 'Consejo: ¡Cuanto más corta, mejor!',
                maxAmount: 'Importe máximo',
                flagAmountsOver: 'Señala importes superiores a',
                flagAmountsOverDescription: (categoryName) => `Aplica a la categoría “${categoryName}”.`,
                flagAmountsOverSubtitle: 'Esto anula el importe máximo para todos los gastos.',
                expenseLimitType: 'Tipo de límite de gasto',
                expenseLimitTypes: {
                    expense: 'Gasto individual',
                    expenseSubtitle:
                        'Marca importes de gastos por categoría. Esta regla sustituye la regla general del espacio de trabajo para el importe máximo de gasto. Las reservas de varios días se evalúan usando la media por noche.',
                    daily: 'Total por categoría',
                    dailySubtitle: 'Marcar el gasto total por día por categoría en cada informe de gastos.',
                },
                requireReceiptsOver: 'Requerir recibos para importes superiores a',
                requireReceiptsOverList: {
                    default: (defaultAmount) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Predeterminado`,
                    never: 'Nunca requerir recibos',
                    always: 'Requerir recibos siempre',
                },
                requireItemizedReceiptsOver: 'Requerir recibos detallados para importes superiores a',
                requireItemizedReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Predeterminado`,
                    never: 'Nunca requerir recibos detallados',
                    always: 'Requerir recibos detallados siempre',
                },
                defaultTaxRate: 'Tasa de impuesto predeterminada',
                enableWorkflows: (moreFeaturesLink) =>
                    `Ve a [Más características](${moreFeaturesLink}) y habilita los flujos de trabajo, luego añade aprobaciones para desbloquear esta función.`,
                createNewRule: 'Crear nueva regla',
                contextualFlagForReview: (amount: string) => `Si el importe es superior a ${amount}, márcalo para revisión`,
                contextualFlagForReviewDaily: (amount: string) => `Si el total diario de la categoría supera ${amount}, márcalo para revisión`,
            },
            customRules: {
                title: 'Reglas personalizadas',
                cardSubtitle: 'Sube tu política de gastos para asegurarte de que todo el mundo sepa qué puede y qué no puede cargar como gasto.',
                policyDocument: 'Documento de política',
                policyText: 'Texto de política',
            },
            spendRules: {
                title: 'Gastos',
                subtitle: 'Aprueba o rechaza transacciones de la tarjeta Expensify en tiempo real.',
                defaultRuleDescription: 'Todas las tarjetas',
                block: 'Bloquear',
                defaultRuleTitle: 'Categorías: Servicios para adultos, cajeros automáticos, juegos de azar, transferencias de dinero',
                builtInProtectionModal: {
                    title: 'Las tarjetas Expensify ofrecen protección integrada, siempre',
                    description: `Expensify siempre rechaza estos cargos:\n\n  • Servicios para adultos\n  • Cajeros automáticos\n  • Juegos de azar\n  • Transferencias de dinero\n\nAgregue más reglas de gasto para proteger el flujo de caja de la empresa.`,
                },
                addSpendRule: 'Añadir regla de gastos',
                editRuleTitle: 'Editar regla',
                cardPageTitle: 'Tarjeta',
                cardsSectionTitle: 'Tarjetas',
                chooseCards: 'Elegir tarjetas',
                saveRule: 'Guardar regla',
                deleteRule: 'Eliminar regla',
                deleteRuleConfirmation: '¿Estás seguro de que quieres eliminar esta regla?',
                allow: 'Permitir',
                spendRuleSectionTitle: 'Reglas de gasto',
                addMerchant: 'Añadir comerciante',
                merchantContains: 'El comerciante contiene',
                merchantExactlyMatches: 'El comerciante coincide exactamente',
                noBlockedMerchants: 'No hay comerciantes bloqueados',
                addMerchantToBlockSpend: 'Añade un comerciante para bloquear gastos',
                noAllowedMerchants: 'No hay comerciantes permitidos',
                addMerchantToAllowSpend: 'Añade un comerciante para permitir gastos',
                matchType: 'Tipo de coincidencia',
                matchTypeContains: 'Contiene',
                matchTypeExact: 'Coincide exactamente',
                maxAmount: 'Importe máximo',
                maxAmountCurrencyMismatchTitle: 'Monedas no coinciden',
                maxAmountCurrencyMismatchPrompt: 'Para establecer un importe máximo, selecciona tarjetas que se liquiden en la misma moneda.',
                reviewSelectedCards: 'Revisar tarjetas seleccionadas',
                summaryMoreCount: ({summary, count}) => (count > 0 ? `${summary}, +${count} más` : summary),
                summaryMerchants: ({merchants, hiddenCount, shownCount, action}) =>
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Bloqueados' : 'Permitidos'} ${shownCount > 1 ? 'comerciantes' : 'comerciante'}: ${merchants}${hiddenCount > 0 ? `, +${hiddenCount} más` : ''}`,
                summaryCategories: ({categories, hiddenCount, shownCount, action}) =>
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Bloqueados' : 'Permitidos'} ${shownCount > 1 ? 'categorías' : 'categoría'}: ${categories}${hiddenCount > 0 ? `, +${hiddenCount} más` : ''}`,
                confirmErrorApplyAtLeastOneSpendRuleToOneCard: 'Aplica al menos una regla de gasto a una tarjeta',
                confirmErrorCardRequired: 'La tarjeta es un campo obligatorio',
                confirmErrorApplyAtLeastOneSpendRule: 'Aplica al menos una regla de gasto',
                categories: 'Categorías',
                merchants: 'Comerciantes',
                noAvailableCards: 'No hay tarjetas activas en este feed',
                noAvailableCardsSubtitle: 'Edita una regla de tarjeta existente para hacer cambios',
                noCardsIssuedTitle: 'No se han emitido Tarjetas Expensify',
                noCardsIssuedSubtitle: 'Emite Tarjetas Expensify para crear reglas de gasto',
                max: 'Máx.',
                categoryOptions: {
                    [CONST.SPEND_RULES.CATEGORIES.AIRLINES]: 'Aerolíneas',
                    [CONST.SPEND_RULES.CATEGORIES.ALCOHOL_AND_BARS]: 'Bares y restaurantes',
                    [CONST.SPEND_RULES.CATEGORIES.AMAZON_AND_BOOKSTORES]: 'Amazon y librerías',
                    [CONST.SPEND_RULES.CATEGORIES.AUTOMOTIVE]: 'Automotriz',
                    [CONST.SPEND_RULES.CATEGORIES.CAR_RENTALS]: 'Alquiler de coches',
                    [CONST.SPEND_RULES.CATEGORIES.DINING]: 'Comida y bebida',
                    [CONST.SPEND_RULES.CATEGORIES.FUEL_AND_GAS]: 'Combustible y gasolina',
                    [CONST.SPEND_RULES.CATEGORIES.GOVERNMENT_AND_NON_PROFITS]: 'Gobierno y organizaciones sin ánimo de lucro',
                    [CONST.SPEND_RULES.CATEGORIES.GROCERIES]: 'Supermercados',
                    [CONST.SPEND_RULES.CATEGORIES.GYMS_AND_FITNESS]: 'Gimnasios y fitness',
                    [CONST.SPEND_RULES.CATEGORIES.HEALTHCARE]: 'Salud',
                    [CONST.SPEND_RULES.CATEGORIES.HOTELS]: 'Hoteles',
                    [CONST.SPEND_RULES.CATEGORIES.INTERNET_AND_PHONE]: 'Internet y teléfono',
                    [CONST.SPEND_RULES.CATEGORIES.OFFICE_SUPPLIES]: 'Oficina',
                    [CONST.SPEND_RULES.CATEGORIES.PARKING_AND_TOLLS]: 'Parking y peajes',
                    [CONST.SPEND_RULES.CATEGORIES.PROFESSIONAL_SERVICES]: 'Servicios profesionales',
                    [CONST.SPEND_RULES.CATEGORIES.RETAIL]: 'Tiendas',
                    [CONST.SPEND_RULES.CATEGORIES.SHIPPING_AND_DELIVERY]: 'Envío y entrega',
                    [CONST.SPEND_RULES.CATEGORIES.SOFTWARE]: 'Software',
                    [CONST.SPEND_RULES.CATEGORIES.TRANSIT_AND_RIDESHARE]: 'Transporte y transporte compartido',
                    [CONST.SPEND_RULES.CATEGORIES.TRAVEL_AGENCIES]: 'Agencias de viajes',
                },
                defaultRuleSummary: 'Categorías que incluyen servicios para adultos, cajeros automáticos, juegos de azar y transferencias de dinero',
                findRule: 'Buscar regla',
                defaultSection: 'Predeterminado',
                customRulesSection: 'Reglas personalizadas',
                tableColumnType: 'Tipo',
                tableColumnCard: 'Tarjeta',
                tableColumnRule: 'Regla',
                cardRulesUpsell: {
                    title: 'Consigue la Tarjeta Expensify y controla los gastos',
                    subtitle:
                        'Con la Tarjeta Expensify puedes establecer reglas de gasto máximo, bloquear o permitir ciertos comercios o tipos de compras. Además, obtienes un 2% de devolución de dinero.',
                    cta: 'Obtén la tarjeta',
                },
                restrictCardSpendTitle: 'Restringir gasto con la tarjeta',
                setRestrictions: 'Establecer restricciones',
                merchantRestrictions: 'Restricciones de comercio',
                blockedMerchant: 'Comerciante bloqueado',
                blockedMerchantTypes: 'Tipos de comercio bloqueados',
                maxAmountAbove: ({amount}: {amount: string}) => `por encima de ${amount}`,
                restrictMerchants: 'Restringir comercios',
                merchantTypes: 'Tipos de comercio',
                allowedMerchants: 'Comercios permitidos',
                allowedMerchantTypes: 'Tipos de comercio permitidos',
                blockedMerchants: 'Comercios bloqueados',
                currencies: 'Monedas',
                permittedCurrencies: 'Monedas permitidas',
                allCurrencies: 'Todas las divisas',
                settlementCurrencyPermittedSubtitle: 'La divisa de liquidación de la tarjeta siempre está permitida',
                currenciesCurrencyMismatchTitle: 'Monedas no coinciden',
                currenciesCurrencyMismatchPrompt: 'Para configurar las divisas preferidas, selecciona tarjetas que liquiden en la misma divisa.',
                summaryCurrencies: ({currencies, hiddenCount, shownCount}: {currencies: string; hiddenCount: number; shownCount: number}) =>
                    `Permitido ${shownCount > 1 ? 'divisas' : 'moneda'}: ${currencies}${hiddenCount > 0 ? `, +${hiddenCount} más` : ''}`,
                defaultRulesCannotBeDeleted: 'Las reglas predeterminadas no se pueden eliminar',
                tags: 'Etiquetas',
                multipleConditions: 'Varias condiciones',
            },
            agentRules: {
                title: 'Reglas del agente',
                subtitle: 'Configura reglas para cómo los agentes de IA gestionan los gastos en este espacio de trabajo.',
                enforcedBy: 'Las reglas del agente se aplican mediante',
                ruleBotName: 'RuleBot',
                addRule: 'Añadir regla de agente',
                findRule: 'Encontrar regla de agente',
                addRuleTitle: 'Añadir regla',
                newRuleTitle: 'Nueva regla',
                describeRuleTitle: 'Describe la regla que debe seguir tu agente de IA',
                describeRuleHeadline: 'Describe tu regla',
                editRuleTitle: 'Editar regla',
                deleteRule: 'Eliminar regla',
                deleteRuleConfirmation: '¿Seguro que quieres eliminar esta regla?',
                unableToRemoveTitle: 'No se puede eliminar',
                unableToRemovePrompt: (rulesRoute: string) =>
                    `Las <a href="${rulesRoute}">reglas de agente</a> que RuleBot está aplicando deben eliminarse primero de tu espacio de trabajo antes de que puedas eliminar este agente.`,
                unableToCloseAccountTitle: 'No se puede cerrar la cuenta',
                unableToCloseAccountPrompt: (rulesRoute: string) =>
                    `Las <a href="${rulesRoute}">reglas de agente</a> que RuleBot está aplicando deben eliminarse primero de tu espacio de trabajo antes de que puedas cerrar esta cuenta.`,
                unableToDeleteAgentTitle: 'No se puede eliminar el agente',
                unableToDeleteAgentPrompt: (rulesRoute: string) =>
                    `Las <a href="${rulesRoute}">reglas de agente</a> que RuleBot está aplicando deben eliminarse primero de tu espacio de trabajo antes de que puedas eliminar este agente.`,
                unableToChangeRoleTitle: 'No se puede cambiar el rol',
                unableToChangeRolePrompt: (rulesRoute: string) =>
                    `Las <a href="${rulesRoute}">reglas de agente</a> que RuleBot está aplicando deben eliminarse primero de tu espacio de trabajo antes de que puedas cambiar el rol de este agente.`,
                disclaimer: 'Los agentes de IA pueden cometer errores.',
                agentCreatedTitle: '¡RuleBot se ha añadido a tu espacio de trabajo!',
                agentCreatedDescription: (agentsRoute: string) =>
                    `<muted-text>Para aplicar tus reglas de agente, hemos creado un agente para ti y lo hemos añadido como administrador de tu espacio de trabajo.<br><br>Edita los datos de tu agente en <a href="${agentsRoute}">Cuenta &gt; Agentes</a>.</muted-text>`,
                suggestionsTab: 'Sugerencias',
                writeTab: 'Personalizado',
                findSuggestion: 'Buscar una regla',
                emptySuggestionsTitle: 'No hay sugerencias disponibles',
                emptySuggestionsSubtitle: 'Prueba a escribir tu propia regla.',
                revampSubtitle: 'Describe reglas flexibles que se ejecutan cuando las necesitas.',
                describeRuleForConcierge: 'Describe tu regla y Concierge la creará',
                gotIt: 'Entendido',
                createRule: 'Crear regla',
                saveAnyway: 'Guardar de todos modos',
                checkingRule: 'Comprobando tu regla...',
                standardRuleExplanation: 'Una regla estándar puede hacer esto sin un agente, y puedes revisarla antes de guardarla.',
                useStandardRule: 'Usar regla estándar',
                fallbackBanner: 'Esta no es una regla estándar, así que redactamos una regla de agente. Las reglas de agente se ejecutan cuando se crea o actualiza un gasto o un informe.',
                fallbackBannerWithExplanation: (explanation: string) =>
                    `Esta no es una regla estándar, así que redactamos una regla de agente. Las reglas de agente se ejecutan cuando se crea o actualiza un gasto o un informe. ${explanation}`,
            },
            tabs: {
                general: 'General',
                cardRestrictions: 'Restricciones de la tarjeta',
                expenseDefaults: 'Valores predeterminados de gastos',
                requireFields: 'Requisitos del campo',
                flagForReview: 'Marcar para revisión',
                agents: 'Agentes',
            },
            bulkActions: {
                deleteMultiple: () => ({
                    one: 'Eliminar regla',
                    other: 'Eliminar reglas',
                }),
                deleteMultipleConfirmation: () => ({
                    one: '¿Seguro que quieres eliminar esta regla?',
                    other: '¿Seguro que quieres eliminar estas reglas?',
                }),
            },
            generalTab: {
                title: 'Reglas básicas',
                subtitle: 'Reglas habituales para controlar el gasto',
                expensesOlderThan: 'Marcar gastos anteriores a',
                expensesAboveAmount: 'Marcar gastos por encima de un importe',
                flagReceiptLineItems: 'Marcar partidas de línea del recibo',
                receiptRequirements: 'Solicitar recibos',
                receiptRequirementsSummary: ({regularAmount, itemizedAmount}: {regularAmount?: string; itemizedAmount?: string}) => {
                    if (regularAmount && itemizedAmount) {
                        return `Normal a partir de ${regularAmount}, desglosado a partir de ${itemizedAmount}`;
                    }
                    if (regularAmount) {
                        return `Normal por encima de ${regularAmount}, no requiere desglose`;
                    }
                    if (itemizedAmount) {
                        return `No solicitar recibo regular ni desglosado por encima de ${itemizedAmount}`;
                    }
                    return 'No solicitar recibos';
                },
                requireFieldsForAllExpenses: 'Exigir campos para todos los gastos',
                cashExpenses: 'Gastos en efectivo',
                cashExpensesReimbursableByDefault: 'Reembolsable de forma predeterminada',
                cashExpensesNonReimbursableByDefault: 'No reembolsable de forma predeterminada',
                cashExpensesAlwaysReimbursable: 'Siempre reembolsable',
                cashExpensesAlwaysNonReimbursable: 'Siempre no reembolsable',
                billableExpenses: 'Gastos facturables',
                billableExpensesBillable: 'Efectivo y tarjeta de crédito facturables',
                billableExpensesNonBillable: 'Efectivo y tarjeta de crédito no facturable',
            },
            requireReceipts: {
                title: 'Solicitar recibos',
                description: 'Solicitar recibos cuando el gasto supere esta cantidad, a menos que una regla de categoría lo sustituya.',
                requireReceipt: 'Solicitar recibo',
                requireItemizedReceipt: 'Requerir recibo desglosado',
                requireAboveAmount: 'Requerir importe superior',
                saveRule: 'Guardar regla',
                emptyAmountError: 'Introduce una cantidad válida antes de guardar',
                receiptAmountGreaterThanItemizedError: 'El importe para solicitar recibo no puede ser mayor que el importe para solicitar recibo desglosado.',
            },
            requireFields: {title: 'Exigir campos para todos los gastos', category: 'Categoría', tag: 'Etiqueta', save: 'Guardar regla'},
            newRule: {
                title: 'Nueva regla',
                subtitle: '¿Qué quieres hacer?',
                startWithTemplate: 'Empieza con una plantilla',
                restrictCardSpend: 'Restringir gasto con la tarjeta',
                restrictCardSpendDescription: 'Bloquea o limita el gasto en el punto de venta',
                applyExpenseDefaults: 'Aplicar valores predeterminados de gastos',
                applyExpenseDefaultsDescription: 'Actualizar campos automáticamente',
                flagForReview: 'Marcar para revisión',
                flagForReviewDescription: 'Notificar cuando se cumplan tus condiciones',
                requireFields: 'Exigir campos',
                requireFieldsDescription: 'Recibos, categorías, etc.',
                describeItBelow: 'O simplemente descríbela abajo',
                describeRulePlaceholder: 'Bloquear todos los gastos superiores a $2,000',
                selectTemplateOrDescribe: 'Selecciona una plantilla o describe una regla para continuar',
                describe: 'Describir',
                describeRule: 'Describe tu regla con tus propias palabras y Concierge la creará por ti',
                describeRuleInputLabel: 'Describe la regla',
                promptErrors: {
                    unsupported: 'Esa regla aún no es compatible: estamos trabajando en ello. Prueba con otra regla por ahora.',
                    unintelligible: 'Prueba a formular tu regla así: si los gastos superan los $100, exige un recibo.',
                    multipleRules: 'Una regla a la vez, por favor. Prueba a describir una sola regla, como: bloquear compras en comercios minoristas en todas las tarjetas.',
                    categoryHasRule: 'Esa categoría ya tiene una regla. Edita la regla existente o describe una regla para otra categoría.',
                },
                impossible: {
                    noTrigger: 'Las reglas no pueden comenzar desde ese evento.',
                    noCapability: 'Las reglas no pueden hacer eso.',
                    missingData: 'Expensify no tiene esa información.',
                    retroactive: 'Las reglas solo se aplican a la actividad nueva.',
                    historyLimit: 'Las reglas no pueden mirar tan atrás.',
                    useSuggestion: 'Usar sugerencia',
                    explanationWithSuggestion: (explanation: string) => `${explanation} Prueba en su lugar la sugerencia de abajo:`,
                },
                quotedText: (text: string) => `"${text}"`,
                createAnyway: 'Crear de todos modos',
            },
            expenseDefaultsTable: {
                tableColumnType: 'Tipo',
                tableColumnCondition: 'Condición',
                tableColumnRule: 'Regla',
                findRule: 'Buscar regla',
                rename: 'Cambiar nombre',
                update: 'Actualizar',
                merchantTypeIs: (merchantType: string) => `El tipo de comercio es "${merchantType}"`,
                categoryIs: (category: string) => `La categoría es «${category}»`,
                tagIs: (tag: string) => `La etiqueta es "${tag}"`,
                merchantContains: (merchant: string) => `El comercio contiene «${merchant}»`,
                merchantExactlyMatches: (merchant: string) => `Comercio coincide exactamente con «${merchant}»`,
                currencyIs: (currency: string) => `La divisa es «${currency}»`,
                cardIs: (card: string) => `La tarjeta es "${card}"`,
                taxRateIs: (taxRate: string) => `La tasa de impuestos es "${taxRate}"`,
                submitterIs: (submitter: string) => `La persona que envía es «${submitter}»`,
                reimbursableIs: (reimbursable: string) => `Reembolsable es "${reimbursable}"`,
                billableIs: (billable: string) => `Facturable es "${billable}"`,
                dateIs: (comparison: string) => `La fecha es ${comparison}`,
                amountIs: (comparison: string) => `El importe es ${comparison}`,
                hasValue: (value: string) => `Tiene «${value}»`,
                doesNotHaveValue: (value: string) => `No tiene «${value}»`,
            },
            merchantTypeRule: {merchantType: 'Tipo de comercio', saveRule: 'Guardar regla', confirmErrorCategory: 'Por favor, selecciona una categoría.'},
            requireFieldsTable: {
                tableColumnType: 'Tipo',
                tableColumnCondition: 'Condición',
                tableColumnRule: 'Regla',
                findRule: 'Buscar regla',
                conditionCategoryIs: (category: string) => `La categoría es «${category}»`,
                requireDescription: 'Requerir descripción',
                requireAttendees: 'Requerir asistentes',
                requireItemizedReceipt: 'Requerir recibo desglosado',
                requireItemizedReceiptOver: (amount: string) => `Requerir recibo desglosado por encima de ${amount}`,
                requireReceiptOver: (amount: string) => `Solicitar recibo para importes superiores a ${amount}`,
                requireReceipt: 'Solicitar recibo',
                doNotRequireReceipt: 'No solicitar recibo',
                doNotRequireItemizedReceipt: 'No exigir recibo desglosado',
                typeLabel: 'Requerir',
            },
            requireFieldsEmptyState: {
                title: 'Detecta los datos que faltan desde el principio',
                subtitle: 'Exige u omite campos de gastos para categorías específicas.',
                cta: 'Crear regla de requisito de campo',
            },
            requireFieldsRule: {
                title: 'Requisitos del campo',
                subtitle: 'Exige campos específicos de gasto o renuncia a exigirlos.',
                itemizedReceipt: 'Recibo desglosado',
                saveRule: 'Guardar regla',
                confirmErrorCategory: 'Por favor, selecciona una categoría.',
                requireDirection: 'Requerir',
                doNotRequireDirection: 'No solicitar',
                doTheFollowing: 'Haz lo siguiente:',
                confirmErrorDoNotRequireField: 'Por favor, selecciona al menos un campo.',
                receiptDisabledWhenItemizedRequired: 'Los recibos siempre son obligatorios cuando también se requieren recibos desglosados.',
                itemizedDisabledWhenReceiptWaived: 'Los recibos desglosados no son obligatorios si ningún recibo es obligatorio.',
            },
            flagForReviewTable: {
                tableColumnType: 'Tipo',
                tableColumnCondition: 'Condición',
                tableColumnRule: 'Regla',
                findRule: 'Buscar regla',
                typeLabel: 'Marcar',
                conditionCategoryAndAmount: (category: string, amount: string) => `La categoría es «${category}» y el importe es superior a ${amount}`,
                conditionCategoryAndDailyAmount: (category: string, amount: string) => `La categoría es "${category}" y el total diario de la categoría supera ${amount}`,
                flagForReview: 'Marcar para revisión',
            },
            flagForReviewEmptyState: {
                title: 'Destaca los gastos que necesitan una revisión más detallada',
                subtitle: 'Avisa a los aprobadores cuando ciertos gastos merezcan una revisión adicional.',
                cta: 'Crear regla de marca',
            },
            flagForReviewRule: {
                title: 'Marcar para revisión',
                subtitle: 'Notificar a los aprobadores cuando se cumplan las siguientes condiciones.',
                saveRule: 'Guardar regla',
                confirmErrorCategory: 'Por favor, selecciona una categoría.',
                confirmErrorAmount: 'Por favor, introduce una cantidad.',
                thenFlagForReview: 'Luego marcar para revisión cuando:',
                thenDoTheFollowing: 'Luego, haz lo siguiente:',
                flagType: 'Tipo de marca',
                flagTypeWarning: 'Advertencia',
                flagTypeWarningDescription: 'Se avisará a quien envía, pero aún podrá enviar el gasto',
            },
            agentRulesEmptyState: {
                title: 'No se han añadido reglas de agente',
                subtitle: 'Crea una regla para automatizar las políticas de tu espacio de trabajo.',
                cta: 'Añadir regla de IA',
            },
            categoriesDisabledEmptyState: {title: 'Las categorías no están habilitadas', subtitle: 'Habilita las categorías para tener más control sobre tus gastos.'},
            taxesDisabledEmptyState: {
                title: 'Los impuestos no están habilitados',
                subtitle: 'Habilita los impuestos para documentar y recuperar los impuestos que sean deducibles.',
                cta: 'Habilitar impuestos',
            },
        },
        emptyDomain: {
            title: 'Mejora tu seguridad con dominios',
            subtitle: 'Exige que los miembros de tu dominio inicien sesión mediante inicio de sesión único, restrinjan la creación de espacios de trabajo y más.',
        },
        campfire: {
            campfireSetup: 'Configuración de Campfire',
            enterCredentials: 'Introduce tu clave de API de Campfire',
            howToFindAPIKey:
                '<strong>Encontrar tu clave de API.</strong><ol><li>Inicia sesión en Campfire</li><li>Ve a Configuración -> Claves de API</li><li>Crea una clave de API</li><li>Pega la clave de API abajo</li></ol>',
            entity: 'Entidad',
            entitySelectDescription: 'Elige la entidad en Campfire de la que te gustaría importar datos.',
            noEntitiesFound: 'No se han encontrado entidades',
            noEntitiesFoundDescription: 'Por favor, añade una entidad en Campfire y sincroniza la conexión de nuevo',
            noVendorsFoundDescription: 'Por favor, añade proveedores en Campfire y sincroniza la conexión de nuevo',
            importDescription: 'Elige qué configuraciones de codificación quieres importar desde Campfire.',
            accountTypesDescription: 'Tus cuentas de Campfire se importarán como categorías.',
            enableNewAccountsTitle: 'Habilitar cuentas recién importadas',
            enableNewAccountsDescription: 'Las nuevas cuentas de Campfire estarán disponibles como categorías.',
            dimensionsImport: 'Todas las dimensiones de Campfire se importan como etiquetas',
            exportDescription: 'Configura cómo se exportan los datos de Expensify a Campfire.',
            exportReimbursable: {label: 'Exportar gastos reembolsables como', values: {VENDOR_BILL: {label: 'Facturas de proveedor'}}},
            exportDate: {
                label: 'Fecha de factura del proveedor',
                description: 'Usa esta fecha al exportar informes a Campfire.',
                values: {
                    LAST_EXPENSE: {label: 'Fecha del último gasto', description: 'Fecha del gasto más reciente en el informe.'},
                    REPORT_EXPORTED: {label: 'Fecha de exportación', description: 'Fecha en que el informe se exportó a Campfire.'},
                    REPORT_SUBMITTED: {label: 'Fecha de envío', description: 'Fecha en que se envió el informe para aprobación.'},
                },
            },
            exportNonReimbursable: {label: 'Exportar gastos de tarjetas de la empresa como', values: {JOURNAL_ENTRY: {label: 'Asientos contables'}}},
            defaultCompanyCardVendor: {
                label: 'Proveedor predeterminado para todas las tarjetas de la empresa',
                description: 'Elige un proveedor de Campfire predeterminado para los gastos que no se asignen automáticamente.',
            },
            companyCardAccount: {label: 'Cuenta de tarjeta de empresa', description: 'Elige dónde exportar las transacciones de tarjetas de empresa.'},
            noAccountsFound: 'No se encontraron cuentas',
            noAccountsFoundDescription: 'Añade cuentas en Campfire y sincroniza la conexión de nuevo',
            autoSyncDescription: 'Sincroniza Campfire y Expensify automáticamente, todos los días. Los informes se sincronizan en tiempo real.',
            accountingMethods: {
                label: 'Método de exportación',
                description: 'Elige cuándo exportar los gastos.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando se aprueben de forma definitiva',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando se paguen',
                },
            },
            autoCreateVendor: 'Crear proveedores automáticamente',
            autoCreateVendorDescription: 'Crear automáticamente los registros de proveedor de los empleados en Campfire si aún no existen.',
            syncReimbursedReports: 'Sincronizar informes reembolsados',
            syncReimbursedReportsDescription: 'Cuando un informe se paga mediante ACH, se generará un pago de factura en esta cuenta.',
            billPaymentAccount: {label: 'Cuenta de pago de facturas', description: 'Elige la cuenta de liquidación Campfire credits cuando Expensify marque una factura como pagada.'},
            syncExpensifyCardSettlements: 'Sincronizar liquidaciones de la Tarjeta Expensify',
            settlementAccount: {label: 'Cuenta de liquidación de la Tarjeta Expensify', description: 'Elige tu cuenta de liquidación y crearemos el pago en Campfire.'},
            syncTravelBillingSettlements: 'Sincronizar liquidaciones de facturación de viajes consolidadas',
            travelBillingSettlementAccount: {
                label: 'Cuenta de liquidación de facturación de viajes consolidada',
                description: 'Elige tu cuenta de liquidación y crearemos el pago en Campfire.',
            },
            travelBillingPayableAccount: {label: 'Cuenta por pagar de facturación consolidada de viajes'},
            exportToMultipleAccounts: 'Configura la exportación a varias cuentas',
            cardProgramAccount: {
                label: 'Cuenta del programa de tarjetas',
                description: 'Sobrescribe la cuenta del espacio de trabajo para estos programas de tarjetas.',
                descriptionLevel2: 'Anular la cuenta del espacio de trabajo para este programa de tarjetas.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todos los programas usan la cuenta predeterminada';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programa con cuenta personalizada`;
                    }
                    return `${customAccountsCount} programas con cuentas personalizadas`;
                },
            },
            cardAccount: {
                label: 'Cuenta por tarjeta',
                description: 'Anula la cuenta del programa para tarjetas individuales.',
                descriptionLevel2: 'Sobrescribe la cuenta del programa para estas tarjetas.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todas las tarjetas usan cuentas del programa';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} tarjeta con cuenta personalizada`;
                    }
                    return `${customAccountsCount} tarjetas con cuentas personalizadas`;
                },
            },
        },
        digits: {
            entity: 'Entidad',
            updateCurrencyTitle: '¿Actualizar la moneda del espacio de trabajo?',
            updateCurrencyPrompt: 'Digits actualmente solo está disponible para empresas con sede en EE. UU. que operan en USD.',
            importDescription: 'Elige qué configuraciones de Digits quieres importar.',
            accountTypesDescription: 'Tus cuentas de Digits se importarán como categorías.',
            enableNewAccountsTitle: 'Habilitar cuentas recién importadas',
            enableNewAccountsDescription: 'Las nuevas cuentas de Digits estarán disponibles como categorías.',
            dimensionsImport: 'Todas las dimensiones de Digits se importan como etiquetas.',
            departments: 'Departamentos',
            exportDescription: 'Configura cómo se exportan los datos de Expensify a Digits.',
            exportReimbursable: {label: 'Exportar gastos reembolsables como', values: {VENDOR_BILL: {label: 'Facturas de proveedor'}}},
            exportDate: {
                label: 'Fecha de factura del proveedor',
                description: 'Usa esta fecha al exportar informes a Digits.',
                values: {
                    LAST_EXPENSE: {label: 'Fecha del último gasto', description: 'Fecha del gasto más reciente del informe.'},
                    REPORT_EXPORTED: {label: 'Fecha de exportación', description: 'Fecha en la que el informe se exportó a Digits.'},
                    REPORT_SUBMITTED: {label: 'Fecha de envío', description: 'Fecha en que se envió el informe para su aprobación.'},
                },
            },
            exportNonReimbursable: {label: 'Exportar gastos de tarjetas de empresa como', values: {TRANSACTION: {label: 'Transacciones'}}},
            defaultCompanyCardVendor: {
                label: 'Proveedor predeterminado para todas las tarjetas de la empresa',
                description: 'Elige un proveedor de Digits predeterminado para los gastos que no se asignen automáticamente.',
            },
            companyCardAccount: {label: 'Cuenta de tarjeta de empresa', description: 'Elige dónde exportar las transacciones de las tarjetas de la empresa.'},
            noVendorsFound: 'No se encontraron proveedores',
            noVendorsFoundDescription: 'Por favor, añade proveedores en Digits y vuelve a sincronizar la conexión',
            noAccountsFound: 'No se encontraron cuentas',
            noAccountsFoundDescription: 'Añade cuentas bancarias o de tarjeta de crédito en Digits y sincroniza la conexión de nuevo',
            noBankAccountsFoundDescription: 'Por favor, añade cuentas bancarias en Digits y sincroniza la conexión de nuevo',
            noPayableAccountsFoundDescription: 'Añade cuentas de tarjeta de crédito o de pasivo corriente en Digits y sincroniza la conexión de nuevo',
            autoSyncDescription: 'Sincroniza Digits y Expensify automáticamente, todos los días. Los informes se sincronizan en tiempo real.',
            accountingMethods: {
                label: 'Método de exportación',
                description: 'Elige cuándo exportar los gastos.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando estén aprobados de forma definitiva',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando se paguen',
                },
            },
            syncReimbursedReports: 'Sincronizar informes reembolsados',
            syncReimbursedReportsDescription: 'Cuando un informe se pague mediante ACH o se marque como pagado, se generará un pago de factura en esta cuenta.',
            billPaymentAccount: {label: 'Cuenta de pago de facturas', description: 'Elige desde dónde pagar las facturas y crearemos el pago en Digits.'},
            syncExpensifyCardSettlements: 'Sincronizar liquidaciones de la Tarjeta Expensify',
            settlementAccount: {label: 'Cuenta de liquidación de la Tarjeta Expensify', description: 'Elige tu cuenta de liquidación y crearemos el pago en Digits.'},
            syncTravelBillingSettlements: 'Sincronizar las liquidaciones de facturación de viajes consolidadas',
            travelBillingSettlementAccount: {
                label: 'Cuenta de liquidación de facturación de viajes consolidada',
                description: 'Elige tu cuenta de liquidación y crearemos el pago en Digits.',
            },
            travelBillingPayableAccount: {label: 'Cuenta por pagar de facturación de viajes consolidada'},
            missingSettlementAccount: (accountName: string) => `Los pagos no se sincronizarán hasta que elijas ${accountName}.`,
            exportToMultipleAccounts: 'Configura la exportación a varias cuentas',
            cardProgramAccount: {
                label: 'Cuenta del programa de tarjetas',
                description: 'Sobrescribe la cuenta del espacio de trabajo para estos programas de tarjetas.',
                descriptionLevel2: 'Anula la cuenta del espacio de trabajo para este programa de tarjetas.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todos los programas usan la cuenta predeterminada';
                    }
                    return {
                        one: `${count} programa con cuenta personalizada`,
                        other: `${count} programas con cuentas personalizadas`,
                    };
                },
            },
            cardAccount: {
                label: 'Cuenta por tarjeta',
                description: 'Sobrescribe la cuenta del programa para tarjetas individuales.',
                descriptionLevel2: 'Sobrescribe la cuenta del programa para estas tarjetas.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todas las tarjetas usan cuentas de programa';
                    }
                    return {
                        one: `${count} tarjeta con cuenta personalizada`,
                        other: `${count} tarjetas con cuentas personalizadas`,
                    };
                },
            },
        },
        odoo: {
            odooSetup: 'Configuración de Odoo',
            enterCredentials: 'Introduce tu URL de Odoo y tu clave de API',
            howToFindAPIKey:
                '<strong>Encontrar tu clave API.</strong><ol><li>Inicia sesión en Odoo</li><li>Ve a Mi perfil -> Seguridad de la cuenta</li><li>Haz clic en Nueva clave API</li><li>Confirma tu contraseña, ponle un nombre descriptivo a tu clave y establece Duración en Clave persistente. Si Odoo pide un alcance, elige RPC</li><li>Copia la clave API de Odoo y pégala abajo</li></ol>',
            persistentKeyNote:
                'Solo los administradores de Odoo pueden elegir Clave persistente. El resto de usuarios puede elegir como máximo 3 meses, así su clave caduca y necesitan volver a conectarse con una nueva.',
            odooURL: 'URL de Odoo',
            odooURLHint: 'Por ejemplo, https://acme.odoo.com',
            invalidURL: 'Introduce una URL de Odoo válida, como https://acme.odoo.com',
            company: 'Empresa',
            companySelectDescription: 'Elige la empresa en Odoo de la que te gustaría importar datos.',
            noCompaniesFound: 'No se encontraron empresas',
            noCompaniesFoundDescription: 'Añade una empresa en Odoo y vuelve a sincronizar la conexión',
            importDescription: 'Elige qué configuraciones de codificación quieres importar desde Odoo.',
            accountTypesDescription: 'Tus cuentas de gastos, activos corrientes y activos fijos de Odoo se importarán como categorías.',
            enableNewAccountsTitle: 'Habilitar cuentas recién importadas',
            enableNewAccountsDescription: 'Las nuevas cuentas de Odoo estarán disponibles como categorías.',
            analyticPlansImport: 'Los planes analíticos de Odoo que actives se importan como etiquetas',
            exportDescription: 'Configura cómo se exportan los datos de Expensify a Odoo.',
            exportReimbursable: {label: 'Exportar gastos reembolsables como', values: {VENDOR_BILL: {label: 'Facturas de proveedor'}}},
            exportDate: {
                label: 'Fecha de factura del proveedor',
                description: 'Usa esta fecha al exportar informes a Odoo.',
                values: {
                    LAST_EXPENSE: {label: 'Fecha del último gasto', description: 'Fecha del gasto más reciente en el informe.'},
                    REPORT_EXPORTED: {label: 'Fecha de exportación', description: 'Fecha en que el informe se exportó a Odoo.'},
                    REPORT_SUBMITTED: {label: 'Fecha de envío', description: 'Fecha en que se envió el informe para aprobación.'},
                },
            },
            exportNonReimbursable: {label: 'Exportar gastos de tarjetas de la empresa como', values: {JOURNAL_ENTRY: {label: 'Asientos contables'}}},
            companyCardAccount: {label: 'Cuenta de tarjeta de empresa', description: 'Elige dónde exportar las transacciones de tarjetas de empresa.'},
            noVendorsFoundDescription: 'Por favor, añade proveedores en Odoo y sincroniza la conexión de nuevo',
            noAccountsFound: 'No se encontraron cuentas',
            noAccountsFoundDescription: 'Añade cuentas en Odoo y sincroniza la conexión de nuevo',
            defaultCompanyCardVendor: {
                label: 'Proveedor predeterminado de tarjeta de empresa',
            },
        },
        zohoBooks: {
            organization: 'Organización Zoho Books',
            organizationSelectDescription: 'Elige la organización de Zoho Books desde la que deseas importar datos.',
            noOrganizationsFound: 'No se encontraron organizaciones',
            noOrganizationsFoundDescription: 'Añade una organización en Zoho Books y vuelve a sincronizar la conexión',
            multiLocationNotSupported: 'Las organizaciones con varias ubicaciones aún no son compatibles',
            importDescription: 'Elige qué configuraciones de codificación importar desde Zoho Books.',
            accountTypesDescription: 'Tus cuentas de Zoho Books se importarán como categorías.',
            enableNewAccountsTitle: 'Habilitar cuentas recién importadas',
            enableNewAccountsDescription: 'Las nuevas cuentas de Zoho Books estarán disponibles como categorías.',
            reportingTagsImport: 'Todas las etiquetas de informes de Zoho Books se importan como etiquetas',
            exportDescription: 'Configura cómo se exportan los datos de Expensify a Zoho Books.',
            exportReimbursable: {label: 'Exportar gastos reembolsables como', values: {VENDOR_BILL: {label: 'Facturas de proveedor'}}},
            exportDate: {
                label: 'Fecha de factura del proveedor',
                description: 'Usa esta fecha al exportar informes a Zoho Books.',
                values: {
                    LAST_EXPENSE: {label: 'Fecha del último gasto', description: 'Fecha del gasto más reciente en el informe.'},
                    REPORT_EXPORTED: {label: 'Fecha de exportación', description: 'Fecha en que el informe se exportó a Zoho Books.'},
                    REPORT_SUBMITTED: {label: 'Fecha de envío', description: 'Fecha en que se envió el informe para aprobación.'},
                },
            },
            exportNonReimbursable: {label: 'Exportar gastos de tarjetas de la empresa como', values: {EXPENSE: {label: 'Gastos'}}},
            defaultCompanyCardVendor: {
                label: 'Proveedor predeterminado para todas las tarjetas de la empresa',
                description: 'Elige un proveedor de Zoho Books predeterminado para los gastos que no se asignen automáticamente.',
            },
            companyCardAccount: {label: 'Cuenta de tarjeta de empresa', description: 'Elige dónde exportar las transacciones de tarjetas de empresa.'},
            exportToMultipleAccounts: 'Configura la exportación a varias cuentas',
            cardProgramAccount: {
                label: 'Cuenta del programa de tarjetas',
                description: 'Sobrescribe la cuenta del espacio de trabajo para estos programas de tarjetas.',
                descriptionLevel2: 'Anular la cuenta del espacio de trabajo para este programa de tarjetas.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todos los programas usan la cuenta predeterminada';
                    }
                    return {
                        one: `${count} programa con cuenta personalizada`,
                        other: `${count} programas con cuentas personalizadas`,
                    };
                },
            },
            cardAccount: {
                label: 'Cuenta por tarjeta',
                description: 'Anula la cuenta del programa para tarjetas individuales.',
                descriptionLevel2: 'Sobrescribe la cuenta del programa para estas tarjetas.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todas las tarjetas usan cuentas del programa';
                    }
                    return {
                        one: `${count} tarjeta con cuenta personalizada`,
                        other: `${count} tarjetas con cuentas personalizadas`,
                    };
                },
            },
            noVendorsFoundDescription: 'Por favor, añade proveedores en Zoho Books y sincroniza la conexión de nuevo',
            noAccountsFound: 'No se encontraron cuentas',
            noAccountsFoundDescription: 'Añade cuentas en Zoho Books y sincroniza la conexión de nuevo',
            autoSyncDescription: 'Sincroniza Zoho Books y Expensify automáticamente todos los días. Los informes se sincronizan en tiempo real.',
            accountingMethods: {
                label: 'Método de exportación',
                description: 'Elige cuándo exportar los gastos.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando se aprueben de forma definitiva',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando se paguen',
                },
            },
            syncReimbursedReports: 'Sincronizar informes reembolsados',
            syncReimbursedReportsDescription: 'Cuando un informe se pague mediante ACH, se generará un pago de factura en esta cuenta.',
            billPaymentAccount: {
                label: 'Cuenta de pago de facturas',
                description: 'Elige la cuenta de compensación a la que Zoho Books abona cuando Expensify marca una factura como pagada.',
            },
            syncExpensifyCardSettlements: 'Sincronizar liquidaciones de la Tarjeta Expensify',
            settlementAccount: {label: 'Cuenta de liquidación de la Tarjeta Expensify', description: 'Elige tu cuenta de liquidación y crearemos el pago en Zoho Books.'},
            syncTravelBillingSettlements: 'Sincronizar liquidaciones de facturación de viajes consolidadas',
            travelBillingSettlementAccount: {
                label: 'Cuenta de liquidación de facturación de viajes consolidada',
                description: 'Elige tu cuenta de liquidación y crearemos el pago en Zoho Books.',
            },
            travelBillingPayableAccount: {label: 'Cuenta por pagar de facturación de viajes consolidada'},
        },
        businessCentral: {
            businessCentralSetup: 'Configuración de Dynamics 365 Business Central',
            prerequisitesTitle: 'Antes de conectar...',
            followSteps: 'Sigue los pasos de nuestras instrucciones de la guía: Conectarse a Dynamics 365 Business Central',
            enterCredentials: 'Introduce tus datos de Dynamics 365 Business Central',
            helpArticle: `<muted-text>Consulta este <a href="${CONST.BUSINESS_CENTRAL_HELP_URL}">artículo de ayuda</a> para encontrar esta información.</muted-text>`,
            subsidiary: 'Filial',
            subsidiarySelectDescription: 'Selecciona la filial de Dynamics 365 Business Central con la que quieres sincronizar este espacio de trabajo.',
            noCompaniesFound: 'No se encontraron empresas',
            noCompaniesFoundDescription: 'Por favor, añade una empresa en Dynamics 365 Business Central y sincroniza la conexión de nuevo',
            noVendorsFoundDescription: 'Por favor, añade proveedores en Business Central y vuelve a sincronizar la conexión',
            importDescription: 'Elige qué configuraciones de codificación quieres importar desde Dynamics 365 Business Central.',
            items: 'Artículos',
            enableNewCategories: 'Activar categorías recién importadas',
            exportDescription: 'Configura cómo se exportan los datos de Expensify a Dynamics 365 Business Central.',
            exportDate: {
                label: 'Fecha de la transacción',
                description: 'Usa esta fecha al exportar informes a Dynamics 365 Business Central.',
                values: {
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Fecha del último gasto',
                        description: 'Fecha del gasto más reciente del informe.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Fecha de exportación',
                        description: 'Fecha en que se exportó el informe a Dynamics 365 Business Central.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Fecha de envío',
                        description: 'Fecha en que se envió el informe para su aprobación.',
                    },
                },
            },
            exportReimbursable: 'Exportar gastos reembolsables como',
            exportNonReimbursable: 'Exportar gastos de tarjetas de empresa como',
            exportDestination: {
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY]: 'Diario general',
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE]: 'Facturas de compra',
            },
            reimbursableAccount: {
                label: 'Cuenta de gastos reembolsables',
                description: 'Elige a dónde exportar los gastos reembolsables.',
            },
            defaultCompanyCardVendor: {
                label: 'Proveedor predeterminado de la tarjeta de empresa',
                description:
                    'Elige un proveedor predeterminado de Dynamics 365 Business Central para los gastos que no se asignen automáticamente. Un proveedor es opcional para las exportaciones al diario general cuando se ha configurado una cuenta de tarjeta de empresa.',
            },
            companyCardAccount: {
                label: 'Cuenta de tarjeta de empresa',
                description: 'Elige a dónde exportar las transacciones de tarjetas de empresa.',
            },
            exportToMultipleAccounts: 'Configura la exportación a varias cuentas',
            cardProgramAccount: {
                label: 'Cuenta del programa de tarjetas',
                description: 'Sobrescribe la cuenta del espacio de trabajo para estos programas de tarjetas.',
                descriptionLevel2: 'Anular la cuenta del espacio de trabajo para este programa de tarjetas.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todos los programas usan la cuenta predeterminada';
                    }
                    return {
                        one: `${count} programa con cuenta personalizada`,
                        other: `${count} programas con cuentas personalizadas`,
                    };
                },
            },
            cardAccount: {
                label: 'Cuenta por tarjeta',
                description: 'Anula la cuenta del programa para tarjetas individuales.',
                descriptionLevel2: 'Sobrescribe la cuenta del programa para estas tarjetas.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todas las tarjetas usan cuentas del programa';
                    }
                    return {
                        one: `${count} tarjeta con cuenta personalizada`,
                        other: `${count} tarjetas con cuentas personalizadas`,
                    };
                },
            },
            paymentMethod: {
                label: 'Forma de pago',
                description: 'Elige una forma de pago para las facturas de compra para que Dynamics 365 Business Central pueda conciliarlas con tu banco.',
            },
            noBankAccountsFound: 'No se encontraron cuentas bancarias',
            noBankAccountsFoundDescription: 'Añade cuentas bancarias en Dynamics 365 Business Central y vuelve a sincronizar la conexión',
            noPaymentMethodsFound: 'No se encontraron formas de pago',
            noPaymentMethodsFoundDescription: 'Añade formas de pago en Dynamics 365 Business Central y vuelve a sincronizar la conexión',
            advanced: {
                autoSyncDescription: 'Sincroniza Dynamics 365 Business Central y Expensify automáticamente, todos los días. Los informes se sincronizan en tiempo real.',
                accountingMethods: {
                    label: 'Método de exportación',
                    description: 'Elige cuándo exportar los gastos.',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Devengo',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Efectivo',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Los gastos por cuenta propia se exportarán cuando se aprueben de forma definitiva',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Los gastos por cuenta propia se exportarán cuando se paguen',
                    },
                },
                postingMode: {
                    label: 'Modo de contabilización',
                    description: 'Elige si los asientos se contabilizan automáticamente o requieren una revisión manual primero.',
                    note: 'Nota: Expensify contabiliza todos los diarios abiertos de la sección de diario general que elegiste en la página Expensify Setup de Business Central, no solo los que creó. Usa una sección solo para Expensify.',
                    values: {
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_AND_POST]: {
                            label: 'Crear y contabilizar',
                            description: 'Contabiliza los asientos en el libro mayor automáticamente al exportar',
                        },
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_ONLY]: {
                            label: 'Solo crear',
                            description: 'Contabiliza los asientos manualmente en Dynamics 365 Business Central después de exportar',
                        },
                    },
                },
                autoCreateEntities: 'Crear empleados/proveedores automáticamente',
                exportToNextOpenPeriod: 'Exportar al siguiente período abierto',
                exportToNextOpenPeriodDescription: 'Cuando la fecha de un informe cae en un período cerrado de Dynamics 365 Business Central, se exporta al siguiente período abierto.',
                syncReimbursedReports: 'Sincronizar informes reembolsados',
                syncReimbursedReportsDescription: 'Cuando un informe se pague mediante ACH, se generará un asiento de diario general en esta cuenta.',
                reimbursementBankAccount: {label: 'Cuenta bancaria de pago', description: 'Elige desde dónde pagar las facturas y crearemos el pago en Dynamics 365 Business Central.'},
                syncExpensifyCardSettlements: 'Sincronizar liquidaciones de la Tarjeta Expensify',
                settlementsBankAccount: {
                    label: 'Cuenta de liquidación de la Tarjeta Expensify',
                    description: 'Elige tu cuenta de liquidación y crearemos el pago en Dynamics 365 Business Central.',
                },
            },
            accountsDescription: 'Tus cuentas de Dynamics 365 Business Central se importarán como categorías.',
            dimensionsImportAsTags: 'Todas las dimensiones de Dynamics 365 Business Central se importan como etiquetas',
            customers: 'Clientes',
            projects: 'Proyectos',
            projectsAndCustomersCannotBeEnabled: 'No se pueden habilitar Proyectos y Clientes',
            projectsAndCustomersCannotBeEnabledDescription: 'Los proyectos y los clientes solo se pueden habilitar si la opción de exportación es «Factura de compra».',
            enableNewCategoriesDescription: 'Las nuevas cuentas de Dynamics 365 Business Central estarán disponibles como categorías.',
        },
        count: {
            importDescription: 'Elige qué configuraciones de codificación quieres importar desde COUNT.',
            accountTypesDescription: 'Tus cuentas de gastos activas de COUNT se importarán como categorías.',
            enableNewAccountsTitle: 'Habilitar cuentas recién importadas',
            enableNewAccountsDescription: 'Las nuevas cuentas de COUNT estarán disponibles como categorías.',
            tagGroupsImport: 'Los grupos de etiquetas de COUNT que actives se importan como etiquetas',
        },
    },
    getAssistancePage: {
        title: 'Obtener ayuda',
        subtitle: '¡Estamos aquí para ayudarte!',
        description: 'Elige una de las siguientes opciones:',
        chatWithConcierge: 'Chatear con Concierge',
        scheduleSetupCall: 'Concertar una llamada',
        scheduleACall: 'Programar llamada',
        questionMarkButtonTooltip: 'Obtén ayuda de nuestro equipo',
        exploreHelpDocs: 'Explorar la documentación de ayuda',
        registerForWebinar: 'Seminario web',
        onboardingHelp: 'Ayuda de incorporación',
    },
    emojiPicker: {
        emojiNotSelected: 'Emoji no seleccionado',
        skinTonePickerLabel: 'Elige el tono de piel por defecto',
        headers: {
            frequentlyUsed: 'Usado frecuentemente',
            smileysAndEmotion: 'Emoticonos y emociones',
            peopleAndBody: 'Personas y Cuerpo',
            animalsAndNature: 'Animales y naturaleza',
            foodAndDrink: 'Alimentos y bebidas',
            travelAndPlaces: 'Viajes y lugares',
            activities: 'Actividades',
            objects: 'Objetos',
            symbols: 'Símbolos',
            flags: 'Banderas',
        },
    },
    newRoomPage: {
        newRoom: 'Nueva sala de chat',
        groupName: 'Nombre del grupo',
        roomName: 'Nombre de la sala',
        visibility: 'Visibilidad',
        restrictedDescription: 'Sólo las personas en tu espacio de trabajo pueden encontrar esta sala',
        privateDescription: 'Sólo las personas que están invitadas a esta sala pueden encontrarla',
        publicDescription: 'Cualquier persona puede unirse a esta sala',
        public_announceDescription: 'Cualquier persona puede unirse a esta sala',
        createRoom: 'Crea una sala de chat',
        roomAlreadyExistsError: 'Ya existe una sala con este nombre',
        roomNameReservedError: (reservedName) => `${reservedName} es el nombre una sala por defecto de todos los espacios de trabajo. Por favor, elige otro nombre.`,
        roomNameInvalidError: 'Los nombres de las salas solo pueden contener minúsculas, números y guiones',
        pleaseEnterRoomName: 'Por favor, escribe el nombre de una sala',
        pleaseSelectWorkspace: 'Por favor, selecciona un espacio de trabajo',
        renamedRoomAction: (oldName, newName, isExpenseReport, actorName) => {
            const actor = actorName ? `${actorName} ` : '';
            return isExpenseReport ? `${actor}cambió el nombre a "${newName}" (previamente "${oldName}")` : `${actor}cambió el nombre de la sala a "${newName}" (previamente "${oldName}")`;
        },
        roomRenamedTo: (newName) => `Sala renombrada a ${newName}`,
        social: 'social',
        selectAWorkspace: 'Seleccionar un espacio de trabajo',
        growlMessageOnRenameError: 'No se ha podido cambiar el nombre del espacio de trabajo. Por favor, comprueba tu conexión e inténtalo de nuevo.',
        visibilityOptions: {
            restricted: 'Espacio de trabajo',
            private: 'Privada',
            public: 'Público',
            public_announce: 'Anuncio Público',
        },
    },
    workspaceApprovalModes: {
        submitAndClose: 'Enviar y Cerrar',
        submitAndApprove: 'Enviar y Aprobar',
        advanced: 'AVANZADO',
        dynamicExternal: 'DINÁMICO_EXTERNO',
        smartReport: 'INFORME_INTELIGENTE',
        billcom: 'BILLCOM',
    },
    workspaceActions: {
        setDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `estableció la cuenta bancaria de empresa predeterminada a "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}"`,
        removedDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `eliminó la cuenta bancaria de empresa predeterminada "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}"`,
        changedDefaultBankAccount: ({
            bankAccountName,
            maskedBankAccountNumber,
            oldBankAccountName,
            oldMaskedBankAccountNumber,
        }: {
            bankAccountName: string;
            maskedBankAccountNumber: string;
            oldBankAccountName: string;
            oldMaskedBankAccountNumber: string;
        }) =>
            `cambió la cuenta bancaria de empresa predeterminada a "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}" (previamente "${oldBankAccountName ? `${oldBankAccountName}: ` : ''}${oldMaskedBankAccountNumber}")`,
        changedCompanyAddress: ({newAddress, previousAddress}: {newAddress: string; previousAddress?: string}) =>
            previousAddress ? `cambió la dirección de la empresa a "${newAddress}" (anteriormente "${previousAddress}")` : `estableció la dirección de la empresa en "${newAddress}"`,
        addApprovalRule: (approverEmail, approverName, field, name) => `añadió a ${approverName} (${approverEmail}) como aprobador para la ${field} "${name}"`,
        deleteApprovalRule: (approverEmail, approverName, field, name) => `eliminó a ${approverName} (${approverEmail}) como aprobador para la ${field} "${name}"`,
        updateApprovalRule: (field, name, newApproverEmail, newApproverName, oldApproverEmail, oldApproverName) => {
            const formatApprover = (displayName?: string, email?: string) => (displayName ? `${displayName} (${email})` : email);
            return `cambió el aprobador para la ${field} "${name}" a ${formatApprover(newApproverName, newApproverEmail)} (previamente ${formatApprover(oldApproverName, oldApproverEmail)})`;
        },
        addCategory: (categoryName) => `añadió la categoría "${categoryName}""`,
        deleteCategory: (categoryName) => `eliminó la categoría "${categoryName}"`,
        updateCategory: (categoryName, oldValue) => `${oldValue ? 'deshabilitó' : 'habilitó'} la categoría "${categoryName}"`,
        updatedDescriptionHint: (categoryName, newValue, oldValue) => {
            if (!newValue) {
                return `eliminó la sugerencia de descripción "${oldValue}" de la categoría "${categoryName}"`;
            }
            return !oldValue
                ? `añadió la sugerencia de descripción "${newValue}" a la categoría "${categoryName}"`
                : `cambió la sugerencia de descripción de la categoría "${categoryName}" a “${newValue}” (anteriormente “${oldValue}”)`;
        },
        updateCategoryPayrollCode: (categoryName, newValue, oldValue) => {
            if (!oldValue) {
                return `añadió el código de nómina "${newValue}" a la categoría "${categoryName}"`;
            }
            if (!newValue && oldValue) {
                return `eliminó el código de nómina "${oldValue}" de la categoría "${categoryName}"`;
            }
            return `cambió el código de nómina de la categoría "${categoryName}" a “${newValue}” (previamente “${oldValue}”)`;
        },
        updateCategoryGLCode: (categoryName, newValue, oldValue) => {
            if (!oldValue) {
                return `añadió el código GL "${newValue}" a la categoría "${categoryName}"`;
            }
            if (!newValue && oldValue) {
                return `eliminó el código GL "${oldValue}" de la categoría "${categoryName}"`;
            }
            return `cambió el código GL de la categoría “${categoryName}” a “${newValue}” (previamente “${oldValue}”)`;
        },
        updateAreCommentsRequired: (categoryName, oldValue) => {
            return `cambió la descripción de la categoría "${categoryName}" a ${!oldValue ? 'requerida' : 'no requerida'} (previamente ${!oldValue ? 'no requerida' : 'requerida'})`;
        },
        updateCategoryMaxExpenseAmount: (categoryName, newAmount, oldAmount) => {
            if (newAmount && !oldAmount) {
                return `añadió un importe máximo de ${newAmount} a la categoría "${categoryName}"`;
            }
            if (oldAmount && !newAmount) {
                return `eliminó el importe máximo de ${oldAmount} de la categoría "${categoryName}"`;
            }
            return `cambió el importe máximo de la categoría "${categoryName}" a ${newAmount} (previamente ${oldAmount})`;
        },
        updateCategoryExpenseLimitType: (categoryName, newValue, oldValue) => {
            if (!oldValue) {
                return `añadió un tipo de límite de ${newValue} a la categoría "${categoryName}"`;
            }
            return `actualizó la categoría "${categoryName}" cambiando el Tipo de Límite a ${newValue} (previamente "${oldValue}")`;
        },
        updateCategoryMaxAmountNoReceipt: (categoryName, newValue, oldValue) => {
            if (!oldValue) {
                return `actualizó la categoría "${categoryName}" cambiando Recibos a ${newValue}`;
            }
            return `cambió la categoría "${categoryName}" a ${newValue} (previamente ${oldValue})`;
        },
        updateCategoryMaxAmountNoItemizedReceipt: (categoryName, oldValue, newValue) => {
            if (!oldValue) {
                return `actualizó la categoría "${categoryName}" cambiando Recibos detallados a ${newValue}`;
            }
            return `cambió los Recibos detallados de la categoría "${categoryName}" a ${newValue} (previamente ${oldValue})`;
        },
        setCategoryName: (oldName, newName) => `renombró la categoría "${oldName}" a "${newName}"`,
        setCategoryVisibility: (members, categories) => `configuró a ${members} para que solo vean ${categories}`,
        changedCategoryVisibility: (members, categories) => `cambió a ${members} para que solo vean ${categories}`,
        clearedCategoryVisibility: (members) => `cambió a ${members} para que vean todas las categorías`,
        quotedCategoryName: (categoryName) => `"${categoryName}"`,
        oneCategory: (categoryName) => `la categoría ${categoryName}`,
        someCategories: (categoryList) => `las categorías ${categoryList}`,
        everyone: 'todos',
        categoryCount: ({count}: {count: number}) => ({
            one: '1 categoría',
            other: `${count} categorías`,
        }),
        memberCount: ({count}: {count: number}) => ({
            one: '1 miembro',
            other: `${count} miembros`,
        }),
        categoryVisibilityCategoriesList: (categoryList) => `Categorías: ${categoryList}`,
        categoryVisibilityMembersList: (memberList) => `Miembros: ${memberList}`,
        categoryVisibilityReasonDeleted: ', ya que su única categoría se eliminó. Actualiza la visibilidad de su categoría si es necesario.',
        categoryVisibilityReasonDisabled: ', ya que su única categoría estaba deshabilitada. Actualiza la visibilidad de su categoría si es necesario.',
        updateCategories: (count) => `actualizó ${count} categorías`,
        updateTagListName: (oldName, newName) => `cambió el nombre de la lista de etiquetas a "${newName}" (previamente "${oldName}")`,
        updateTagList: (tagListName) => `actualizó las etiquetas de la lista "${tagListName}"`,
        updateTagListRequired: (tagListsName, isRequired) => `cambió la lista de etiquetas "${tagListsName}" a ${isRequired ? 'requerida' : 'no requerida'}`,
        importTags: 'importó etiquetas desde una hoja de cálculo',
        deletedAllTags: 'eliminó todas las etiquetas',
        addTag: (tagListName, tagName) => `añadió la etiqueta "${tagName}" a la lista "${tagListName}"`,
        updateTagName: (tagListName, newName, oldName) => `actualizó la lista de etiquetas "${tagListName}" cambiando la etiqueta "${oldName}" a "${newName}"`,
        updateTagEnabled: (tagListName, tagName, enabled) => `${enabled ? 'habilitó' : 'deshabilitó'} la etiqueta "${tagName}" en la lista "${tagListName}"`,
        deleteTag: (tagListName, tagName) => `eliminó la etiqueta "${tagName}" de la lista "${tagListName}"`,
        deleteMultipleTags: (count, tagListName) => `eliminó "${count}" etiquetas de la lista "${tagListName}"`,
        updateTag: (tagListName, newValue, tagName, updatedField, oldValue) => {
            if (oldValue) {
                return `actualizó la etiqueta "${tagName}" en la lista "${tagListName}" cambiando el ${updatedField} a "${newValue}" (previamente "${oldValue}")`;
            }
            return `actualizó la etiqueta "${tagName}" en la lista "${tagListName}" añadiendo un ${updatedField} de "${newValue}"`;
        },
        updateCustomUnit: (customUnitName, newValue, oldValue, updatedField) => `cambió el ${customUnitName} ${updatedField} a "${newValue}" (previamente "${oldValue}")`,
        updateCustomUnitTaxEnabled: (newValue) => `${newValue ? 'habilitó' : 'deshabilitó'} el seguimiento de impuestos en tasas de distancia`,
        updateCustomUnitDefaultCategory: (customUnitName, newValue, oldValue) =>
            `cambió la categoría predeterminada de ${customUnitName} a "${newValue}" ${oldValue ? `(anteriormente "${oldValue}")` : ''}`,
        importCustomUnitRates: (customUnitName) => `importó tasas para la unidad personalizada "${customUnitName}"`,
        addCustomUnitRate: (customUnitName: string, rateName: string) => `añadió la tasa de ${customUnitName} «${rateName}»`,
        deleteCustomUnitRate: (customUnitName, rateName) => `eliminó la tasa "${rateName}" de "${customUnitName}"`,
        updateCustomUnitSubRate: (customUnitName, customUnitRateName, customUnitSubRateName, oldValue, newValue, updatedField) =>
            `cambió la sub-tasa "${customUnitSubRateName}" de la tasa "${customUnitRateName}" de "${customUnitName}" ${updatedField} a "${newValue}" (anteriormente "${oldValue}")`,
        removedCustomUnitSubRate: (customUnitName, customUnitRateName, removedSubRateName) =>
            `eliminó la sub-tasa "${removedSubRateName}" de la tasa "${customUnitRateName}" de "${customUnitName}"`,
        addedReportField: (fieldType, fieldName, defaultValue) =>
            `añadió el campo de informe ${fieldType} "${fieldName}"${defaultValue ? ` con el valor predeterminado "${defaultValue}"` : ''}`,
        updatedCustomUnitRate: (customUnitName, customUnitRateName, updatedField, newValue, oldValue) =>
            `cambió la tasa de ${customUnitName} ${updatedField} "${customUnitRateName}" a "${newValue}" (previamente "${oldValue}")`,
        updatedCustomUnitTaxRateExternalID: (customUnitRateName: string, newTaxRate: string, oldTaxRate?: string) => {
            if (oldTaxRate) {
                return `cambió la tasa de impuestos en la tasa de distancia «${customUnitRateName}» a «${newTaxRate}» (previamente «${oldTaxRate}»)`;
            }
            return `añadió la tasa de impuesto "${newTaxRate}" a la tasa de distancia "${customUnitRateName}"`;
        },
        updatedCustomUnitTaxClaimablePercentage: (customUnitRateName, newValue, oldValue) => {
            if (oldValue !== undefined) {
                return `cambió la parte recuperable de impuestos en la tasa por distancia "${customUnitRateName}" a "${newValue}%" (previamente "${oldValue}%")`;
            }
            return `añadió una parte recuperable de impuestos de "${newValue}%" a la tasa por distancia "${customUnitRateName}"`;
        },
        updatedCustomUnitRateName: (customUnitName: string, oldValue: string, newValue: string) => `cambió el nombre de la tasa de ${customUnitName} de "${oldValue}" a "${newValue}"`,
        updatedCustomUnitRateEnabled: (customUnitName, customUnitRateName, newValue) => {
            return `${newValue ? 'habilitó' : 'deshabilitó'} la tasa de ${customUnitName} "${customUnitRateName}"`;
        },
        updateReportFieldDefaultValue: (defaultValue, fieldName) => `estableció el valor predeterminado del campo de informe "${fieldName}" en "${defaultValue}"`,
        addedReportFieldOption: (fieldName, optionName) => `añadió la opción "${optionName}" al campo de informe "${fieldName}"`,
        removedReportFieldOption: (fieldName, optionName) => `eliminó la opción "${optionName}" del campo de informe "${fieldName}"`,
        updateReportFieldOptionDisabled: (fieldName, optionName, optionEnabled) =>
            `${optionEnabled ? 'habilitó' : 'deshabilitó'} la opción "${optionName}" para el campo de informe "${fieldName}"`,
        updateReportFieldAllOptionsDisabled: (fieldName, optionName, allEnabled, toggledOptionsCount) => {
            if (toggledOptionsCount && toggledOptionsCount > 1) {
                return `${allEnabled ? 'habilitó' : 'deshabilitó'} todas las opciones para el campo de informe "${fieldName}"`;
            }
            return `${allEnabled ? 'habilitó' : 'deshabilitó'} la opción "${optionName}" para el campo de informe "${fieldName}", haciendo que todas las opciones queden ${allEnabled ? 'habilitadas' : 'deshabilitadas'}`;
        },
        deleteReportField: ({fieldType, fieldName}: {fieldType: string; fieldName?: string}) => `eliminó el campo de informe ${fieldType} "${fieldName}"`,
        addedCardFeed: (feedName: string) => `añadió la fuente de tarjetas "${feedName}"`,
        removedCardFeed: (feedName: string) => `eliminó la fuente de tarjetas "${feedName}"`,
        renamedCardFeed: (newName: string, oldName: string) => `renombró la fuente de tarjetas a "${newName}" (previamente "${oldName}")`,
        assignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `asignó la tarjeta de empresa ${feedName ? `"${feedName}" ` : ''}que termina en ${cardLastFour} a ${email}`,
        unassignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `desasignó la tarjeta de empresa ${feedName ? `"${feedName}" ` : ''}que termina en ${cardLastFour} de ${email}`,
        updatedCardFeedLiability: (feedName: string, enabled: boolean) =>
            `${enabled ? 'habilitó' : 'deshabilitó'} que los titulares de tarjetas eliminen transacciones de la fuente de tarjetas "${feedName}"`,
        updatedCardFeedStatementPeriod: (feedName: string, newValue?: string, previousValue?: string) =>
            `cambió el día de cierre del período de estado de cuenta de la fuente de tarjetas "${feedName}"${newValue ? ` a "${newValue}"` : ''}${previousValue ? ` (previamente "${previousValue}")` : ''}`,
        updatedCardFeedReimbursable: (feedName: string, newValue?: string, previousValue?: string) =>
            `cambió la configuración de reembolsable del feed de tarjetas "${feedName}"${newValue ? ` a "${newValue}"` : ''}${previousValue ? ` (antes "${previousValue}")` : ''}`,
        agentRule: {
            added: ({title, prompt}: {title: string; prompt: string}) => (title ? `añadió la regla de agente «${title}»: ${prompt}` : `añadió una regla de agente: ${prompt}`),
            updated: ({title, prompt}: {title: string; prompt: string}) => (title ? `actualizó la regla de agente «${title}» a: ${prompt}` : `actualizó una regla de agente a: ${prompt}`),
            deleted: ({title}: {title: string}) => (title ? `eliminó la regla de agente «${title}»` : 'eliminó una regla de agente'),
        },
        addedRule: 'añadió una regla',
        updatedRule: 'actualizó una regla',
        removedRule: 'eliminó una regla',
        expensifyCardRule: {
            actionVerb: {block: 'bloqueado', allow: 'permitido'},
            amountOperator: {over: 'más de', under: 'debajo'},
            amountFilter: ({operator, amount}: {operator: string; amount: string}) => `cantidades ${operator} ${amount}`,
            theCard: 'la tarjeta',
            multipleCards: ({count}: {count: number}) => ({
                one: '1 tarjeta',
                other: `${count} tarjetas`,
            }),
            addRule: ({verb, filters, cards}: {verb: string; filters: string; cards: string}) => {
                let text = verb;
                if (filters !== '') {
                    text += ` ${filters}`;
                }
                text += ` en ${cards}`;
                return text;
            },
            removeRule: ({cards}: {cards: string}) => `eliminó la regla de gasto de ${cards}`,
            restrictionVerb: {block: 'bloquear', allow: 'permitir solo'},
            update: {
                modeChange: ({fromAction, toAction, cards}: {fromAction: string; toAction: string; cards: string}) => `cambió la regla de gasto de ${fromAction} a ${toAction} en ${cards}`,
                appliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'aplicó la regla de gasto a 1 tarjeta adicional',
                    other: `aplicó la regla de gasto a ${count} tarjetas adicionales`,
                }),
                phraseVerb: {added: 'añadido', removed: 'eliminado', changed: 'cambió', set: 'establecer', applied: 'aplicado'},
                bodyMerchant: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} comercio «${value}»` : `comercio «${value}»`),
                bodyMerchantValueOnly: ({value}: {value: string}) => `«${value}»`,
                bodyMerchantChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} del comerciante de '${oldValue}' a '${newValue}'` : `comercio de '${oldValue}' a '${newValue}'`,
                bodySpendCategory: ({adjective, value}: {adjective: string; value: string}) =>
                    adjective !== '' ? `Categoría de gasto ${adjective} «${value}»` : `categoría de gasto «${value}»`,
                bodySpendCategoryValueOnly: ({value}: {value: string}) => `«${value}»`,
                bodySpendCategoryChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `Categoría de gasto ${adjective} de '${oldValue}' a '${newValue}'` : `categoría de gasto de '${oldValue}' a '${newValue}'`,
                bodyMaxAmount: 'importe máximo',
                bodyMaxAmountSet: ({value}: {value: string}) => `importe máximo hasta ${value}`,
                bodyMaxAmountChange: ({oldValue, newValue}: {oldValue: string; newValue: string}) => `importe máximo de ${oldValue} a ${newValue}`,
                bodyAppliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'regla de gasto para 1 tarjeta adicional',
                    other: `regla de gasto para ${count} tarjetas adicionales`,
                }),
                bodyRemovedFromCards: ({cards}: {cards: string}) => `regla de gasto de ${cards}`,
                composeOnCards: ({content, cards}: {content: string; cards: string}) => `${content} en ${cards}`,
                composeFromCards: ({content, cards}: {content: string; cards: string}) => `${content} de ${cards}`,
                bodyCurrency: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `Moneda ${adjective} «${value}»` : `moneda «${value}»`),
                bodyCurrencyValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyCurrencyChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} divisa de «${oldValue}» a «${newValue}»` : `moneda de '${oldValue}' a '${newValue}'`,
                bodyCurrencyRestriction: 'la restricción de divisa',
            },
            allowedCurrencyFilters: ({currencies}: {currencies: string}) => `monedas ${currencies}`,
            blockedCurrencyFilters: ({currencies}: {currencies: string}) => `monedas que no están en ${currencies}`,
        },
        preventSelfApproval: (oldValue, newValue) =>
            `actualizó "Evitar la autoaprobación" a "${newValue === 'true' ? 'Habilitada' : 'Deshabilitada'}" (previamente "${oldValue === 'true' ? 'Habilitada' : 'Deshabilitada'}")`,
        setReceiptRequiredAmount: (newValue) => `estableció el importe requerido del recibo en "${newValue}"`,
        changedReceiptRequiredAmount: (oldValue, newValue) => `cambió el importe requerido del recibo a "${newValue}" (antes "${oldValue}")`,
        removedReceiptRequiredAmount: (oldValue) => `eliminó el importe requerido del recibo (antes "${oldValue}")`,
        setItemizedReceiptRequiredAmount: (newValue) => `estableció el importe requerido del recibo detallado en "${newValue}"`,
        changedItemizedReceiptRequiredAmount: (oldValue, newValue) => `cambió el importe requerido del recibo detallado a "${newValue}" (antes "${oldValue}")`,
        removedItemizedReceiptRequiredAmount: (oldValue) => `eliminó el importe requerido del recibo detallado (antes "${oldValue}")`,
        setMaxExpenseAmount: (newValue) => `estableció el importe máximo del gasto en "${newValue}"`,
        changedMaxExpenseAmount: (oldValue, newValue) => `cambió el importe máximo del gasto a "${newValue}" (antes "${oldValue}")`,
        removedMaxExpenseAmount: (oldValue) => `eliminó el importe máximo del gasto (antes "${oldValue}")`,
        setMaxExpenseAge: (newValue) => `estableció la antigüedad máxima del gasto en "${newValue}" días`,
        changedMaxExpenseAge: (oldValue, newValue) => `cambió la antigüedad máxima del gasto a "${newValue}" días (antes "${oldValue}")`,
        removedMaxExpenseAge: (oldValue) => `eliminó la antigüedad máxima del gasto (anteriormente "${oldValue}" días)`,
        updateDefaultBillable: (oldValue, newValue) => `actualizó "Volver a facturar gastos a clientes" a "${newValue}" (previamente "${oldValue}")`,
        updateDefaultReimbursable: (oldValue, newValue) => `actualizó "Valor predeterminado para gastos en efectivo" a "${newValue}" (previamente "${oldValue}")`,
        updateSecondSemiMonthlyOffset: (oldValue, newValue) => {
            if (!oldValue) {
                return `establecer la segunda fecha de envío del informe semimensual a "${newValue}"`;
            }
            return `actualizar la segunda fecha de envío del informe semimensual a "${newValue}" (previamente "${oldValue}")`;
        },
        updateMonthlyOffset: (oldValue, newValue) => {
            if (!oldValue) {
                return `establecer la fecha de envío del informe mensual a "${newValue}"`;
            }
            return `actualizar la fecha de envío del informe mensual a "${newValue}" (previamente "${oldValue}")`;
        },
        updateDefaultTitleEnforced: (value) => `cambió "Requerir título predeterminado de informe" a ${value ? 'activado' : 'desactivado'}`,
        changedCustomReportNameFormula: (oldValue, newValue) => `cambió la fórmula personalizado del nombre del informe a "${newValue}" (anteriormente "${oldValue}")`,
        updateWorkspaceDescription: (newDescription, oldDescription) =>
            !oldDescription
                ? `estableció la descripción de este espacio de trabajo como "${newDescription}"`
                : `actualizó la descripción de este espacio de trabajo a "${newDescription}" (previamente "${oldDescription}")`,
        renamedWorkspaceNameAction: (oldName, newName) => `actualizó el nombre de este espacio de trabajo a "${newName}" (previamente "${oldName}")`,
        removedFromApprovalWorkflow: ({submittersNames}: {submittersNames: string[]}) => {
            let joinedNames = '';
            if (submittersNames.length === 1) {
                joinedNames = submittersNames.at(0) ?? '';
            } else if (submittersNames.length === 2) {
                joinedNames = submittersNames.join(' y ');
            } else if (submittersNames.length > 2) {
                joinedNames = `${submittersNames.slice(0, submittersNames.length - 1).join(', ')} y ${submittersNames.at(-1)}`;
            }
            return {
                one: `te eliminó del flujo de trabajo de aprobaciones y del chat de gastos de ${joinedNames}. Los informes enviados anteriormente seguirán estando disponibles para su aprobación en tu bandeja de entrada.`,
                other: `te eliminó de los flujos de trabajo de aprobaciones y de los chats de gastos de ${joinedNames}. Los informes enviados anteriormente seguirán estando disponibles para su aprobación en tu bandeja de entrada.`,
            };
        },
        demotedFromWorkspace: (policyName, oldRole, newRole) => `cambió tu rol en ${policyName} de ${oldRole} a ${newRole}. Te eliminamos de todos los chats de gastos, excepto el suyo.`,
        updatedWorkspaceCurrencyAction: (oldCurrency, newCurrency) => `actualizó la moneda predeterminada a ${newCurrency} (previamente ${oldCurrency})`,
        updatedWorkspaceFrequencyAction: (oldFrequency, newFrequency) => `actualizó la frecuencia de generación automática de informes a "${newFrequency}" (previamente "${oldFrequency}")`,
        updateApprovalMode: (newValue, oldValue) => `actualizó el modo de aprobación a "${newValue}" (previamente "${oldValue}")`,
        archivedWorkspace: 'archivó este espacio de trabajo',
        unarchivedWorkspace: 'desarchivó este espacio de trabajo',
        upgradedWorkspace: 'mejoró este espacio de trabajo al plan Controlar',
        forcedCorporateUpgrade: `Este espacio de trabajo ha sido actualizado al plan Control. Haz clic <a href="${CONST.COLLECT_UPGRADE_HELP_URL}">aquí</a> para obtener más información.`,
        downgradedWorkspace: 'bajó de categoría este espacio de trabajo al plan Recopilar',
        updatedAuditRate: (oldAuditRate, newAuditRate) =>
            `cambió la tasa de informes enviados aleatoriamente para aprobación manual a ${Math.round(newAuditRate * 100)}% (previamente ${Math.round(oldAuditRate * 100)}%)`,
        changedReimburser: (newReimburser, previousReimburser) =>
            previousReimburser ? `cambió el pagador autorizado a "${newReimburser}" (previamente "${previousReimburser}")` : `cambió el pagador autorizado a "${newReimburser}"`,
        updateReimbursementEnabled: (enabled) => `${enabled ? 'habilitó' : 'deshabilitó'} los reembolsos`,
        updatedManualApprovalThreshold: (oldLimit, newLimit) => `cambió el límite de aprobación manual para todos los gastos a ${newLimit} (previamente ${oldLimit})`,
        addBudget: (frequency, entityName, entityType, shared, individual, notificationThreshold) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? ` con umbral de notificación de "${notificationThreshold}%"` : '';
            let entityLabel = entityType;
            if (entityType === 'category') {
                entityLabel = 'la categoría';
            } else if (entityType === 'tag') {
                entityLabel = 'la etiqueta';
            }
            if (typeof shared !== 'undefined' && typeof individual !== 'undefined') {
                return `añadió presupuesto ${frequency} individual de "${individual}" y presupuesto ${frequency} compartido de "${shared}"${thresholdSuffix} a ${entityLabel} "${entityName}"`;
            }
            if (typeof individual !== 'undefined') {
                return `añadió presupuesto ${frequency} individual de "${individual}"${thresholdSuffix} a ${entityLabel} "${entityName}"`;
            }
            return `añadió presupuesto ${frequency} compartido de "${shared}"${thresholdSuffix} a ${entityLabel} "${entityName}"`;
        },
        updateBudget: (entityType, entityName, oldFrequency, newFrequency, oldIndividual, newIndividual, oldShared, newShared, oldNotificationThreshold, newNotificationThreshold) => {
            const frequencyChanged = !!(newFrequency && oldFrequency !== newFrequency);
            const sharedChanged = !!(newShared && oldShared !== newShared);
            const individualChanged = !!(newIndividual && oldIndividual !== newIndividual);
            const thresholdChanged = typeof newNotificationThreshold === 'number' && oldNotificationThreshold !== newNotificationThreshold;
            const changesList: string[] = [];
            if (frequencyChanged) {
                changesList.push(`cambió la frecuencia del presupuesto a "${newFrequency}" (antes "${oldFrequency}")`);
            }
            if (sharedChanged) {
                changesList.push(`cambió el presupuesto compartido total del espacio de trabajo a "${newShared}" (antes "${oldShared}")`);
            }
            if (individualChanged) {
                changesList.push(`cambió el presupuesto individual a "${newIndividual}" (antes "${oldIndividual}")`);
            }
            if (thresholdChanged) {
                changesList.push(`cambió el umbral de notificación a "${newNotificationThreshold}%" (antes "${oldNotificationThreshold}%")`);
            }
            if (!frequencyChanged && !sharedChanged && !individualChanged && !thresholdChanged) {
                return `actualizó el presupuesto para ${entityType} "${entityName}"`;
            }
            if (changesList.length === 1) {
                let entityLabel = entityType;
                if (entityType === 'category') {
                    entityLabel = 'la categoría';
                } else if (entityType === 'tag') {
                    entityLabel = 'la etiqueta';
                }
                if (frequencyChanged) {
                    return `cambió la frecuencia del presupuesto para ${entityLabel} "${entityName}" a "${newFrequency}" (antes "${oldFrequency}")`;
                }
                if (sharedChanged) {
                    return `cambió el presupuesto compartido total para ${entityLabel} "${entityName}" a "${newShared}" (antes "${oldShared}")`;
                }
                if (individualChanged) {
                    return `cambió el presupuesto individual para ${entityLabel} "${entityName}" a "${newIndividual}" (antes "${oldIndividual}")`;
                }
                return `cambió el umbral de notificación para ${entityLabel} "${entityName}" a "${newNotificationThreshold}%" (antes "${oldNotificationThreshold}%")`;
            }
            let entityLabel = entityType;
            if (entityType === 'category') {
                entityLabel = 'la categoría';
            } else if (entityType === 'tag') {
                entityLabel = 'la etiqueta';
            }
            return `actualizó el presupuesto para ${entityLabel} "${entityName}": ${changesList.join('; ')}`;
        },
        deleteBudget: (entityType, entityName, frequency, individual, shared, notificationThreshold) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? ` con umbral de notificación de "${notificationThreshold}%"` : '';
            let entityLabel = entityType;
            if (entityType === 'category') {
                entityLabel = 'la categoría';
            } else if (entityType === 'tag') {
                entityLabel = 'la etiqueta';
            }
            if (shared && individual) {
                return `eliminó el presupuesto ${frequency} compartido de "${shared}" y el presupuesto individual de "${individual}"${thresholdSuffix} de ${entityLabel} "${entityName}"`;
            }
            if (shared) {
                return `eliminó el presupuesto ${frequency} compartido de "${shared}"${thresholdSuffix} de ${entityLabel} "${entityName}"`;
            }
            if (individual) {
                return `eliminó el presupuesto ${frequency} individual de "${individual}"${thresholdSuffix} de ${entityLabel} "${entityName}"`;
            }
            return `eliminó el presupuesto de ${entityLabel} "${entityName}"`;
        },
        updatedTimeEnabled: (enabled) => `${enabled ? 'habilitó' : 'deshabilitó'} el seguimiento de tiempo`,
        updatedTimeRate: (newRate, oldRate) => `cambió la tarifa por hora a "${newRate}" (anteriormente "${oldRate}")`,
        addedProhibitedExpense: ({prohibitedExpense}) => `añadió "${prohibitedExpense}" a los gastos prohibidos`,
        removedProhibitedExpense: ({prohibitedExpense}) => `eliminó "${prohibitedExpense}" de los gastos prohibidos`,
        officeLocation: {
            added: ({name, address}: {name: string; address: string}) => `añadió la ubicación de la oficina «${name}» (${address})`,
            renamed: ({oldName, newName}: {oldName: string; newName: string}) => `cambió el nombre de la ubicación de la oficina de "${oldName}" a "${newName}"`,
            changedAddress: ({name, newAddress, oldAddress}: {name: string; newAddress: string; oldAddress: string}) =>
                `cambió la dirección de la oficina "${name}" a "${newAddress}" (previamente "${oldAddress}")`,
            setAsPrimary: ({name}: {name: string}) => `establecer la ubicación de la oficina «${name}» como principal`,
            setCompanyAddressAsPrimary: 'establecer la dirección de la empresa como principal',
            removed: ({name}: {name: string}) => `eliminó la ubicación de la oficina «${name}»`,
            changedMemberOfficeLocation: ({displayName, officeLocation, previousOfficeLocation}: {displayName: string; officeLocation: string; previousOfficeLocation: string}) =>
                `cambió la ubicación de la oficina de ${displayName} a ${officeLocation} (previamente ${previousOfficeLocation})`,
            quotedName: ({name}: {name: string}) => `"${name}"`,
            companyAddress: 'la dirección de la empresa',
            primaryOffice: 'la oficina principal',
        },
        workArrangement: {
            set: ({arrangement}: {arrangement: string}) => `establecer la modalidad de trabajo predeterminada en ${arrangement}`,
            changed: ({arrangement, previousArrangement}: {arrangement: string; previousArrangement: string}) =>
                `cambió la modalidad de trabajo predeterminada a ${arrangement} (previamente ${previousArrangement})`,
        },
        commuterExclusions: {
            changedToFixedDistance: ({previousMethod}: {previousMethod: string}) => `cambió “excluir desplazamientos” a una distancia fija por solicitud (previamente ${previousMethod})`,
            changedToHomeAndOffice: ({previousMethod}: {previousMethod: string}) => `cambió la exclusión de desplazamientos para calcular por casa y oficina (previamente ${previousMethod})`,
            previousMethod: {disabled: 'no excluyas los desplazamientos al trabajo', fixedDistance: 'distancia fija por reclamación', homeAndOffice: 'casa y oficina'},
            setFixedDistance: ({formattedDistance}: {formattedDistance: string}) => `establecer exclusión de distancia fija en ${formattedDistance} por reclamación`,
            changedFixedDistance: ({formattedOldDistance, formattedNewDistance}: {formattedOldDistance: string; formattedNewDistance: string}) =>
                `cambió la exclusión de distancia fija a ${formattedNewDistance} por reclamación (previamente ${formattedOldDistance})`,
            disabled: 'se deshabilitó la exclusión de los desplazamientos al trabajo para las tarifas por distancia',
        },
        updatedReimbursementChoice: (newReimbursementChoice, oldReimbursementChoice) =>
            `cambió el método de reembolso a "${newReimbursementChoice}" (previamente "${oldReimbursementChoice}")`,
        setAutoJoin: (enabled) => `${enabled ? 'habilitó' : 'deshabilitó'} la aprobación previa de solicitudes para unirse al espacio de trabajo`,
        updatedDefaultTitle: (newDefaultTitle, oldDefaultTitle) => `cambió la fórmula personalizada del nombre del informe a "${newDefaultTitle}" (previamente "${oldDefaultTitle}")`,
        updatedOwnership: (oldOwnerEmail, oldOwnerName, policyName) => `asumió la propiedad del espacio de trabajo ${policyName} de ${oldOwnerName} (${oldOwnerEmail})`,
        updatedIndividualBudgetNotification: (
            budgetAmount,
            budgetFrequency,
            budgetName,
            budgetTypeForNotificationMessage,
            thresholdPercentage,
            totalSpend,
            unsubmittedSpend,
            awaitingApprovalSpend,
            approvedReimbursedClosedSpend,
            summaryLink?,
            userEmail?,
        ) =>
            `¡Atención! Este espacio de trabajo tiene un presupuesto ${budgetFrequency} ${budgetTypeForNotificationMessage} de "${budgetAmount}" para la categoría "${budgetName}". ${userEmail} está actualmente en ${approvedReimbursedClosedSpend}, lo que supera el ${thresholdPercentage}% del presupuesto. También hay ${awaitingApprovalSpend} en espera de aprobación y ${unsubmittedSpend} que aún no se ha enviado, para un total de ${totalSpend}.${summaryLink ? ` <a href="${summaryLink}">Aquí hay un informe</a> con todos esos gastos para tus registros.` : ''}`,
        updatedSharedBudgetNotification: (
            budgetAmount,
            budgetFrequency,
            budgetName,
            budgetTypeForNotificationMessage,
            summaryLink,
            thresholdPercentage,
            totalSpend,
            unsubmittedSpend,
            awaitingApprovalSpend,
            approvedReimbursedClosedSpend,
        ) =>
            `¡Atención! Este espacio de trabajo tiene un presupuesto ${budgetFrequency} ${budgetTypeForNotificationMessage} de "${budgetAmount}" para la categoría "${budgetName}". Actualmente estás en ${approvedReimbursedClosedSpend}, lo que supera el ${thresholdPercentage}% del presupuesto. También hay ${awaitingApprovalSpend} en espera de aprobación y ${unsubmittedSpend} que aún no se ha enviado, para un total de ${totalSpend}.${summaryLink ? ` <a href="${summaryLink}">Aquí hay un informe</a> con todos esos gastos para tus registros.` : ''}`,
        updatedFeatureEnabled: ({enabled, featureName}: {enabled: boolean; featureName: string}) => {
            switch (featureName) {
                case 'categories':
                    return `${enabled ? 'habilitado' : 'desactivado'} categorías`;
                case 'tags':
                    return `${enabled ? 'habilitado' : 'desactivado'} etiquetas`;
                case 'workflows':
                    return `Flujos de trabajo de ${enabled ? 'habilitado' : 'desactivado'}`;
                case 'distance rates':
                    return `Tarifas de distancia ${enabled ? 'habilitado' : 'desactivado'}`;
                case 'accounting':
                    return `contabilidad ${enabled ? 'habilitado' : 'desactivado'}`;
                case 'Expensify Cards':
                    return `${enabled ? 'habilitado' : 'desactivado'} Tarjetas Expensify`;
                case 'travel invoicing':
                    return `${enabled ? 'habilitado' : 'desactivado'} Facturación consolidada de viajes`;
                case 'company cards':
                    return `tarjetas de empresa ${enabled ? 'habilitado' : 'desactivado'}`;
                case 'invoicing':
                    return `${enabled ? 'habilitado' : 'desactivado'} facturación`;
                case 'per diem':
                    return `${enabled ? 'habilitado' : 'desactivado'} per diem`;
                case 'receipt partners':
                    return `${enabled ? 'habilitado' : 'desactivado'} socios de recibos`;
                case 'rules':
                    return `Reglas de ${enabled ? 'habilitado' : 'desactivado'}`;
                case 'tax tracking':
                    return `Seguimiento de impuestos ${enabled ? 'habilitado' : 'desactivado'}`;
                case 'require GPS or map entry for distance rates':
                    return `${enabled ? 'activado' : 'desactivado'} requiere GPS o introducción en el mapa para las tasas de distancia`;
                default:
                    return `${enabled ? 'habilitado' : 'desactivado'} ${featureName}`;
            }
        },
        updatedAttendeeTracking: ({enabled}: {enabled: boolean}) => `${enabled ? 'habilitó' : 'deshabilitó'} el seguimiento de asistentes`,
        updatedRequireCompanyCards: ({enabled}: {enabled: boolean}) => `${enabled ? 'habilitó' : 'deshabilitó'} el requisito de compras con tarjeta de la empresa`,
        updatedAutoPayApprovedReports: ({enabled}: {enabled: boolean}) => `${enabled ? 'habilitó' : 'deshabilitó'} el autopago de informes aprobados`,
        setAutoPayApprovedReportsLimit: ({newLimit}: {newLimit: string}) => `estableció el umbral de autopago de informes aprobados en "${newLimit}"`,
        updatedAutoPayApprovedReportsLimit: ({oldLimit, newLimit}: {oldLimit: string; newLimit: string}) =>
            `cambió el umbral de autopago de informes aprobados a "${newLimit}" (previamente "${oldLimit}")`,
        removedAutoPayApprovedReportsLimit: 'eliminó el umbral de autopago de informes aprobados',
        updatedCategoryTaxRate: ({categoryName, oldTax, newTax}: {categoryName: string; oldTax: string; newTax: string}) =>
            `cambió la tasa de impuesto predeterminada de la categoría "${categoryName}" a "${newTax}" (previamente "${oldTax}")`,
        updatedMccGroupCategory: ({mccGroupName, oldCategory, newCategory}: {mccGroupName: string; oldCategory: string; newCategory: string}) =>
            `cambió la categoría de gasto predeterminada para "${mccGroupName}" a "${newCategory}" (previamente "${oldCategory}")`,
        changedDefaultApprover: ({newApprover, previousApprover}: {newApprover: string; previousApprover?: string}) =>
            previousApprover ? `cambió el aprobador predeterminado a ${newApprover} (anteriormente ${previousApprover})` : `cambió el aprobador predeterminado a ${newApprover}`,
        changedSubmitsToApprover: ({
            members,
            approver,
            previousApprover,
            wasDefaultApprover,
        }: {
            members: string;
            approver: string;
            previousApprover?: string;
            wasDefaultApprover?: boolean;
        }) => {
            let text = `cambió el flujo de aprobación para ${members} para enviar informes a ${approver}`;
            if (wasDefaultApprover && previousApprover) {
                text += ` (aprobador predeterminado anterior: ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += ' (anteriormente aprobador predeterminado)';
            } else if (previousApprover) {
                text += ` (anteriormente ${previousApprover})`;
            }
            return text;
        },
        changedSubmitsToDefault: ({
            members,
            approver,
            previousApprover,
            wasDefaultApprover,
        }: {
            members: string;
            approver?: string;
            previousApprover?: string;
            wasDefaultApprover?: boolean;
        }) => {
            let text = approver
                ? `cambió el flujo de aprobación para ${members} para enviar informes al aprobador predeterminado ${approver}`
                : `cambió el flujo de aprobación para ${members} para enviar informes al aprobador predeterminado`;
            if (wasDefaultApprover && previousApprover) {
                text += ` (aprobador predeterminado anterior: ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += ' (anteriormente aprobador predeterminado)';
            } else if (previousApprover) {
                text += ` (anteriormente ${previousApprover})`;
            }
            return text;
        },
        changedForwardsTo: ({approver, forwardsTo, previousForwardsTo}: {approver: string; forwardsTo: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `cambió el flujo de aprobación para ${approver} para reenviar informes aprobados a ${forwardsTo} (anteriormente reenviados a ${previousForwardsTo})`
                : `cambió el flujo de aprobación para ${approver} para reenviar informes aprobados a ${forwardsTo} (anteriormente informes aprobados finales)`,
        removedForwardsTo: ({approver, previousForwardsTo}: {approver: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `cambió el flujo de aprobación para ${approver} para dejar de reenviar informes aprobados (anteriormente reenviados a ${previousForwardsTo})`
                : `cambió el flujo de aprobación para ${approver} para dejar de reenviar informes aprobados`,
        updateCustomTaxName: (oldName, newName) => `cambió el nombre del impuesto personalizado a "${newName}" (antes "${oldName}")`,
        updateCurrencyDefaultTax: (oldName, newName) => `cambió la tasa impositiva predeterminada de la moneda del espacio de trabajo a "${newName}" (anteriormente "${oldName}")`,
        updateForeignCurrencyDefaultTax: (oldName, newName) => `cambió la tasa impositiva predeterminada de la moneda extranjera a "${newName}" (anteriormente "${oldName}")`,
        changedInvoiceCompanyName: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `cambió el nombre de la empresa de la factura a "${newValue}" (previamente "${oldValue}")` : `estableció el nombre de la empresa de la factura como "${newValue}"`,
        changedInvoiceCompanyWebsite: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue
                ? `cambió el sitio web de la empresa de la factura a "${newValue}" (previamente "${oldValue}")`
                : `estableció el sitio web de la empresa de la factura como "${newValue}"`,
        addTax: (taxName) => `añadió el impuesto "${taxName}"`,
        deleteTax: (taxName) => `eliminó el impuesto "${taxName}"`,
        updateTax: (oldValue, taxName, updatedField, newValue) => {
            if (!updatedField) {
                return '';
            }
            switch (updatedField) {
                case 'name': {
                    return `cambió el nombre del impuesto de "${oldValue}" a "${newValue}"`;
                }
                case 'code': {
                    return `cambió el código del impuesto "${taxName}" de "${oldValue}" a "${newValue}"`;
                }
                case 'rate': {
                    return `cambió la tasa del impuesto "${taxName}" de "${oldValue}" a "${newValue}"`;
                }
                case 'enabled': {
                    return `${oldValue ? 'deshabilitó' : 'habilitó'} el impuesto "${taxName}"`;
                }
                default: {
                    return '';
                }
            }
        },
        addCustomUnitRateWithAmount: (rateName: string, rateValue: string) => `añadió la tasa «${rateName}» de ${rateValue}`,
        addCustomUnitRateWithAmountAndStartDate: (rateName: string, rateValue: string, startDate: string) => `añadió la tasa "${rateName}" de ${rateValue}, válida desde ${startDate}`,
        addCustomUnitRateWithAmountAndEndDate: (rateName: string, rateValue: string, endDate: string) => `añadió la tasa "${rateName}" de ${rateValue}, válida hasta ${endDate}`,
        addCustomUnitRateWithAmountAndDates: (rateName: string, rateValue: string, startDate: string, endDate: string) =>
            `añadió la tasa "${rateName}" de ${rateValue}, válida del ${startDate} al ${endDate}`,
        addCustomUnitRateTaxReclaimableSuffix: (taxReclaimableAmount: string, taxRateName: string) => `, con ${taxReclaimableAmount} de impuesto recuperable en "${taxRateName}"`,
        updatedCustomUnitRateDateRange: (rateName: string, newDateRange: string, oldDateRange: string) =>
            `actualizó la tasa de distancia «${rateName}» para aplicar ${newDateRange} (previamente ${oldDateRange})`,
        customUnitRateDateRangeStartToEnd: (startDate: string, endDate: string) => `${startDate} - ${endDate}`,
        customUnitRateDateRangeFrom: (date: string) => `desde ${date}`,
        customUnitRateDateRangeUntilEnd: (date: string) => `hasta ${date}`,
        customUnitRateDateRangeAllDates: () => `para todas las fechas`,
        updatedMemberDisplayName: (newName: string, oldName: string, editProfileURL: string) =>
            `actualizó tu nombre para mostrar a ${newName} (previamente «${oldName}»). <a href="${editProfileURL}">Editar en tu perfil</a>`,
        policyCopy: {
            overview: (sourcePolicyName: string, sourcePolicyURL: string) => `copió la descripción general de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            currency: (sourcePolicyName: string, sourcePolicyURL: string) => `copió la divisa de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            employees: (sourcePolicyName: string, sourcePolicyURL: string) => `copió miembros de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            reportFields: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `se copió 1 campo de informe desde <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copió ${count} campos de informe de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            accounting: (sourcePolicyName: string, sourcePolicyURL: string) => `copió la configuración de contabilidad de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            receiptPartners: (sourcePolicyName: string, sourcePolicyURL: string) => `copió la configuración de socios de recibos de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            hr: (sourcePolicyName: string, sourcePolicyURL: string) => `copió la configuración de RR. HH. de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            categories: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copió 1 categoría de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copió ${count} categorías de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            tags: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `se copió 1 etiqueta de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copió ${count} etiquetas de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            taxes: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `se copió 1 tasa de impuestos de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copió ${count} tasas de impuestos de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            timeTracking: (sourcePolicyName: string, sourcePolicyURL: string) => `copió la configuración de registro de tiempo de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            workflows: (sourcePolicyName: string, sourcePolicyURL: string) => `copió los flujos de trabajo de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            rules: (sourcePolicyName: string, sourcePolicyURL: string) => `reglas copiadas de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            codingRules: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copió 1 regla de comercio de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copió ${count} reglas de comercio de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            distanceRates: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `se copió 1 tarifa de distancia de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copió ${count} tarifas por distancia de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            perDiem: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copió 1 Per diem Tasa de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copió ${count} tasas de per diem de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            invoices: (sourcePolicyName: string, sourcePolicyURL: string) => `copió la configuración de facturas de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            travel: (sourcePolicyName: string, sourcePolicyURL: string) => `copió la configuración de viaje de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
        },
        updatedAutoCategorizeNewExpenses: ({enabled}: {enabled: boolean}) => `${enabled ? 'habilitado' : 'deshabilitado'} la categorización automática de gastos nuevos`,
        updatedRequiresCategory: ({enabled}: {enabled: boolean}) => `${enabled ? 'habilitado' : 'deshabilitado'} el requisito de categorización de gastos`,
        updatedRequiresTag: ({enabled}: {enabled: boolean}) => `${enabled ? 'habilitado' : 'deshabilitado'} el requisito de etiquetado de gastos`,
        updatedCurrencyConversionFee: ({preferenceLabel}: {preferenceLabel: string}) => `actualizó el ajuste de la comisión por conversión de moneda a «${preferenceLabel}»`,
        updateAreAttendeesRequired: (categoryName: string, newValue: boolean) => {
            return `cambió los asistentes de la categoría «${categoryName}» a ${newValue ? 'obligatorio' : 'no es obligatorio'} (previamente ${newValue ? 'no es obligatorio' : 'obligatorio'})`;
        },
        updatedAutoHarvesting: (enabled: boolean) => `${enabled ? 'habilitado' : 'desactivado'} envíos`,
        changedOverLimitForwardsTo: ({
            member,
            approver,
            limit,
            previousApprover,
            previousLimit,
        }: {
            member: string;
            approver: string;
            limit: string;
            previousApprover?: string;
            previousLimit?: string;
        }) => {
            let text = previousApprover
                ? `cambió el flujo de aprobación para ${member} para reenviar los informes superiores a ${limit} a ${approver}`
                : `establecer el flujo de aprobación para ${member} para reenviar los informes superiores a ${limit} a ${approver}`;
            if (previousApprover && previousLimit) {
                text += ` (previamente envió informes superiores a ${previousLimit} a ${previousApprover})`;
            } else if (previousApprover) {
                text += ` (previamente reenviado a ${previousApprover})`;
            }
            return text;
        },
        removedOverLimitForwardsTo: ({member, previousApprover, previousLimit}: {member: string; previousApprover?: string; previousLimit: string}) =>
            previousApprover
                ? `cambió el flujo de aprobación para ${member} para dejar de reenviar informes superiores a ${previousLimit} (anteriormente se reenviaban a ${previousApprover})`
                : `cambió el flujo de aprobación para ${member} para dejar de reenviar informes por encima de ${previousLimit}`,
        changedApprovalLimit: ({member, limit, previousLimit}: {member: string; limit: string; previousLimit: string}) =>
            `cambió el flujo de aprobación para ${member} para reenviar los informes superiores a ${limit} (previamente ${previousLimit})`,
        updatedMemberTravelAccess: ({displayName, canUseTravel}: {displayName: string; canUseTravel: boolean}) =>
            canUseTravel ? `activó la reserva de viajes para ${displayName}` : `desactivó la reserva de viajes para ${displayName}`,
        updatedMemberWorkArrangement: ({displayName, newArrangement, oldArrangement}: {displayName: string; newArrangement: string; oldArrangement: string}) =>
            `cambió el acuerdo de trabajo de ${displayName} a ${newArrangement} (previamente ${oldArrangement})`,
        updatedDefaultWorkArrangement: ({newArrangement, oldArrangement}: {newArrangement: string; oldArrangement: string}) =>
            `cambió la modalidad de trabajo predeterminada a ${newArrangement} (previamente ${oldArrangement})`,
        updateRulesDocument: (isReplacement: boolean, overviewURL?: string) => {
            const message = isReplacement ? 'reemplazó el documento de la política de gastos' : 'añadió un documento de política de gastos';
            return overviewURL ? `${message} en <a href="${overviewURL}">Espacio de trabajo &gt; Resumen</a>` : message;
        },
        preventPayoutNonReimbursableReports: (oldValue: string, newValue: string) =>
            `actualizó "Impedir marcar los informes no reembolsables como pagados" a "${newValue === 'true' ? 'Habilitado' : 'Deshabilitado'}" (previamente "${oldValue === 'true' ? 'Habilitado' : 'Deshabilitado'}")`,
        addedExpensifyCardFeed: (feedName: string) => `añadió el feed de Tarjeta Expensify "${feedName}"`,
        updateWorkspaceTimezone: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `establece la zona horaria del espacio de trabajo en «${newValue}»`;
            }
            return `actualizó la zona horaria del espacio de trabajo a «${newValue}» (previamente «${oldValue}»)`;
        },
    },
    roomMembersPage: {
        memberNotFound: 'Miembro no encontrado.',
        useInviteButton: 'Para invitar a un nuevo miembro al chat, por favor, utiliza el botón invitar que está más arriba.',
        notAuthorized: `No tienes acceso a esta página. Si estás intentando unirte a esta sala, pide a un miembro de la sala que te añada. ¿Necesitas algo más? Comunícate con ${CONST.EMAIL.CONCIERGE}`,
        roomArchived: `Parece que esta sala ha sido archivada. Si tienes preguntas, comunícate con ${CONST.EMAIL.CONCIERGE}.`,
        removeMembersPrompt: ({memberName}) => ({
            one: `¿Estás seguro de que quieres eliminar ${memberName} de la sala de chat?`,
            other: '¿Estás seguro de que quieres eliminar a los miembros seleccionados de la sala de chat?',
        }),
        error: {
            genericAdd: 'Hubo un problema al añadir este miembro a la sala de chat',
        },
    },
    newTaskPage: {
        assignTask: 'Asignar tarea',
        assignMe: 'Asignar a mí mismo',
        confirmTask: 'Confirmar tarea',
        confirmError: 'Por favor, introduce un título y selecciona un destino de tarea',
        descriptionOptional: 'Descripción (opcional)',
        pleaseEnterTaskName: 'Por favor, introduce un título',
        pleaseEnterTaskDestination: 'Por favor, selecciona dónde deseas compartir esta tarea',
    },
    task: {
        task: 'Tarea',
        title: 'Título',
        description: 'Descripción',
        assignee: 'Miembro asignado',
        completed: 'Completada',
        action: 'Completar',
        messages: {
            created: (title) => `tarea para ${title}`,
            completed: 'marcada como completa',
            canceled: 'tarea eliminada',
            reopened: 'marcada como incompleta',
            error: 'No tiene permiso para realizar la acción solicitada',
        },
        markAsComplete: 'Marcar como completada',
        markAsIncomplete: 'Marcar como incompleta',
        assigneeError: 'Se ha producido un error al asignar esta tarea. Por favor, inténtalo con otro miembro.',
        genericCreateTaskFailureMessage: 'Error inesperado al crear la tarea. Por favor, inténtalo más tarde.',
        deleteTask: 'Eliminar tarea',
        deleteConfirmation: '¿Estás seguro de que quieres eliminar esta tarea?',
    },
    supportTicket: {
        title: ({date, customer, supportRep}: {date: string; customer: string; supportRep: string}) => `Ticket de soporte, ${date}: ${customer} y ${supportRep}`,
        description: ({supportRep}: {supportRep: string}) =>
            `Hola, soy ${supportRep} y trabajaré contigo hasta que esto quede completamente resuelto. Si ya has compartido detalles con nosotros, los revisaré antes de responder para que no tengas que repetirte. Si se trata de un problema nuevo, dime con qué necesitas ayuda.`,
        checkboxTooltip: 'Tu representante de soporte marcará esto cuando se haya resuelto.',
        genericCreateSupportTicketFailureMessage: 'No hemos podido crear este ticket de soporte. Por favor, descarta este error e inténtalo de nuevo.',
        noSupportRepAvailable: 'No hay representantes de soporte disponibles en este momento. Aún puedes enviar un mensaje a Concierge para obtener ayuda.',
        fallbackTitle: 'Ticket de soporte',
        resolved: 'Este ticket de soporte está resuelto.',
        surveyPrompt: '¿Cómo fue tu experiencia con el soporte?',
        great: 'Excelente',
        poor: 'Mala',
        reopenTicket: 'Reabrir ticket',
    },
    statementPage: {
        title: (year, monthName) => `Estado de cuenta de ${monthName} ${year}`,
    },
    keyboardShortcutsPage: {
        title: 'Atajos de teclado',
        subtitle: 'Ahorra tiempo con estos atajos de teclado:',
        shortcuts: {
            openShortcutDialog: 'Abre el cuadro de diálogo de métodos abreviados de teclado',
            markAllMessagesAsRead: 'Marcar todos los mensajes como leídos',
            escape: 'Diálogos de escape',
            search: 'Abrir diálogo de búsqueda',
            newChat: 'Nueva pantalla de chat',
            copy: 'Copiar comentario',
            openDebug: 'Abrir el diálogo de preferencias de pruebas',
            expenseReportSearch: 'Buscar informes de gastos',
            goToWorkspace: 'Ir al espacio de trabajo del informe actual',
        },
    },
    guides: {
        screenShare: 'Compartir pantalla',
        screenShareRequest: 'Expensify te está invitando a compartir la pantalla',
    },
    search: {
        trip: {
            tripName: 'Nombre del viaje',
            traveler: 'Viajero',
            status: {
                upcoming: 'Próximo',
                done: 'Finalizado',
                canceled: 'Cancelado',
                outstanding: 'Pendiente',
                rejected: 'Rechazado',
            },
        },
        tabs: {
            expenseReports: 'Informes de gastos',
            reports: 'Informes',
            myReports: 'Mis informes',
            expenses: 'Gastos',
            myExpenses: 'Mis gastos',
            submit: 'Borradores',
            approve: 'Necesita aprobación',
            pay: 'Listo para pagar',
            rejected: 'Rechazado',
            held: 'Retenido',
            accounting: 'Contabilidad',
            export: 'Pendiente de exportación',
            unapprovedCash: 'Acumulaciones de efectivo',
            unapprovedCard: 'Acumulaciones de tarjeta',
            statements: 'Extractos de tarjeta',
            reconciliation: 'Conciliación bancaria',
            insights: 'Información',
            topSpenders: 'Mayores gastadores',
            topCategories: 'Categorías principales',
            topTags: 'Etiquetas principales',
            topMerchants: 'Principales comerciantes',
            violationsBySubmitter: 'Infracciones por remitente',
            travel: 'Viajes',
            trips: 'Viajes',
            invoices: 'Facturas',
            monthEndClose: 'Cierre de fin de mes',
            exceptions: 'Excepciones',
            missingReceipt: 'Recibo faltante',
        },
        resultsAreLimited: 'Los resultados de búsqueda están limitados.',
        viewResults: 'Ver resultados',
        applyFilters: 'Aplicar filtros',
        appliedFilters: 'Filtros aplicados',
        resetFilters: 'Restablecer filtros',
        searchResults: {
            tooManyKeywords: `Tu búsqueda tiene demasiadas palabras clave. Usa ${CONST.SEARCH.MAX_KEYWORD_TOKENS} o menos e inténtalo de nuevo.`,
            unsupportedGrouping: 'Esta búsqueda no admite agrupaciones ni vistas de gráficos. Quita la agrupación y usa la vista de tabla.',
            invalidReportID: 'Introduce un ID de informe válido. Para buscar gastos sin reportar, usa status:unreported.',
            unsupportedFilter: 'El filtro "is:" no es compatible con esta búsqueda. Para buscar gastos sin reportar, usa status:unreported.',
            emptyResults: {
                title: 'No hay nada que ver aquí',
                subtitle: `Intenta ajustar tus criterios de búsqueda o crear algo con el botón +.`,
            },
            emptyExpenseResults: {
                title: 'Aún no hay gastos',
                subtitle: 'Crea un gasto o haz una prueba por Expensify para aprender más.',
                subtitleWithOnlyCreateButton: 'Usa el botón verde de abajo para crear un gasto.',
            },
            emptyReportResults: {
                title: 'Aún no hay informes',
                subtitle: 'Crea un informe o haz una prueba de Expensify para aprender más.',
                subtitleWithOnlyCreateButton: 'Usa el botón verde de abajo para crear un informe.',
            },
            emptyInvoiceResults: {
                title: 'Aún no hay facturas',
                subtitle: 'Envía una factura o haz una prueba por Expensify para aprender más.',
                subtitleWithOnlyCreateButton: 'Usa el botón verde de abajo para enviar una factura.',
                subtitleCannotSend: 'Necesitas un espacio de trabajo con Invoices habilitado para enviar facturas.',
                subtitleCannotSendWithTestDrive: 'Necesitas un espacio de trabajo con Invoices habilitado para enviar facturas. Haz una prueba por Expensify para aprender más.',
            },
            emptyTripResults: {title: 'Aún no hay viajes', subtitle: 'Reserva tu primer viaje a continuación.', buttonText: 'Reserva un viaje'},
            emptySubmitResults: {
                title: 'No hay gastos para enviar',
                subtitle: 'Todo despejado. ¡Date una vuelta de victoria!',
                buttonText: 'Crear informe',
            },
            emptyApproveResults: {
                title: 'No hay gastos para aprobar',
                subtitle: 'Cero gastos. Máxima relajación. ¡Bien hecho!',
            },
            emptyPayResults: {
                title: 'No hay gastos para pagar',
                subtitle: '¡Felicidades! Has cruzado la línea de meta.',
            },
            emptyExportResults: {
                title: 'No hay gastos para exportar',
                subtitle: 'Es hora de relajarse, buen trabajo.',
            },
            emptyStatementsResults: {
                title: 'No hay gastos para mostrar',
                subtitle: 'Sin resultados. Intenta ajustar tus filtros.',
            },
            emptyViolationSnapshotResults: {
                subtitle: (formattedDate: string) => `Las infracciones solo se registran a partir del ${formattedDate}. Intenta ajustar tus filtros de fecha.`,
            },
            emptyUnapprovedResults: {
                title: 'No hay gastos para aprobar',
                subtitle: 'Cero gastos. Máxima relajación. ¡Bien hecho!',
            },
            staleResults: {title: 'Es necesario actualizar', subtitle: 'Esta página está desactualizada, actualiza para ver lo más reciente', buttonText: 'Actualizar'},
            emptyMissingReceiptResults: {title: 'No faltan recibos', subtitle: 'Cada gasto de tarjeta borrador y pendiente tiene un recibo.'},
        },
        columns: 'Columnas',
        editColumns: 'Editar columnas',
        resetColumns: 'Restablecer columnas',
        columnMenu: {
            openMenu: ({columnName}: {columnName: string}) => `Opciones de la columna ${columnName}`,
            sortAscending: 'Ordenar ascendente',
            sortDescending: 'Ordenar descendente',
            pinLeft: 'Fijar a la izquierda',
            pinRight: 'Fijar a la derecha',
            unpin: 'Desfijar',
            hideColumn: 'Ocultar columna',
            resetColumnSizes: 'Restablecer el ancho de las columnas',
        },
        groupColumns: 'Columnas de grupo',
        expenseColumns: 'Columnas de gastos',
        display: {
            label: 'Mostrar',
            labelWithCount: ({count}: {count: number}) => (count > 0 ? `Mostrar (${count})` : 'Mostrar'),
            sortBy: 'Ordenar por',
            sortOrder: 'Orden de clasificación',
            groupBy: 'Agrupar por',
            limitResults: 'Limitar resultados',
        },
        has: 'Tiene',
        view: {label: 'Ver', table: 'Tabla', bar: 'Barra', line: 'Línea', pie: 'Circular'},
        saveView: 'Guardar vista',
        savedSearchesMenuItemTitle: 'Guardadas',
        mySavedSearch: 'Mis gastos',
        urlCopied: 'URL copiada',
        spendOverTime: 'Evolución de gastos',
        searchName: 'Nombre de la búsqueda',
        deleteSavedSearch: 'Eliminar búsqueda guardada',
        deleteSavedSearchConfirm: '¿Estás seguro de que quieres eliminar esta búsqueda?',
        groupedExpenses: 'gastos agrupados',
        bulkActions: {
            editMultiple: 'Editar múltiples',
            editMultipleTitle: 'Editar múltiples gastos',
            editFinalizedExpensesTitle: '¿Editar gastos finalizados?',
            editFinalizedExpensesConfirmation: ({count, total}: {count: number; total: number}) => ({
                one: `1 de los ${total} gastos que has seleccionado está en un informe aprobado o pagado. Estás a punto de editar un gasto finalizado. ¿Estás seguro?`,
                other: `${count} de los ${total} gastos que has seleccionado están en informes aprobados o pagados. Estás a punto de editar gastos finalizados. ¿Estás seguro?`,
            }),
            editMultipleDescription: 'Los cambios se aplicarán a todos los gastos seleccionados y sustituirán cualquier valor establecido previamente.',
            approve: 'Aprobar',
            unapprove: 'Desaprobar',
            unapproveExportedReportsWarning: ({count}: {count: number}) => ({
                one: '1 de estos informes ya se ha exportado a una integración contable. Modificarlo puede provocar discrepancias en los datos. ¿Estás seguro de que deseas cancelar su aprobación?',
                other: `${count} de estos informes ya se han exportado a una integración contable. Modificarlos puede provocar discrepancias en los datos. ¿Estás seguro de que deseas cancelar su aprobación?`,
            }),
            unapproveMayIncludeExportedReportsWarning:
                'Es posible que algunos de estos informes ya se hayan exportado a una integración contable. Modificarlos puede provocar discrepancias en los datos. ¿Estás seguro de que deseas cancelar su aprobación?',
            pay: 'Pagar',
            delete: 'Eliminar',
            hold: 'Retener',
            unhold: 'Desbloquear',
            reject: 'Rechazar',
            duplicateExpense: () => ({
                one: 'Duplicar gasto',
                other: 'Duplicar gastos',
            }),
            duplicateReport: () => ({
                one: 'Duplicar informe',
                other: 'Duplicar informes',
            }),
            undelete: 'Restaurar',
            noOptionsAvailable: 'No hay opciones disponibles para el grupo de gastos seleccionado.',
        },
        expensifyCardStatementPDF: {
            title: 'Descargar extracto',
            oneFeedAtATime: 'Selecciona liquidaciones de un solo feed de Expensify Card a la vez.',
        },
        filtersHeader: 'Filtros',
        filters: {
            requiredWithViolationFilter: 'Obligatorio con el filtro de infracciones',
            notAvailableWithViolationFilter: 'No disponible con el filtro de infracciones',
            date: {
                before: (date) => `Antes de ${date ?? ''}`,
                after: (date) => `Después de ${date ?? ''}`,
                on: (date) => `En ${date ?? ''}`,
                customDate: 'Fecha personalizada',
                customRange: 'Rango personalizado',
                presets: {
                    [CONST.SEARCH.DATE_PRESETS.NEVER]: 'Nunca',
                    [CONST.SEARCH.DATE_PRESETS.LAST_MONTH]: 'El mes pasado',
                    [CONST.SEARCH.DATE_PRESETS.THIS_MONTH]: 'Este mes',
                    [CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE]: 'Este año',
                    [CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS]: 'Últimos 12 meses',
                    [CONST.SEARCH.DATE_PRESETS.THIS_WEEK]: 'Esta semana',
                    [CONST.SEARCH.DATE_PRESETS.LAST_WEEK]: 'La semana pasada',
                    [CONST.SEARCH.DATE_PRESETS.THIS_QUARTER]: 'Este trimestre',
                    [CONST.SEARCH.DATE_PRESETS.LAST_QUARTER]: 'El trimestre pasado',
                    [CONST.SEARCH.DATE_PRESETS.THIS_YEAR]: 'Este año',
                    [CONST.SEARCH.DATE_PRESETS.LAST_YEAR]: 'El año pasado',
                    [CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS]: 'Últimos 30 días',
                    [CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS]: 'Últimos 90 días',
                    [CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS]: 'Últimos 6 meses',
                    [CONST.SEARCH.DATE_PRESETS.LAST_STATEMENT]: 'Último extracto',
                },
                customDay: 'Día personalizado',
            },
            describeSearch: {
                title: 'Describe tu búsqueda',
                description: 'Describe en un inglés sencillo qué gastos quieres ver y aplicaremos los filtros adecuados automáticamente.',
                inputLabel: 'Describe tu búsqueda',
                buttonText: 'Aplicar',
            },
            status: 'Estado',
            keyword: 'Palabra clave',
            keywords: 'Palabras clave',
            limit: 'Límite',
            limitDescription: 'Establece un límite para los resultados de tu búsqueda.',
            currency: 'Divisa',
            completed: 'Completadas',
            card: {
                expensify: 'Expensify',
                travelBilling: 'Facturación consolidada de viajes',
                individualCards: 'Tarjetas individuales',
                closedCards: 'Tarjetas cerradas',
                cardFeeds: 'Flujos de tarjetas',
                cardFeedName: ({cardFeedBankName, cardFeedLabel}) => `Todo ${cardFeedBankName}${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                cardFeedNameCSV: ({cardFeedLabel}) => `Todas las Tarjetas Importadas desde CSV${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
            },
            bankAccount: {banks: 'Cuentas bancarias', closedBankAccounts: 'Cuentas bancarias cerradas'},
            workspace: {active: 'Activo', archived: 'Archivado', selectAll: 'Seleccionar todo'},
            amount: {
                lessThan: (amount) => `Menos de ${amount ?? ''}`,
                lessThanOrEqualTo: (amount?: string) => `Menor o igual que ${amount ?? ''}`,
                greaterThan: (amount) => `Más que ${amount ?? ''}`,
                greaterThanOrEqualTo: (amount?: string) => `Mayor o igual que ${amount ?? ''}`,
                between: (greaterThan, lessThan) => {
                    if (greaterThan && lessThan) {
                        return `Entre ${greaterThan} y ${lessThan}`;
                    }
                    return 'Entre';
                },
                equalTo: (amount) => `Igual a ${amount ?? ''}`,
            },
            current: 'Actual',
            past: 'Anterior',
            submitted: 'Envío',
            approved: 'Aprobación',
            anyApproval: 'Cualquier aprobación',
            firstApprover: 'Primer aprobador',
            firstApproved: 'Primera aprobación',
            paidBy: 'Pagado por',
            paid: 'Pago',
            exported: 'Exportación',
            posted: 'Contabilización',
            withdrawn: 'Retirada',
            billable: 'Facturable',
            rejected: 'Rechazado',
            held: 'Retenido',
            reimbursable: 'Reembolsable',
            purchaseCurrency: 'Moneda de compra',
            sortOrder: {
                [CONST.SEARCH.SORT_ORDER.ASC]: 'Ascendente',
                [CONST.SEARCH.SORT_ORDER.DESC]: 'Descendente',
            },
            groupBy: {
                [CONST.SEARCH.GROUP_BY.FROM]: 'De',
                [CONST.SEARCH.GROUP_BY.CARD]: 'Tarjeta',
                [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'ID de retirada',
                [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Categoría',
                [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Comercio',
                [CONST.SEARCH.GROUP_BY.TAG]: 'Etiqueta',
                [CONST.SEARCH.GROUP_BY.DAY]: 'Día',
                [CONST.SEARCH.GROUP_BY.MONTH]: 'Mes',
                [CONST.SEARCH.GROUP_BY.WEEK]: 'Semana',
                [CONST.SEARCH.GROUP_BY.YEAR]: 'Año',
                [CONST.SEARCH.GROUP_BY.QUARTER]: 'Trimestre',
                [CONST.SEARCH.GROUP_BY.APPROVER]: 'aprobador',
                [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Infracción',
                [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Pagado por',
                [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Etapa del flujo de trabajo',
                [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Gestionado por',
            },
            feed: 'Feed',
            withdrawalType: {
                [CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD]: 'Tarjeta Expensify',
                [CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT]: 'Reembolso',
                [CONST.SEARCH.WITHDRAWAL_TYPE.TRAVEL_BILLING]: 'Facturación consolidada de viajes',
            },
            is: 'Es',
            has: {submittedViolation: 'Infracción enviada', approvedViolation: 'Infracción aprobada'},
            action: {
                [CONST.SEARCH.ACTION_FILTERS.SUBMIT]: 'Enviar',
                [CONST.SEARCH.ACTION_FILTERS.APPROVE]: 'Aprobar',
                [CONST.SEARCH.ACTION_FILTERS.PAY]: 'Pagar',
                [CONST.SEARCH.ACTION_FILTERS.EXPORT]: 'Exportar',
            },
            reportField: (name, value) => `${name} es ${value}`,
            filterType: {label: 'Tipo de filtro', has: {positive: 'tiene', negative: 'no tiene'}, is: {positive: 'es', negative: 'no es'}},
            merchant: {
                matchType: 'Tipo de coincidencia',
                contains: (merchant) => (merchant ? `Contiene "${merchant}"` : 'Contiene'),
                equalTo: (merchant) => (merchant ? `Igual a "${merchant}"` : 'Igual a'),
            },
            created: 'Creado',
            createdDate: 'Fecha de creación',
            transactionStatus: {
                label: 'Estado de la transacción',
                [CONST.SEARCH.TRANSACTION_STATUS.PENDING]: 'Pendiente',
                [CONST.SEARCH.TRANSACTION_STATUS.POSTED]: 'Publicado',
                hint: 'Solo se aplica a las transacciones con tarjeta.',
            },
            searchFilters: 'Filtros de búsqueda',
            noFiltersSelected: 'No se han seleccionado filtros',
            anySubmission: 'Cualquier envío',
            travelType: {
                label: 'Tipo de viaje',
                [CONST.SEARCH.TRAVEL_TYPE.FLIGHT]: 'Vuelo',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL]: 'Hotel',
                [CONST.SEARCH.TRAVEL_TYPE.CAR]: 'Alquiler de coche',
                [CONST.SEARCH.TRAVEL_TYPE.TRAIN]: 'Rail',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL_BLOCK]: 'Bloque de habitaciones',
            },
            travelPlatform: {
                label: 'Plataforma de viajes',
                [CONST.SEARCH.TRAVEL_PLATFORM.EXPENSIFY_TRAVEL]: 'Expensify Travel',
                [CONST.SEARCH.TRAVEL_PLATFORM.AMEX_GBT]: 'Amex GBT/Egencia',
                [CONST.SEARCH.TRAVEL_PLATFORM.CONCUR]: 'SAP Concur',
                [CONST.SEARCH.TRAVEL_PLATFORM.NAVAN]: 'Navan',
                [CONST.SEARCH.TRAVEL_PLATFORM.FCM]: 'FCM',
                [CONST.SEARCH.TRAVEL_PLATFORM.FLIGHT_CENTRE]: 'Flight Centre',
                [CONST.SEARCH.TRAVEL_PLATFORM.SERKO]: 'Serko',
                [CONST.SEARCH.TRAVEL_PLATFORM.CTM]: 'CTM',
                [CONST.SEARCH.TRAVEL_PLATFORM.BCD_TRAVEL]: 'BCD Travel',
                [CONST.SEARCH.TRAVEL_PLATFORM.PERK]: 'Perk',
                [CONST.SEARCH.TRAVEL_PLATFORM.OTHER]: 'Otro',
            },
        },
        chartTitles: {
            [CONST.SEARCH.GROUP_BY.FROM]: 'De',
            [CONST.SEARCH.GROUP_BY.CARD]: 'Tarjetas',
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Exportaciones',
            [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Categorías',
            [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Comercios',
            [CONST.SEARCH.GROUP_BY.TAG]: 'Etiquetas',
            [CONST.SEARCH.GROUP_BY.DAY]: 'Días',
            [CONST.SEARCH.GROUP_BY.MONTH]: 'Meses',
            [CONST.SEARCH.GROUP_BY.WEEK]: 'Semanas',
            [CONST.SEARCH.GROUP_BY.YEAR]: 'Años',
            [CONST.SEARCH.GROUP_BY.QUARTER]: 'Trimestres',
            [CONST.SEARCH.GROUP_BY.APPROVER]: 'Aprobadores',
            [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Infracciones',
            [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Pagadores',
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Etapas del flujo de trabajo',
            [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Gestionado por',
        },
        workflowStages: {
            [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: 'Enviado',
            [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: 'Aprobado',
            [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: 'Pagado',
        },
        moneyRequestReport: {emptyStateTitle: 'Aún no hay gastos', accessPlaceHolder: 'Abrir para ver detalles'},
        noCategory: 'Sin categoría',
        noMerchant: 'Sin comerciante',
        noTag: 'Sin etiqueta',
        noVendor: 'Sin proveedor',
        expenseType: 'Tipo de gasto',
        receiptType: 'Tipo de recibo',
        violation: 'Infracción',
        receiptTypeValues: {
            ereceipt: 'Recibo electrónico',
            itemized: 'Detallado',
            hotel: 'Hotel',
        },
        withdrawalType: 'Tipo de retiro',
        recentSearches: 'Búsquedas recientes',
        recentChats: 'Chats recientes',
        serverResults: 'Resultados de búsqueda',
        searchIn: 'Buscar en',
        askConcierge: (message: string) => `Pregunta a Concierge “${message}”`,
        goTo: ({destination}: {destination: string}) => `Ir a ${destination}`,
        searchPlaceholder: 'Busca algo...',
        suggestions: 'Sugerencias',
        suggestionsAvailable: (
            {
                count,
            }: {
                count: number;
            },
            query = '',
        ) => ({
            one: `Sugerencias disponibles${query ? ` para ${query}` : ''}. ${count} resultado.`,
            other: (resultCount: number) => `Sugerencias disponibles${query ? ` para ${query}` : ''}. ${resultCount} resultados.`,
        }),
        exportSearchResults: {
            title: 'Crear exportación',
            description: '¡Wow, esos son muchos elementos! Los agruparemos y Concierge te enviará un archivo en breve.',
        },
        exportedTo: 'Exported to',
        exportIntegrationAccessibilityLabel: (name: string) => `${name}, integración`,
        exportTemplateAccessibilityLabel: (name: string) => `${name}, plantilla de exportación`,
        groupsSelected: () => ({
            one: '1 grupo seleccionado',
            other: (count: number) => `${count} grupos seleccionados`,
        }),
        exportAll: {
            selectAllMatchingItems: 'Seleccionar todos los elementos coincidentes',
            allMatchingItemsSelected: 'Todos los elementos coincidentes seleccionados',
            selectAllOnThisPage: 'Seleccionar todo en esta página',
        },
        errors: {
            pleaseSelectDatesForBothFromAndTo: 'Por favor, selecciona fechas para Desde y Hasta',
        },
        mergeReports: {
            title: 'Combinar informes',
            description: 'Selecciona el informe que quieres conservar. Todos los gastos se moverán a él y los demás informes se eliminarán.',
            exportedWarning: 'Uno o más informes seleccionados ya se han exportado a una integración contable. Combinarlos puede causar datos duplicados si se vuelven a exportar.',
            reportFieldsMismatch:
                '<strong>Estos informes tienen diferentes valores en los campos del informe.</strong> Para combinarlos, haz que los campos del informe coincidan en cada informe primero.',
            listPage: {noEligibleReportsFound: 'No se encontraron informes aptos', noEligibleReportsFoundSubtitle: 'No tienes ningún informe que se pueda combinar.'},
        },
        periodSoFar: ({period}: {period: string}) => `${period} hasta ahora`,
        weekOf: ({date}: {date: string}) => `Semana del ${date}`,
        saveEdits: {
            title: 'Guardar cambios',
            prompt: ({name}: {name: string}) => `¿Actualizar los cambios en «${name}» o crear uno nuevo?`,
            createNew: 'Crear nuevo',
            updateExisting: 'Actualizar existente',
        },
        chartValueUnavailable: 'No disponible',
    },
    genericErrorPage: {
        title: '¡Oh-oh, algo salió mal!',
        body: {
            helpTextMobile: 'Intenta cerrar y volver a abrir la aplicación o cambiar a la',
            helpTextWeb: 'web.',
            helpTextConcierge: 'Si el problema persiste, comunícate con',
        },
        refresh: 'Actualizar',
    },
    fileDownload: {
        inProgress: 'Descarga en curso...',
        success: {
            title: '¡Descargado!',
            message: 'Archivo descargado correctamente',
            open: 'Abrir',
            qrMessage:
                'Busca la copia de tu código QR en la carpeta de fotos o descargas. Consejo: Añádelo a una presentación para que el público pueda escanearlo y conectar contigo directamente.',
        },
        generalError: {
            title: 'Error en la descarga',
            message: 'No se puede descargar el archivo adjunto',
        },
        permissionError: {
            title: 'Permiso para acceder al almacenamiento',
            message: 'Expensify no puede guardar los archivos adjuntos sin permiso para acceder al almacenamiento. Haz click en configuración para actualizar los permisos.',
        },
    },
    settlement: {
        status: {pending: 'Pendiente', cleared: 'Liquidado', failed: 'Fallido', never: 'Nunca', cashBack: 'Devolución de dinero'},
        failedError: ({link}: {link: string}) => `Reintentaremos esta liquidación cuando <a href="${link}">desbloquees tu cuenta</a>.`,
        withdrawalInfo: ({date, withdrawalID}: {date: string; withdrawalID: number}) => `${date} • ID de retiro: ${withdrawalID}`,
    },
    paidStatus: {markedAsPaid: 'Marcado como pagado', withdrawing: 'Retirando', confirmed: 'Confirmado'},
    reportLayout: {
        switchToTableView: 'Cambiar a vista de tabla',
        switchToExpenseView: 'Cambiar a vista de gasto',
        reportLayout: 'Diseño del informe',
        groupByLabel: 'Agrupar por:',
        selectGroupByOption: 'Selecciona cómo agrupar los gastos del informe',
        uncategorized: 'Sin categoría',
        noTag: 'Sin etiqueta',
        selectGroup: ({groupName}: {groupName: string}) => `Seleccionar todos los gastos en ${groupName}`,
        groupBy: {
            category: 'Categoría',
            tag: 'Etiqueta',
        },
    },
    report: {
        newReport: {
            createExpense: 'Crear gasto',
            createReport: 'Crear informe',
            chooseWorkspace: 'Elige un espacio de trabajo para este informe.',
            emptyReportConfirmationTitle: 'Ya tienes un informe vacío',
            emptyReportConfirmationPrompt: ({workspaceName}: {workspaceName: string}) =>
                `¿Estás seguro de que quieres crear otro informe en ${workspaceName}? Puedes acceder a tus informes vacíos en`,
            emptyReportConfirmationDontShowAgain: 'No me muestres esto otra vez',
            genericWorkspaceName: 'este espacio de trabajo',
        },
        genericCreateReportFailureMessage: 'Error inesperado al crear el chat. Por favor, inténtalo más tarde.',
        genericAddCommentFailureMessage: 'Error inesperado al añadir el comentario. Por favor, inténtalo más tarde.',
        genericUpdateReportFieldFailureMessage: 'Error inesperado al actualizar el campo. Por favor, inténtalo más tarde.',
        genericUpdateReportNameEditFailureMessage: 'Error inesperado al cambiar el nombre del informe. Por favor, intentarlo más tarde.',
        noActivityYet: 'Sin actividad todavía',
        collapsedSystemMessages: () => ({
            one: 'mostrar 1 actualización',
            other: (count: number) => `mostrar ${count} actualizaciones`,
        }),
        connectionSettings: 'Configuración de conexión',
        actions: {
            type: {
                changeField: (oldValue, newValue, fieldName) => `cambió ${fieldName} a "${newValue}" (previamente "${oldValue}")`,
                changeFieldEmpty: (newValue, fieldName) => `estableció ${fieldName} a ${newValue}`,
                changeFieldRemoved: (oldValue, fieldName) => `eliminó ${fieldName} (previamente "${oldValue}")`,
                changeFieldCleared: (fieldName) => `eliminó ${fieldName}`,
                changeReportPolicy: (toPolicyName, fromPolicyName) => {
                    if (!toPolicyName) {
                        return `cambió el espacio de trabajo${fromPolicyName ? ` (previamente ${fromPolicyName})` : ''}`;
                    }
                    return `cambió el espacio de trabajo a ${toPolicyName}${fromPolicyName ? ` (previamente ${fromPolicyName})` : ''}`;
                },
                changeType: (oldType, newType) => `cambió type de ${oldType} a ${newType}`,
                exportedToCSV: `exportado a CSV`,
                exportedToIntegration: {
                    automatic: (label) => {
                        const labelTranslations: Record<string, string> = {
                            [CONST.REPORT.EXPORT_OPTION_LABELS.EXPENSE_LEVEL_EXPORT]: translations.export.expenseLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT]: translations.export.reportLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.RECONCILIATION_ALL_EXPENSES]: translations.export.reconciliationAllExpenses,
                        };
                        const translatedLabel = labelTranslations[label] || label;
                        return `exportado a ${translatedLabel}`;
                    },
                    automaticActionOne: (label) => `exportado a ${label} mediante`,
                    automaticActionTwo: 'configuración contable',
                    manual: (label) => `marcó este informe como exportado manualmente a ${label}.`,
                    automaticActionThree: 'y creó un registro con éxito para',
                    reimburseableLink: 'Exportar gastos por cuenta propia como',
                    nonReimbursableLink: 'gastos de la tarjeta de empresa',
                    travelCardLink: 'gastos de la tarjeta de viaje',
                    pending: (label) => `comenzó a exportar este informe a ${label}...`,
                },
                integrationsMessage: (errorMessage, label, linkText, linkURL) =>
                    `no se pudo exportar este informe a ${label} ("${errorMessage}${linkText ? ` <a href="${linkURL}">${linkText}</a>` : ''}")`,
                managerAttachReceipt: `agregó un recibo`,
                managerDetachReceipt: `quitó un recibo`,
                markedReimbursed: (amount, currency) => `pagó ${currency}${amount} en otro lugar`,
                markedReimbursedFromIntegration: (amount, currency) => `pagó ${currency}${amount} mediante integración`,
                outdatedBankAccount: `no se pudo procesar el pago debido a un problema con la cuenta bancaria del pagador`,
                reimbursementACHBounceDefault: `no se pudo procesar el pago debido a un número de ruta/cuenta incorrecto o una cuenta cerrada`,
                reimbursementACHBounceWithReason: ({returnReason}: {returnReason: string}) => `no se pudo procesar el pago: ${returnReason}`,
                reimbursementACHCancelled: `canceled the payment`,
                reimbursementAccountChanged: `no se pudo procesar el pago porque el pagador cambió de cuenta bancaria`,
                reimbursementDelayed: `Se ha procesado el pago, pero se retrasará 1-2 días hábiles más.`,
                selectedForRandomAudit: `seleccionado al azar para revisión`,
                selectedForRandomAuditMarkdown: `[seleccionado al azar](https://help.expensify.com/articles/expensify-classic/reports/Set-a-random-report-audit-schedule) para revisión`,
                share: (to) => `miembro invitado ${to}`,
                unshare: (to) => `miembro eliminado ${to}`,
                stripePaid: (amount, currency) => `pagado ${currency}${amount}`,
                takeControl: `tomó el control`,
                actionableCard3DSTransactionApproval: (amount: string, merchant: string | undefined) => {
                    const amountAndMerchantText = [amount, merchant].filter((s) => !!s?.length).join(' ');
                    return `Abra la aplicación móvil de Expensify para revisar su transacción de${amountAndMerchantText ? ` ${amountAndMerchantText}` : ''}`;
                },
                integrationSyncFailed: (label, errorMessage, workspaceAccountingLink) =>
                    `hubo un problema al sincronizar con ${label}${errorMessage ? ` ("${errorMessage}")` : ''}. Por favor, soluciona el problema en la <a href="${workspaceAccountingLink}">configuración del espacio de trabajo</a>.`,
                integrationSyncFailedRecurrence: ({count}: {count: number}) => `(Repetido ${count} veces.)`,
                exportFailed: ({count, workspaceAccountingLink}: {count: number; workspaceAccountingLink: string}) => ({
                    one: `1 informe no se pudo exportar. Por favor, soluciona el problema en la <a href="${workspaceAccountingLink}">configuración del espacio de trabajo</a>.`,
                    other: `${count} informes no se pudieron exportar. Por favor, soluciona el problema en la <a href="${workspaceAccountingLink}">configuración del espacio de trabajo</a>.`,
                }),
                reExportFailedReports: 'Reexportar informes fallidos',
                reExportQueued: 'Reintento en cola',
                reportsAlreadyExporting: 'Estos informes ya se estaban exportando.',
                companyCardConnectionBroken: ({feedName, workspaceCompanyCardRoute}: {feedName: string; workspaceCompanyCardRoute: string}) =>
                    `La conexión ${feedName} está rota. Para restaurar las importaciones de tarjetas, <a href='${workspaceCompanyCardRoute}'>inicia sesión en tu banco</a>.`,
                companyCardConnectionBroken30Days: ({
                    feedName,
                    workspaceCompanyCardRoute,
                    workspaceCompanyCardSettingsRoute,
                }: {
                    feedName: string;
                    workspaceCompanyCardRoute: string;
                    workspaceCompanyCardSettingsRoute: string;
                }) =>
                    `La conexión ${feedName} se ha interrumpido durante 30 días. <a href='${workspaceCompanyCardRoute}'>Inicia sesión en tu banco</a> para solucionarlo o <a href='${workspaceCompanyCardSettingsRoute}'>elimina la conexión</a> si ya no se utiliza. No perderás ningún gasto enviado si la eliminas.`,
                companyCardConsentExpiring: ({
                    feedName,
                    warningDaysBeforeExpiry,
                    workspaceCompanyCardRoute,
                    mentionedAccountID,
                }: {
                    feedName: string;
                    warningDaysBeforeExpiry: number;
                    workspaceCompanyCardRoute: string;
                    mentionedAccountID?: number;
                }) => {
                    let warningTime = 'pronto';
                    if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_MONTH) {
                        warningTime = 'en un mes';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.TWO_WEEKS) {
                        warningTime = 'en dos semanas';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_WEEK) {
                        warningTime = 'en una semana';
                    }
                    const reconnectMessage = workspaceCompanyCardRoute
                        ? `<a href='${workspaceCompanyCardRoute}'>Vuelve a conectar la tarjeta antes de que caduque el consentimiento</a>.`
                        : 'Vuelve a conectar la tarjeta antes de que caduque el consentimiento.';
                    const intro = mentionedAccountID ? `<mention-user accountID="${mentionedAccountID}"/>, la conexión de tu tarjeta ` : 'La conexión de tu tarjeta ';
                    return `${intro}<strong>${feedName}</strong> necesitará renovar el consentimiento ${warningTime}. Las transacciones se siguen sincronizando, pero podrían dejar de importarse si no renuevas el consentimiento. ${reconnectMessage}`;
                },
                plaidBalanceFailure: ({maskedAccountNumber, walletRoute}: {maskedAccountNumber: string; walletRoute: string}) =>
                    `la conexión Plaid con tu cuenta bancaria de empresa está rota. Por favor, <a href='${walletRoute}'>reconecta tu cuenta bancaria ${maskedAccountNumber}</a> para poder seguir usando tus Tarjetas Expensify.`,
                addEmployee: (email: string, role: string, didJoinPolicy?: boolean) => {
                    const translatedRole = String(translations.workspace.common.roleName(role)).toLowerCase();
                    const article = role === CONST.POLICY.ROLE.AUDITOR ? 'un' : 'a';
                    return didJoinPolicy ? `${email} se unió mediante el enlace de invitación del espacio de trabajo` : `añadió ${email} como ${article} ${translatedRole}`;
                },
                updateRole: (email, currentRole, newRole) => `actualizó el rol ${email} a ${newRole} (previamente ${currentRole})`,
                updatedCustomField1: (email, newValue, previousValue) => {
                    if (!newValue) {
                        return `eliminó el campo personalizado 1 de ${email} (previamente "${previousValue}")`;
                    }
                    return !previousValue
                        ? `añadió "${newValue}" al campo personalizado 1 de ${email}`
                        : `cambió el campo personalizado 1 de ${email} a "${newValue}" (previamente "${previousValue}")`;
                },
                updatedCustomField2: (email, newValue, previousValue) => {
                    if (!newValue) {
                        return `eliminó el campo personalizado 2 de ${email} (previamente "${previousValue}")`;
                    }
                    return !previousValue
                        ? `añadió "${newValue}" al campo personalizado 2 de ${email}`
                        : `cambió el campo personalizado 2 de ${email} a "${newValue}" (previamente "${previousValue}")`;
                },
                leftWorkspace: (nameOrEmail) => `${nameOrEmail} salió del espacio de trabajo`,
                removeMember: (email, role) => `eliminado ${role} ${email}`,
                removedConnection: (connectionName) => `eliminó la conexión a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                addedConnection: (connectionName) => `se conectó a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                leftTheChat: 'salió del chat',
                leftTheChatWithName: (nameOrEmail) => `${nameOrEmail ? `${nameOrEmail}: ` : ''}salió del chat`,
                settlementAccountLocked: ({maskedBankAccountNumber}: OriginalMessageSettlementAccountLocked, linkURL: string) =>
                    `La cuenta bancaria comercial ${maskedBankAccountNumber} ha sido bloqueada automáticamente debido a un problema con el reembolso o la liquidación de la Tarjeta Expensify. Por favor, soluciona el problema en la <a href='${linkURL}'>configuración del espacio de trabajo</a>.`,
                autoPayFeeDisclosure: (adminName: string, bankName: string, lastFour: string, autoPaySettingsURL: string) =>
                    `Los reembolsos globales fueron habilitados por ${adminName} en la cuenta ${bankName ? `de ${bankName} ` : ''}que termina en ${lastFour}. Las tasas de cambio exactas y las comisiones no se pueden previsualizar antes del pago cuando los informes transfronterizos se pagan automáticamente. Revisa tu <a href="${autoPaySettingsURL}">configuración de pago automático</a> para obtener más información sobre tasas y comisiones.`,
                reimbursementEstimateUpdated: ({expectedDate}: {expectedDate: string}) => `Ahora se espera que los fondos lleguen para el ${expectedDate}.`,
                reimbursementEstimateSooner: ({expectedDate}: {expectedDate: string}) => `Buenas noticias, ahora se espera que los fondos lleguen antes del ${expectedDate}.`,
                reimbursementArrived: ({arrivalDate}: {arrivalDate: string}) => `Los fondos llegaron el ${arrivalDate}.`,
                reimbursementArrivedWithoutDate: 'Los fondos han llegado.',
                reimbursementDepositFailed: ({reason}: {reason: string}) =>
                    `Pago fallido: ${reason}. Lo más probable es que los fondos regresen, aunque el pago aún podría completarse con retraso. Espera otra actualización. Chatea con <concierge-link>Concierge</concierge-link>.`,
                reimbursementDepositFailedReason: {
                    reasonNotSpecified: 'el banco del destinatario lo rechazó',
                    wrongAccountNumber: 'número de cuenta incorrecto',
                    wrongAccountDetails: 'número de cuenta o código bancario incorrecto',
                    wrongBankCode: 'código bancario incorrecto',
                    wrongBranchCode: 'código de sucursal incorrecto',
                    wrongAccountType: 'tipo de cuenta incorrecto',
                    wrongCardNumber: 'número de tarjeta incorrecto',
                    wrongCardType: 'el banco del destinatario no acepta este tipo de tarjeta',
                    wrongName: 'el nombre del titular de la cuenta no coincide',
                    wrongPhoneNumber: 'número de teléfono del destinatario incorrecto',
                    wrongIdNumber: 'número de identificación del destinatario incorrecto',
                    wrongRutNumber: 'ID fiscal del destinatario incorrecto',
                    taxIdNotMatching: 'el NIF no coincide con el nombre del destinatario',
                    wrongCurrency: 'la cuenta del destinatario está en una divisa diferente',
                    accountDoesNotExist: 'la cuenta no existe en el banco del destinatario',
                    externalIdentifierDetailsHaveChanged: 'los datos bancarios del destinatario han cambiado',
                    accountClosed: 'la cuenta del destinatario está cerrada',
                    accountFrozen: 'la cuenta del destinatario está bloqueada',
                    accountBlocked: 'la cuenta del destinatario está bloqueada',
                    accountLimitReached: 'la cuenta de destino ha alcanzado un límite',
                    taxIdSuspended: 'el NIF del destinatario está suspendido',
                    cannotAcceptFrom3rdParty: 'el banco del destinatario no acepta pagos de terceros',
                    creditingAccountForbidden: 'no se puede abonar la cuenta del destinatario',
                    businessPaymentsForbidden: 'la cuenta del destinatario no acepta pagos comerciales',
                    returnRequestedByRecipient: 'la persona destinataria pidió que se devolviera',
                    fundsNotExpectedReturned: 'el banco del destinatario no lo esperaba y lo devolvió',
                    duplicateEntry: 'el banco del destinatario lo consideró un pago duplicado',
                    mandateNotFilledIn: 'el destinatario no completó el formulario de su banco a tiempo',
                    requestForInformationExpired: 'una solicitud de más información ha caducado',
                    wrongReference: 'se rechazó la referencia de pago',
                    wrongPaymentPurpose: 'el propósito del pago fue rechazado',
                    senderRequestedToCancel: 'el pago fue cancelado',
                    technicalIssue: 'un problema técnico en nuestro proveedor de pagos',
                    technicalIssueRetryable: 'un problema técnico en nuestro proveedor de pagos, que volverá a intentarlo',
                },
                reimbursementRefunded: ({bankAccountLastFour}: {bankAccountLastFour: string}) =>
                    `Los fondos se devolvieron a la cuenta bancaria ${bankAccountLastFour}. Puedes volver a intentar el pago.`,
                reimbursementRefundedWithoutBankAccount: 'Los fondos fueron devueltos. Puedes volver a intentar el pago.',
                reimbursementHeld: 'Pago en espera mientras nuestro socio completa una revisión. Espera otra actualización. Chatea con <concierge-link>Concierge</concierge-link>.',
                reimbursementReleased: ({expectedDate}: {expectedDate: string}) => `Pago liberado, se espera que los fondos lleguen para el ${expectedDate}.`,
                reimbursementReleasedWithoutDate: 'Pago liberado.',
            },
            error: {
                invalidCredentials: 'Credenciales no válidas, por favor verifica la configuración de tu conexión.',
            },
        },
    },
    chronos: {
        oooEventSummaryFullDay: ({summary, count, date}) => ({
            one: `${summary} por 1 día hasta el ${date}`,
            other: `${summary} por ${count} días hasta el ${date}`,
        }),
        oooEventSummaryPartialDay: (summary, timePeriod, date) => `${summary} de ${timePeriod} del ${date}`,
        startTimer: 'Iniciar temporizador',
        stopTimer: (duration: string) => `Detener temporizador (${duration})`,
        scheduleOOO: 'Programar ausencia',
        scheduleOOOTitle: 'Programar fuera de oficina',
        date: 'Fecha de inicio',
        endDate: 'Fecha de finalización',
        time: 'Hora (formato de 24 horas)',
        durationAmount: 'Duración',
        durationUnit: 'Unidad',
        leaveType: 'Tipo de ausencia',
        normalOOO: 'OOO normal',
        reason: 'Motivo',
        workingPercentage: 'Porcentaje de trabajo',
        dateRequired: 'La fecha de inicio es obligatoria.',
        endDateBeforeStart: 'La fecha de finalización no puede ser anterior a la fecha de inicio.',
        invalidTimeFormat: 'Ingresa una hora válida (ej., 14:30).',
        enterANumber: 'Ingresa un número.',
        hour: 'horas',
        day: 'días',
        week: 'semanas',
        month: 'meses',
    },
    footer: {
        features: 'Características',
        expenseManagement: 'Gestión de Gastos',
        spendManagement: 'Control de Gastos',
        expenseReports: 'Informes de Gastos',
        companyCreditCard: 'Tarjeta de Crédito Corporativa',
        receiptScanningApp: 'Aplicación de Escaneado de Recibos',
        billPay: 'Pago de Facturas',
        invoicing: 'Facturación',
        CPACard: 'Tarjeta Para Contables',
        payroll: 'Nómina',
        travel: 'Viajes',
        resources: 'Recursos',
        expensifyApproved: 'ExpensifyApproved!',
        pressKit: 'Kit de Prensa',
        support: 'Soporte',
        expensifyHelp: 'ExpensifyHelp',
        terms: 'Términos de Servicio',
        privacy: 'Privacidad',
        learnMore: 'Más Información',
        aboutExpensify: 'Acerca de Expensify',
        blog: 'Blog',
        jobs: 'Empleo',
        expensifyOrg: 'Expensify.org',
        investorRelations: 'Relaciones Con Los Inversores',
        getStarted: 'Comenzar',
        createAccount: 'Crear Una Cuenta Nueva',
        logIn: 'Conectarse',
    },
    allStates: {
        AK: {
            stateISO: 'AK',
            stateName: 'Alaska',
        },
        AL: {
            stateISO: 'AL',
            stateName: 'Alabama',
        },
        AR: {
            stateISO: 'AR',
            stateName: 'Arkansas',
        },
        AZ: {
            stateISO: 'AZ',
            stateName: 'Arizona',
        },
        CA: {
            stateISO: 'CA',
            stateName: 'California',
        },
        CO: {
            stateISO: 'CO',
            stateName: 'Colorado',
        },
        CT: {
            stateISO: 'CT',
            stateName: 'Connecticut',
        },
        DE: {
            stateISO: 'DE',
            stateName: 'Delaware',
        },
        FL: {
            stateISO: 'FL',
            stateName: 'Florida',
        },
        GA: {
            stateISO: 'GA',
            stateName: 'Georgia',
        },
        HI: {
            stateISO: 'HI',
            stateName: 'Hawái',
        },
        IA: {
            stateISO: 'IA',
            stateName: 'Iowa',
        },
        ID: {
            stateISO: 'ID',
            stateName: 'Idaho',
        },
        IL: {
            stateISO: 'IL',
            stateName: 'Illinois',
        },
        IN: {
            stateISO: 'IN',
            stateName: 'Indiana',
        },
        KS: {
            stateISO: 'KS',
            stateName: 'Kansas',
        },
        KY: {
            stateISO: 'KY',
            stateName: 'Kentucky',
        },
        LA: {
            stateISO: 'LA',
            stateName: 'Luisiana',
        },
        MA: {
            stateISO: 'MA',
            stateName: 'Massachusetts',
        },
        MD: {
            stateISO: 'MD',
            stateName: 'Maryland',
        },
        ME: {
            stateISO: 'ME',
            stateName: 'Maine',
        },
        MI: {
            stateISO: 'MI',
            stateName: 'Míchigan',
        },
        MN: {
            stateISO: 'MN',
            stateName: 'Minnesota',
        },
        MO: {
            stateISO: 'MO',
            stateName: 'Misuri',
        },
        MS: {
            stateISO: 'MS',
            stateName: 'Misisipi',
        },
        MT: {
            stateISO: 'MT',
            stateName: 'Montana',
        },
        NC: {
            stateISO: 'NC',
            stateName: 'Carolina del Norte',
        },
        ND: {
            stateISO: 'ND',
            stateName: 'Dakota del Norte',
        },
        NE: {
            stateISO: 'NE',
            stateName: 'Nebraska',
        },
        NH: {
            stateISO: 'NH',
            stateName: 'Nuevo Hampshire',
        },
        NJ: {
            stateISO: 'NJ',
            stateName: 'Nueva Jersey',
        },
        NM: {
            stateISO: 'NM',
            stateName: 'Nuevo México',
        },
        NV: {
            stateISO: 'NV',
            stateName: 'Nevada',
        },
        NY: {
            stateISO: 'NY',
            stateName: 'Nueva York',
        },
        OH: {
            stateISO: 'OH',
            stateName: 'Ohio',
        },
        OK: {
            stateISO: 'OK',
            stateName: 'Oklahoma',
        },
        OR: {
            stateISO: 'OR',
            stateName: 'Oregón',
        },
        PA: {
            stateISO: 'PA',
            stateName: 'Pensilvania',
        },
        PR: {
            stateISO: 'PR',
            stateName: 'Puerto Rico',
        },
        RI: {
            stateISO: 'RI',
            stateName: 'Rhode Island',
        },
        SC: {
            stateISO: 'SC',
            stateName: 'Carolina del Sur',
        },
        SD: {
            stateISO: 'SD',
            stateName: 'Dakota del Sur',
        },
        TN: {
            stateISO: 'TN',
            stateName: 'Tennessee',
        },
        TX: {
            stateISO: 'TX',
            stateName: 'Texas',
        },
        UT: {
            stateISO: 'UT',
            stateName: 'Utah',
        },
        VA: {
            stateISO: 'VA',
            stateName: 'Virginia',
        },
        VT: {
            stateISO: 'VT',
            stateName: 'Vermont',
        },
        WA: {
            stateISO: 'WA',
            stateName: 'Washington',
        },
        WI: {
            stateISO: 'WI',
            stateName: 'Wisconsin',
        },
        WV: {
            stateISO: 'WV',
            stateName: 'Virginia Occidental',
        },
        WY: {
            stateISO: 'WY',
            stateName: 'Wyoming',
        },
        DC: {
            stateISO: 'DC',
            stateName: 'Distrito de Columbia',
        },
    },
    allCountries: {
        AF: 'Afganistán',
        AL: 'Albania',
        DE: 'Alemania',
        AD: 'Andorra',
        AO: 'Angola',
        AI: 'Anguila',
        AQ: 'Antártida',
        AG: 'Antigua y Barbuda',
        SA: 'Arabia Saudita',
        DZ: 'Argelia',
        AR: 'Argentina',
        AM: 'Armenia',
        AW: 'Aruba',
        AU: 'Australia',
        AT: 'Austria',
        AZ: 'Azerbaiyán',
        BS: 'Bahamas',
        BH: 'Bahrein',
        BD: 'Bangladesh',
        BB: 'Barbados',
        BE: 'Bélgica',
        BZ: 'Belice',
        BJ: 'Benin',
        BT: 'Bhután',
        BY: 'Bielorrusia',
        MM: 'Birmania',
        BO: 'Bolivia',
        BQ: 'Bonaire, San Eustaquio y Saba',
        BA: 'Bosnia y Herzegovina',
        BW: 'Botsuana',
        BR: 'Brazil',
        BN: 'Brunéi',
        BG: 'Bulgaria',
        BF: 'Burkina Faso',
        BI: 'Burundi',
        CV: 'Cabo Verde',
        KH: 'Camboya',
        CM: 'Camerún',
        CA: 'Canadá',
        TD: 'Chad',
        CL: 'Chile',
        CN: 'China',
        CY: 'Chipre',
        VA: 'Ciudad del Vaticano',
        CO: 'Colombia',
        KM: 'Comoras',
        KP: 'Corea del Norte',
        KR: 'Corea del Sur',
        CI: 'Costa de Marfil',
        CR: 'Costa Rica',
        HR: 'Croacia',
        CU: 'Cuba',
        CW: 'Curazao',
        DK: 'Dinamarca',
        DM: 'Dominica',
        EC: 'Ecuador',
        EG: 'Egipto',
        SV: 'El Salvador',
        AE: 'Emiratos Árabes Unidos',
        ER: 'Eritrea',
        SK: 'Eslovaquia',
        SI: 'Eslovenia',
        ES: 'España',
        US: 'Estados Unidos de América',
        EE: 'Estonia',
        ET: 'Etiopía',
        PH: 'Filipinas',
        FI: 'Finlandia',
        FJ: 'Fiyi',
        FR: 'Francia',
        GA: 'Gabón',
        GM: 'Gambia',
        GE: 'Georgia',
        GH: 'Ghana',
        GI: 'Gibraltar',
        GD: 'Granada',
        GR: 'Greece',
        GL: 'Groenlandia',
        GP: 'Guadeloupe',
        GU: 'Guam',
        GT: 'Guatemala',
        GF: 'Guayana Francesa',
        GG: 'Guernsey',
        GN: 'Guinea',
        GQ: 'Guinea Ecuatorial',
        GW: 'Guinea-Bissau',
        GY: 'Guyana',
        HT: 'Haiti',
        HN: 'Honduras',
        HK: 'Hong Kong',
        HU: 'Hungría',
        IN: 'India',
        ID: 'Indonesia',
        IQ: 'Irak',
        IR: 'Irán',
        IE: 'Irlanda',
        AC: 'Isla Ascensión',
        IM: 'Isla de Man',
        CX: 'Isla de Navidad',
        NF: 'Isla Norfolk',
        IS: 'Islandia',
        BM: 'Islas Bermudas',
        KY: 'Islas Caimán',
        CC: 'Islas Cocos (Keeling)',
        CK: 'Islas Cook',
        AX: 'Islas de Åland',
        FO: 'Islas Feroe',
        GS: 'Islas Georgias del Sur y Sandwich del Sur',
        MV: 'Islas Maldivas',
        FK: 'Islas Malvinas',
        MP: 'Islas Marianas del Norte',
        MH: 'Islas Marshall',
        PN: 'Islas Pitcairn',
        SB: 'Islas Salomón',
        TC: 'Islas Turcas y Caicos',
        UM: 'Islas Ultramarinas Menores de Estados Unidos',
        VG: 'Islas Vírgenes Británicas',
        VI: 'Islas Vírgenes de los Estados Unidos',
        IL: 'Israel',
        IT: 'Italia',
        JM: 'Jamaica',
        JP: 'Japón',
        JE: 'Jersey',
        JO: 'Jordania',
        KZ: 'Kazajistán',
        KE: 'Kenia',
        KG: 'Kirguistán',
        KI: 'Kiribati',
        XK: 'Kosovo',
        KW: 'Kuwait',
        LA: 'Laos',
        LS: 'Lesoto',
        LV: 'Letonia',
        LB: 'Líbano',
        LR: 'Liberia',
        LY: 'Libia',
        LI: 'Liechtenstein',
        LT: 'Lituania',
        LU: 'Luxemburgo',
        MO: 'Macao',
        MK: 'Macedônia',
        MG: 'Madagascar',
        MY: 'Malasia',
        MW: 'Malawi',
        ML: 'Mali',
        MT: 'Malta',
        MA: 'Marruecos',
        MQ: 'Martinica',
        MR: 'Mauritania',
        MU: 'Mauritius',
        YT: 'Mayotte',
        MX: 'México',
        FM: 'Micronesia',
        MD: 'Moldavia',
        MC: 'Mónaco',
        MN: 'Mongolia',
        ME: 'Montenegro',
        MS: 'Montserrat',
        MZ: 'Mozambique',
        NA: 'Namibia',
        NR: 'Nauru',
        NP: 'Nepal',
        NI: 'Nicaragua',
        NE: 'Niger',
        NG: 'Nigeria',
        NU: 'Niue',
        NO: 'Noruega',
        NC: 'Nueva Caledonia',
        NZ: 'Nueva Zealand',
        OM: 'Omán',
        NL: 'Países Bajos',
        PK: 'Pakistán',
        PW: 'Palau',
        PS: 'Palestina',
        PA: 'Panamá',
        PG: 'Papúa Nueva Guinea',
        PY: 'Paraguay',
        PE: 'Perú',
        PF: 'Polinesia Francesa',
        PL: 'Polonia',
        PT: 'Portugal',
        PR: 'Puerto Rico',
        QA: 'Qatar',
        GB: 'Reino Unido',
        CF: 'República Centroafricana',
        CZ: 'República Checa',
        SS: 'República de Sudán del Sur',
        CG: 'República del Congo',
        CD: 'República Democrática del Congo',
        DO: 'República Dominicana',
        RE: 'Reunión',
        RW: 'Ruanda',
        RO: 'Rumanía',
        RU: 'Rusia',
        EH: 'Sahara Occidental',
        WS: 'Samoa',
        AS: 'Samoa Americana',
        BL: 'San Bartolomé',
        KN: 'San Cristóbal y Nieves',
        SM: 'San Marino',
        MF: 'San Martín (Francia)',
        PM: 'San Pedro y Miquelón',
        VC: 'San Vicente y las Granadinas',
        SH: 'Santa Elena',
        LC: 'Santa Lucía',
        ST: 'Santo Tomé y Príncipe',
        SN: 'Senegal',
        RS: 'Serbia',
        SC: 'Seychelles',
        SL: 'Sierra Leona',
        SG: 'Singapur',
        SX: 'Sint Maarten',
        SY: 'Siria',
        SO: 'Somalia',
        LK: 'Sri Lanka',
        ZA: 'Sudáfrica',
        SD: 'Sudán',
        SE: 'Suecia',
        CH: 'Suiza',
        SR: 'Surinám',
        SJ: 'Svalbard y Jan Mayen',
        SZ: 'Swazilandia',
        TH: 'Tailandia',
        TW: 'Taiwán',
        TZ: 'Tanzania',
        TJ: 'Tayikistán',
        IO: 'Territorio Británico del Océano Índico',
        TF: 'Territorios Australes y Antárticas Franceses',
        TL: 'Timor Oriental',
        TG: 'Togo',
        TK: 'Tokelau',
        TO: 'Tonga',
        TT: 'Trinidad y Tobago',
        TA: 'Tristán de Acuña',
        TN: 'Tunez',
        TM: 'Turkmenistán',
        TR: 'Turquía',
        TV: 'Tuvalu',
        UA: 'Ucrania',
        UG: 'Uganda',
        UY: 'Uruguay',
        UZ: 'Uzbekistan',
        VU: 'Vanuatu',
        VE: 'Venezuela',
        VN: 'Vietnam',
        WF: 'Wallis y Futuna',
        YE: 'Yemen',
        DJ: 'Yibuti',
        ZM: 'Zambia',
        ZW: 'Zimbabue',
    },
    accessibilityHints: {
        navigateToChatsList: 'Vuelve a la lista de chats',
        chatWelcomeMessage: 'Mensaje de bienvenida al chat',
        navigatesToChat: 'Navega a un chat',
        newMessageLineIndicator: 'Indicador de nueva línea de mensaje',
        chatMessage: 'mensaje de chat',
        lastChatMessagePreview: 'Vista previa del último mensaje del chat',
        workspaceName: 'Nombre del espacio de trabajo',
        chatUserDisplayNames: 'Nombres de los miembros del chat',
        scrollToNewestMessages: 'Desplázate a los mensajes más recientes',
        scrollToActionBadgeTarget: 'Desplázate a la acción que requiere atención',
        preStyledText: 'texto preestilizado',
        viewAttachment: 'Ver archivo adjunto',
        contextMenuAvailable: 'Menú contextual disponible. Pulsa Shift+F10 para abrirlo.',
        contextMenuAvailableMacOS: 'Menú contextual disponible. Pulsa VO-Shift-M para abrirlo.',
        contextMenuAvailableNative: 'Menú contextual disponible. Pulsa dos veces y mantén pulsado para abrir.',
        selectAllFeatures: 'Seleccionar todas las características',
        selectAllItems: 'Seleccionar todos los elementos',
        selectAllTransactions: 'Seleccionar todas las transacciones',
        openActionsMenu: 'Abrir menú de acciones',
        selectAllCategories: 'Seleccionar todas las categorías',
        selectAllDistanceRates: 'Seleccionar todas las tarifas de distancia',
        selectAllTags: 'Seleccionar todas las etiquetas',
        selectAllTaxes: 'Seleccionar todos los impuestos',
        selectAllPerDiemRates: 'Seleccionar todas las tarifas de viáticos',
        selectAllMembers: 'Seleccionar todos los miembros',
        selectAllValues: 'Seleccionar todos los valores',
        selectAllRules: 'Seleccionar todas las reglas',
        openConciergeActionsMenu: 'Abrir menú de acciones de Concierge',
        chatDetails: (chatName: string) => `Detalles de ${chatName}`,
    },
    parentReportAction: {
        deletedReport: 'Informe eliminado',
        deletedMessage: 'Mensaje eliminado',
        deletedExpense: 'Gasto eliminado',
        reversedTransaction: 'Transacción anulada',
        deletedTask: 'Tarea eliminada',
        hiddenMessage: 'Mensaje oculto',
    },
    threads: {
        thread: 'Hilo',
        replies: 'Respuestas',
        reply: 'Respuesta',
        from: 'De',
        in: 'en',
        parentNavigationSummary: (reportName, workspaceName) => `De ${reportName}${workspaceName ? ` en ${workspaceName}` : ''}`,
    },
    qrCodes: {
        qrCode: 'Código QR',
        copy: 'Copiar URL',
        copied: '¡Copiado!',
    },
    actionableMentionWhisperOptions: {
        inviteToSubmitExpense: 'Invitar a enviar gastos',
        inviteToChat: 'Invitar solo a chatear',
        nothing: 'No hacer nada',
    },
    actionableMentionJoinWorkspaceOptions: {
        accept: 'Aceptar',
        decline: 'Rechazar',
    },
    actionableMentionTrackExpense: {
        submitToFriend: 'Enviar a un amigo',
        submitToEmployer: 'Enviar a mi empleador',
        categorize: 'Categorizarlo',
        share: 'Compartirlo con mi contador',
        nothing: 'Por ahora, nada',
    },
    moderation: {
        flagDescription: 'Todos los mensajes marcados se enviarán a un moderador para tu revisión.',
        chooseAReason: 'Elige abajo un motivo para reportarlo:',
        spam: 'Spam',
        spamDescription: 'Publicidad no solicitada',
        inconsiderate: 'Desconsiderado',
        inconsiderateDescription: 'Frase insultante o irrespetuosa, con intenciones cuestionables',
        intimidation: 'Intimidación',
        intimidationDescription: 'Persigue agresivamente una agenda sobre objeciones válidas',
        bullying: 'Bullying',
        bullyingDescription: 'Se dirige a un individuo para obtener obediencia',
        harassment: 'Acoso',
        harassmentDescription: 'Comportamiento racista, misógino u otro comportamiento discriminatorio',
        assault: 'Agresion',
        assaultDescription: 'Ataque emocional específicamente dirigido con la intención de hacer daño',
        flaggedContent: 'Este mensaje ha sido marcado por violar las reglas de nuestra comunidad y el contenido se ha ocultado.',
        hideMessage: 'Ocultar mensaje',
        revealMessage: 'Revelar mensaje',
        levelOneResult: 'Envía una advertencia anónima y el mensaje es reportado para revisión.',
        levelTwoResult: 'Mensaje ocultado en el canal, más advertencia anónima y mensaje reportado para revisión.',
        levelThreeResult: 'Mensaje eliminado del canal, más advertencia anónima y mensaje reportado para revisión.',
    },
    teachersUnitePage: {
        teachersUnite: 'Profesores Unidos',
        joinExpensifyOrg: 'Únete a Expensify.org para eliminar la injusticia en todo el mundo y ayuda a los profesores a dividir sus gastos para las aulas más necesitadas.',
        iKnowATeacher: 'Yo conozco a un profesor',
        iAmATeacher: 'Soy profesor',
        personalKarma: {
            title: 'Activar Karma personal',
            description: 'Dona $1 a Expensify.org por cada $500 que gastes cada mes',
            stopDonationsPrompt: '¿Seguro que quieres dejar de donar a Expensify.org?',
            managePreferencesFromWeb: 'Manage your personal karma preferences from web',
        },
        getInTouch: '¡Excelente! Por favor, comparte tu información para que podamos ponernos en contacto con ellos.',
        introSchoolPrincipal: 'Introducción al director del colegio',
        schoolPrincipalVerifyExpense:
            'Expensify.org divide el coste del material escolar esencial para que los estudiantes de familias con bajos ingresos puedan tener una mejor experiencia de aprendizaje. Se pedirá a tu director que verifique tus gastos.',
        principalFirstName: 'Nombre del director',
        principalLastName: 'Apellido del director',
        principalWorkEmail: 'Correo electrónico de trabajo del director',
        updateYourEmail: 'Actualiza tu dirección de correo electrónico',
        updateEmail: 'Actualización de la dirección de correo electrónico',
        schoolMailAsDefault: (contactMethodsRoute) =>
            `Antes de seguir adelante, asegúrate de establecer el correo electrónico de tu colegio como método de contacto predeterminado. Puede hacerlo en Configuración > Perfil > <a href="${contactMethodsRoute}">Métodos de contacto</a>.`,
        error: {
            enterPhoneEmail: 'Ingrese un correo electrónico o número de teléfono válido',
            enterEmail: 'Introduce un correo electrónico',
            enterValidEmail: 'Introduzca un correo electrónico válido',
            tryDifferentEmail: 'Por favor intenta con un correo electrónico diferente',
        },
    },
    cardTransactions: {
        notActivated: 'No activado',
        outOfPocket: 'Reembolsable',
        companySpend: 'No reembolsable',
        personalCard: 'Tarjeta personal',
        companyCard: 'Tarjeta corporativa',
        expensifyCard: 'Tarjeta Expensify',
        travelBilling: 'Facturación consolidada de viajes',
        travelCard: 'Tarjeta de viaje',
    },
    distance: {
        addStop: 'Añadir parada',
        address: 'Dirección',
        reuseRoute: 'Reutilizar ruta',
        reusePriorRoute: 'Reutilizar ruta anterior',
        choosePreviousRoute: 'Elige una ruta anterior a continuación:',
        findARoute: 'Buscar ruta',
        lastUsed: ({date}: {date: string}) => `Último uso: ${date}`,
        end: 'Fin',
        waypointDescription: {
            start: 'Comienzo',
            stop: 'Parada',
        },
        mapPending: {
            title: 'Mapa pendiente',
            subtitle: 'El mapa se generará cuando vuelvas a estar en línea',
            onlineSubtitle: 'Un momento mientras configuramos el mapa',
            errorTitle: 'Mapa error',
            errorSubtitle: 'No se pudo cargar el mapa. Por favor, inténtalo de nuevo.',
        },
        error: {
            selectSuggestedAddress: 'Por favor, selecciona una dirección sugerida o usa la ubicación actual',
            mapOrGpsDistanceRequired: {
                title: 'Requerir GPS o introducción en el mapa',
                description: 'Este espacio de trabajo requiere gastos de distancia basados en mapa o con seguimiento por GPS.',
            },
        },
        odometer: {
            startReading: 'Lectura inicial',
            endReading: 'Lectura final',
            saveForLater: 'Guardar para después',
            totalDistance: 'Distancia total',
            startTitle: 'Foto inicial del odómetro',
            endTitle: 'Foto final del odómetro',
            deleteOdometerPhoto: 'Eliminar foto del odómetro',
            deleteOdometerPhotoConfirmation: '¿Estás seguro de que deseas eliminar esta foto del odómetro?',
            startMessageWeb: 'Añade una foto de tu odómetro al <strong>inicio</strong> de tu viaje. Arrastra un archivo aquí o elige uno para subirlo.',
            endMessageWeb: 'Añade una foto de tu odómetro al <strong>final</strong> de tu viaje. Arrastra un archivo aquí o elige uno para subirlo.',
            cameraAccessRequired: 'Se requiere acceso a la cámara para tomar fotos.',
            snapPhotoStart: '<muted-text-label>Haz una foto de tu odómetro al <strong>inicio</strong> de tu viaje.</muted-text-label>',
            snapPhotoEnd: '<muted-text-label>Haz una foto de tu odómetro al <strong>final</strong> de tu viaje.</muted-text-label>',
        },
        commuterExclusion: {
            original: ({formattedDistance}: {formattedDistance: string}) => `Original: ${formattedDistance}`,
            removedCommuterDistance: {
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES]: ({distance}: {distance: string}) => ({
                    one: `Se eliminó ${distance} milla de trayecto al trabajo`,
                    other: `Eliminó ${distance} millas de trayecto al trabajo`,
                }),
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS]: ({distance}: {distance: string}) => ({
                    one: `Se eliminó ${distance} kilómetro de desplazamiento laboral`,
                    other: `Eliminó ${distance} kilómetros de desplazamiento`,
                }),
            },
            systemMessage: ({distance, unit, workspaceDistanceSettingsLink}: {distance: string; unit: string; workspaceDistanceSettingsLink: string}) =>
                `Se eliminaron ${distance} ${unit} de desplazamiento en base a ${workspaceDistanceSettingsLink ? `<a href="${workspaceDistanceSettingsLink}">configuración de distancias del espacio de trabajo</a>` : 'ajustes de distancia del espacio de trabajo'}.`,
        },
    },
    reportCardLostOrDamaged: {
        screenTitle: 'Notificar la pérdida o deterioro de la tarjeta',
        nextButtonLabel: 'Siguiente',
        reasonTitle: '¿Por qué necesitas una tarjeta nueva?',
        cardDamaged: 'Mi tarjeta está dañada',
        cardLostOrStolen: 'He perdido o me han robado la tarjeta',
        confirmAddressTitle: 'Por favor, confirma la dirección postal de tu nueva tarjeta.',
        cardDamagedInfo: 'La nueva tarjeta te llegará en 2-3 días laborables. La tarjeta actual seguirá funcionando hasta que actives la nueva.',
        cardLostOrStolenInfo: 'La tarjeta actual se desactivará permanentemente en cuanto realices el pedido. La mayoría de las tarjetas llegan en pocos días laborables.',
        address: 'Dirección',
        deactivateCardButton: 'Desactivar tarjeta',
        shipNewCardButton: 'Enviar tarjeta nueva',
        addressError: 'La dirección es obligatoria',
        reasonError: 'Se requiere justificación',
        successTitle: '¡Tu nueva tarjeta está en camino!',
        successDescription: 'Tendrás que activarla cuando llegue en unos días hábiles. Mientras tanto, puedes usar una tarjeta virtual.',
    },
    eReceipt: {
        guaranteed: 'eRecibo garantizado',
        transactionDate: 'Fecha de transacción',
    },
    referralProgram: {
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT]: {
            buttonText: 'Inicia un chat y <success><strong>recomienda a un amigo</strong></success>',
            header: 'Inicia un chat, recomienda a un amigo',
            closeAccessibilityLabel: 'Cerrar, iniciar un chat, recomendar a un amigo, banner',
            body: '¿Quieres que tus amigos también usen Expensify? Simplemente inicia un chat con ellos y nosotros nos encargaremos del resto.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SUBMIT_EXPENSE]: {
            buttonText: 'Presenta un gasto y <success><strong>recomienda a tu equipo</strong></success>',
            header: 'Envía un gasto, recomienda a tu equipo',
            closeAccessibilityLabel: 'Cerrar, enviar un gasto, recomendar a tu equipo, banner',
            body: '¿Quieres que tu equipo también use Expensify? Simplemente envíale un gasto y nosotros nos encargaremos del resto.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.REFER_FRIEND]: {
            header: 'Recomienda a un amigo',
            body: '¿Quieres que tus amigos también usen Expensify? Simplemente chatea, paga o divide un gasto con ellos y nosotros nos encargaremos del resto. ¡O simplemente comparte tu enlace de invitación!',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE]: {
            buttonText: 'Recomienda a un amigo',
            header: 'Recomienda a un amigo',
            body: '¿Quieres que tus amigos también usen Expensify? Simplemente chatea, paga o divide un gasto con ellos y nosotros nos encargaremos del resto. ¡O simplemente comparte tu enlace de invitación!',
        },
        copyReferralLink: 'Copiar enlace de invitación',
    },
    systemChatFooterMessage: {
        [CONST.INTRO_CHOICES.MANAGE_TEAM]: ({adminReportName, href}: {adminReportName: string; href: string}) =>
            `Chatea con tu ejecutivo de cuenta en <a href="${href}">${adminReportName}</a> para obtener ayuda`,
        default: `Envía un mensaje a <concierge-link>${CONST.CONCIERGE_CHAT_NAME}</concierge-link> para obtener ayuda con la configuración`,
    },
    violations: {
        allTagLevelsRequired: 'Todas las etiquetas son obligatorias',
        autoReportedRejectedExpense: 'Este gasto fue rechazado.',
        billableExpense: 'La opción facturable ya no es válida',
        cashExpenseWithNoReceipt: (formattedLimit) => `Recibo obligatorio para importes mayores de ${formattedLimit}`,
        categoryNotAllowed: 'Categoría no permitida',
        categoryOutOfPolicy: 'La categoría ya no es válida',
        conversionSurcharge: (surcharge) => `${surcharge}% de recargo aplicado`,
        customUnitOutOfPolicy: 'Tasa inválida para este espacio de trabajo',
        duplicatedTransaction: 'Posible duplicado',
        fieldRequired: 'Los campos del informe son obligatorios',
        futureDate: 'Fecha futura no permitida',
        inactiveVendor: 'El proveedor ya no es válido',
        invoiceMarkup: (invoiceMarkup) => `Incrementado un ${invoiceMarkup}%`,
        maxAge: (maxAge) => `Fecha de más de ${maxAge} días`,
        missingCategory: 'Falta categoría',
        missingComment: 'Descripción obligatoria para la categoría seleccionada',
        missingAttendees: 'Se requieren múltiples asistentes para esta categoría',
        missingTag: (tagName) => `Falta ${tagName ?? 'etiqueta'}`,
        modifiedAmount: (type, displayPercentVariance) => {
            switch (type) {
                case 'distance':
                    return 'Importe difiere del calculado basado en distancia';
                case 'card':
                    return 'Importe mayor al de la transacción de la tarjeta';
                default:
                    if (displayPercentVariance) {
                        return `Importe ${displayPercentVariance}% mayor al del recibo escaneado`;
                    }
                    return 'Importe mayor al del recibo escaneado';
            }
        },
        modifiedDate: 'Fecha difiere del recibo escaneado',
        increasedDistance: (formattedRouteDistance) =>
            formattedRouteDistance ? `La distancia supera la ruta calculada de ${formattedRouteDistance}` : 'La distancia supera la ruta calculada',
        nonExpensiworksExpense: 'Gasto no proviene de Expensiworks',
        overAutoApprovalLimit: (formattedLimit) => `Importe supera el límite de aprobación automática${formattedLimit ? ` de ${formattedLimit}` : ''}`,
        overCategoryLimit: (formattedLimit) => `Importe supera el límite para la categoría${formattedLimit ? ` de ${formattedLimit}/persona` : ''}`,
        overLimit: (formattedLimit) => `Importe supera el límite${formattedLimit ? ` de ${formattedLimit}/persona` : ''}`,
        overTripLimit: (formattedLimit) => `Importe supera el límite${formattedLimit ? ` de ${formattedLimit}/viaje` : ''}`,
        overLimitAttendee: (formattedLimit) => `Importe supera el límite${formattedLimit ? ` de ${formattedLimit}/persona` : ''}`,
        perDayLimit: (formattedLimit) => `Importe supera el límite diario de la categoría${formattedLimit ? ` de ${formattedLimit}/persona` : ''}`,
        receiptNotSmartScanned: 'Detalles del recibo y del gasto añadidos manualmente.',
        receiptRequired: (formattedLimit, category) => {
            if (formattedLimit && category) {
                return `Recibo obligatorio para importes sobre ${formattedLimit} el límite de la categoría`;
            }
            if (formattedLimit) {
                return `Recibo obligatorio para importes sobre ${formattedLimit}`;
            }
            if (category) {
                return 'Recibo obligatorio para importes sobre el límite de la categoría';
            }
            return 'Recibo obligatorio';
        },
        itemizedReceiptRequired: (formattedLimit) => `Recibo detallado requerido${formattedLimit ? ` para importes sobre ${formattedLimit}` : ''}`,
        prohibitedExpense: (prohibitedExpenseTypes) => {
            const preMessage = 'Gastos prohibidos:';
            const getProhibitedExpenseTypeText = (prohibitedExpenseType: string) => {
                switch (prohibitedExpenseType) {
                    case 'alcohol':
                        return `alcohol`;
                    case 'gambling':
                        return `juegos de apuestas`;
                    case 'tobacco':
                        return `tabaco`;
                    case 'adultEntertainment':
                        return `entretenimiento para adultos`;
                    case 'hotelIncidentals':
                        return `gastos adicionales de hotel`;
                    case 'giftCard':
                        return `compras de tarjetas regalo`;
                    case 'handwrittenReceipt':
                        return `recibos escritos a mano`;
                    default:
                        return `${prohibitedExpenseType}`;
                }
            };
            let types: string[] = [];
            if (Array.isArray(prohibitedExpenseTypes)) {
                types = prohibitedExpenseTypes;
            } else if (prohibitedExpenseTypes) {
                types = [prohibitedExpenseTypes];
            }
            if (types.length === 0) {
                return preMessage;
            }
            return `${preMessage} ${types.map(getProhibitedExpenseTypeText).join(', ')}`;
        },
        customRules: (message) => message,
        reviewRequired: 'Revisión requerida',
        rter: (
            brokenBankConnection: boolean,
            isAdmin: boolean,
            isTransactionOlderThan7Days: boolean,
            member?: string,
            rterType?: ValueOf<typeof CONST.RTER_VIOLATION_TYPES>,
            companyCardPageURL?: string,
            connectionLink?: string,
            isPersonalCard?: boolean,
            isMarkAsCash?: boolean,
        ) => {
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_530) {
                return 'No se puede vincular automáticamente el recibo debido a una conexión bancaria interrumpida.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531) {
                return 'No se puede conciliar automáticamente el recibo debido a un problema bancario temporal. Por favor, inténtalo de nuevo más tarde.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH) {
                if (isPersonalCard) {
                    if (!connectionLink) {
                        return 'No se puede hacer la conciliación automática del recibo porque tu conexión bancaria necesita volver a autenticarse.';
                    }
                    return isMarkAsCash
                        ? `No se puede conciliar automáticamente el recibo porque tu conexión bancaria necesita volver a autenticarse. Márcalo como en efectivo para ignorarlo o <a href="${connectionLink}">vuelve a conectar</a> para conciliar el recibo.`
                        : `No se puede conciliar automáticamente el recibo porque tu conexión bancaria necesita volver a autenticarse. <a href="${connectionLink}">Vuelve a conectar</a> para conciliar el recibo.`;
                }
                return isAdmin
                    ? `La conexión bancaria necesita volver a autenticar. <a href="${companyCardPageURL}">Vuelve a conectar para hacer coincidir el recibo</a>`
                    : 'La conexión bancaria necesita volver a autenticarse. Pide a una persona administradora que la vuelva a conectar para que coincida con el recibo.';
            }
            if (isPersonalCard && (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION || brokenBankConnection)) {
                if (!connectionLink) {
                    return 'No se puede vincular automáticamente el recibo debido a una conexión bancaria interrumpida.';
                }
                return isMarkAsCash
                    ? `No se puede conciliar automáticamente el recibo debido a una conexión de tarjeta rota. Márcalo como efectivo para ignorarlo o <a href="${connectionLink}">repara la tarjeta</a> para conciliar el recibo.`
                    : `No se puede asociar automáticamente el recibo debido a una conexión de tarjeta rota. <a href="${connectionLink}">Repara la tarjeta</a> para asociar el recibo.`;
            }
            if (brokenBankConnection || rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION) {
                return isAdmin
                    ? `Conexión bancaria interrumpida. <a href="${companyCardPageURL}">Vuelve a conectar para hacer coincidir el recibo</a>`
                    : 'Conexión bancaria interrumpida. Pide a un administrador que la vuelva a conectar para que coincida con el recibo.';
            }
            if (!isTransactionOlderThan7Days) {
                return isAdmin ? `Pídele a ${member} que lo marque como efectivo o espera 7 días e inténtalo de nuevo` : 'En espera de combinarse con la transacción de tarjeta.';
            }
            return '';
        },
        brokenConnection530Error: 'Recibo pendiente debido a una conexión bancaria rota',
        brokenConnection531Error: 'No se puede conciliar automáticamente el recibo debido a un problema bancario temporal. Por favor, inténtalo de nuevo más tarde.',
        adminBrokenConnectionError: ({workspaceCompanyCardRoute}) =>
            `<muted-text-label>Recibo pendiente debido a una conexión bancaria rota. Por favor, resuélvelo en <a href="${workspaceCompanyCardRoute}">Tarjetas de empresa</a>.</muted-text-label>`,
        memberBrokenConnectionError: 'Recibo pendiente debido a una conexión bancaria rota. Por favor, pide a un administrador del espacio de trabajo que lo resuelva.',
        adminReauthConnectionError: ({workspaceCompanyCardRoute}) =>
            `<muted-text-label>Recibo pendiente porque tu conexión bancaria necesita volver a autenticarse. Por favor, resuélvelo en <a href="${workspaceCompanyCardRoute}">Tarjetas de empresa</a>.</muted-text-label>`,
        memberReauthConnectionError:
            'Recibo pendiente porque tu conexión bancaria necesita volver a autenticarse. Por favor, pide a un administrador del espacio de trabajo que lo resuelva.',
        markAsCashToIgnore: 'Márcalo como efectivo para ignorar y solicitar el pago.',
        smartscanFailed: ({canEdit = true, missingFields = []}: {canEdit?: boolean; missingFields?: string[]}) => {
            if (missingFields.length > 0) {
                const fieldNames: Record<string, string> = {merchant: 'comerciante', date: 'fecha', amount: 'importe'};
                const translated = missingFields.map((f) => fieldNames[f] ?? f);
                const fieldList = translated.join(translated.length > 2 ? ', ' : ' y ');
                const verb = translated.length === 1 ? 'falta' : 'faltan';
                return `No se pudo escanear el recibo — ${verb} ${fieldList}.${canEdit ? ' Introduce los datos manualmente.' : ''}`;
            }
            return `No se pudo escanear el recibo.${canEdit ? ' Introduce los datos manualmente.' : ''}`;
        },
        receiptGeneratedWithAI: 'Posible recibo generado por IA',
        someTagLevelsRequired: (tagName) => `Falta ${tagName ?? 'Tag'}`,
        tagOutOfPolicy: (tagName) => `La etiqueta ${tagName ? `${tagName} ` : ''}ya no es válida`,
        taxAmountChanged: 'El importe del impuesto fue modificado',
        taxOutOfPolicy: (taxName) => `${taxName ?? 'El impuesto'} ya no es válido`,
        taxRateChanged: 'La tasa de impuesto fue modificada',
        taxRequired: 'Falta la tasa de impuesto',
        none: 'Ninguno',
        taxCodeToKeep: 'Elige qué tasa de impuesto quieres conservar',
        tagToKeep: 'Elige qué etiqueta quieres conservar',
        isTransactionReimbursable: 'Elige si la transacción es reembolsable',
        merchantToKeep: 'Elige qué comerciante quieres conservar',
        descriptionToKeep: 'Elige qué descripción quieres conservar',
        categoryToKeep: 'Elige qué categoría quieres conservar',
        isTransactionBillable: 'Elige si la transacción es facturable',
        keepThisOne: 'Mantener éste',
        confirmDetails: 'Confirma los detalles que conservas',
        confirmDuplicatesInfo: 'Los duplicados que no conserves se mantendrán para que el remitente los elimine.',
        confirmDuplicatesRemovedInfo: 'Los duplicados que no conserves se eliminarán.',
        hold: 'Este gasto está retenido',
        resolvedDuplicates: 'resolvió el duplicado',
        companyCardRequired: 'Se requieren compras con la tarjeta de la empresa.',
        noRoute: 'Por favor, selecciona una dirección válida',
        customUnitRateOutOfDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `La tasa solo es válida desde ${startDate} hasta ${endDate}`,
        customUnitRateOutOfDateRangeStartOnly: ({startDate}: {startDate: string}) => `La tasa solo es válida desde ${startDate}`,
        customUnitRateOutOfDateRangeEndOnly: ({endDate}: {endDate: string}) => `La tasa solo es válida hasta ${endDate}`,
        cannotMergeDuplicates: 'Solo puedes combinar gastos en informes en borrador o pendientes. Retíralo e inténtalo de nuevo.',
        cannotMergeCardDuplicates: 'Los gastos con tarjeta no se pueden combinar entre sí. Vuelve atrás y elige Mantener todos.',
        cannotRemoveCardDuplicate: 'Los gastos con tarjeta no se pueden eliminar. Vuelve atrás y conserva el gasto con tarjeta.',
        overCategoryLimitPerNight: (formattedLimit: string) => `Tarifa nocturna superior al límite de categoría de ${formattedLimit}/persona`,
        shortName: {
            allTagLevelsRequired: 'Todas las etiquetas obligatorias',
            autoReportedRejectedExpense: 'Gasto rechazado',
            billableExpense: 'Refacturable ya no válido',
            cashExpenseWithNoReceipt: 'Recibo obligatorio',
            categoryNotAllowed: 'Categoría no permitida',
            categoryOutOfPolicy: 'La categoría ya no es válida',
            companyCardRequired: 'Tarjeta de empresa obligatoria',
            conversionSurcharge: 'Suplemento por conversión aplicado',
            customUnitOutOfPolicy: 'La tasa no es válida para el espacio de trabajo',
            customUnitRateOutOfDateRange: 'Tasa fuera de las fechas válidas',
            duplicatedTransaction: 'Posible duplicado',
            fieldRequired: 'Campo de informe obligatorio',
            futureDate: 'No se permite una fecha futura',
            hold: 'Gasto retenido',
            inactiveVendor: 'El proveedor ya no es válido',
            increasedDistance: 'La distancia supera la ruta',
            invoiceMarkup: 'Factura con recargo',
            itemizedReceiptRequired: 'Se requiere recibo desglosado',
            maxAge: 'Fecha anterior a la antigüedad máxima del gasto',
            missingAttendees: 'Asistentes obligatorios',
            missingCategory: 'Categoría faltante',
            missingComment: 'Descripción obligatoria',
            missingTag: 'Etiqueta faltante',
            modifiedAmount: 'Importe modificado',
            modifiedDate: 'Fecha de modificación',
            noRoute: 'Ruta no válida',
            nonExpensiworksExpense: 'Gasto ajeno a Expensiworks',
            overAutoApprovalLimit: 'Límite de aprobación automática superado',
            overCategoryLimit: 'Límite de categoría superado',
            overLimit: 'Límite excedido',
            overTripLimit: 'Límite de viaje superado',
            perDayLimit: 'Límite diario superado',
            prohibitedExpense: 'Gasto prohibido',
            receiptGeneratedWithAI: 'Posible recibo generado por IA',
            receiptNotSmartScanned: 'Recibo añadido manualmente',
            receiptRequired: 'Recibo obligatorio',
            rter: 'En espera de conciliación de tarjeta',
            smartscanFailed: 'Error al escanear el recibo',
            someTagLevelsRequired: 'Etiqueta obligatoria',
            tagOutOfPolicy: 'Etiqueta ya no válida',
            overLimitAttendee: 'Límite de personas superado',
            customRules: 'Incumplimiento de regla personalizada',
            ruleViolation: 'Incumplimiento de regla',
            taxAmountChanged: 'Importe de impuesto modificado',
            taxOutOfPolicy: 'La tasa de impuestos ya no es válida',
            taxRateChanged: 'Tasa de impuesto modificada',
            taxRequired: 'Falta la tasa de impuesto',
            nonDefaultAmount: 'Importe no predeterminado',
            nonDefaultBillable: 'Configuración no predeterminada de facturación',
            nonDefaultCategory: 'Categoría no predeterminada',
            nonDefaultComment: 'Descripción no predeterminada',
            nonDefaultMerchant: 'Comercio no predeterminado',
            nonDefaultReimbursable: 'Configuración reembolsable no predeterminada',
            nonDefaultTag: 'Etiqueta no predeterminada',
            nonDefaultTax: 'Impuesto no predeterminado',
            nonDefaultVendor: 'Proveedor no predeterminado',
        },
        ruleViolation: {
            fallback: 'Infringe la política de gastos',
            anyExpense: 'Cualquier gasto',
            expense: (adjectives: string) => (adjectives ? `gasto ${adjectives}` : 'Gasto'),
            perDiem: 'Per diem',
            notExpenseType: (expenseType: string) => `no es un(a) ${expenseType}`,
            billable: {enabled: 'Facturable', disabled: 'No facturable'},
            reimbursable: {enabled: 'Reembolsable', disabled: 'No reembolsable'},
            withoutCategory: 'sin categoría',
            fromMerchant: (merchant: string) => `de ${merchant}`,
            notFromMerchant: (merchant: string) => `no de ${merchant}`,
            fromMerchantsContaining: (merchant: string) => `de comerciantes que contengan ${merchant}`,
            notFromMerchantsContaining: (merchant: string) => `no de comercios que contengan ${merchant}`,
            withVendor: (vendor: string) => `con el proveedor ${vendor}`,
            withoutVendor: (vendor: string) => `sin proveedor ${vendor}`,
            fromVendor: (vendor: string) => `de ${vendor}`,
            notFromVendor: (vendor: string) => `no es de ${vendor}`,
            overAmount: (amount: string) => `más de ${amount}`,
            amountOrMore: (amount: string) => `${amount} o más`,
            underAmount: (amount: string) => `menos de ${amount}`,
            amountOrLess: (amount: string) => `${amount} o menos`,
            withoutTag: 'sin etiqueta',
            tagged: (tag: string) => `etiquetado como ${tag}`,
            inCurrency: (currency: string) => `en ${currency}`,
            notInCurrency: (currency: string) => `no en ${currency}`,
            paidInCurrency: (currency: string) => `pagado en ${currency}`,
            notPaidInCurrency: (currency: string) => `no pagado en ${currency}`,
            attachment: 'un archivo adjunto',
            attribute: (attribute: string) => `un/una ${attribute}`,
            withAttributes: (attributes: string) => `con ${attributes}`,
            withoutAttributes: (attributes: string) => `sin ${attributes}`,
            merchantCode: (code: string) => `MCC ${code}`,
            atMerchantCode: (merchantCode: string) => `en ${merchantCode}`,
        },
        nonDefaultAmount: 'El importe difiere del valor predeterminado del espacio de trabajo',
        nonDefaultBillable: 'Refacturable difiere del valor predeterminado del espacio de trabajo',
        nonDefaultCategory: 'La categoría difiere de la predeterminada del espacio de trabajo',
        nonDefaultComment: 'La descripción es diferente de la predeterminada del espacio de trabajo',
        nonDefaultMerchant: 'El comercio difiere del valor predeterminado del espacio de trabajo',
        nonDefaultReimbursable: 'Reembolsable difiere del valor predeterminado del espacio de trabajo',
        nonDefaultTag: 'La etiqueta difiere del valor predeterminado del espacio de trabajo',
        nonDefaultTax: 'El impuesto difiere del valor predeterminado del espacio de trabajo',
        nonDefaultVendor: 'El proveedor es distinto del proveedor predeterminado del espacio de trabajo',
    },
    reportViolations: {
        [CONST.REPORT_VIOLATIONS.FIELD_REQUIRED]: (fieldName) => `${fieldName} es obligatorio`,
        reportContainsExpensesWithViolations: 'El informe contiene gastos con violaciones.',
        reportHasErrors: 'El informe tiene errores.',
    },
    violationDismissal: {
        rter: {
            manual: 'marcó el recibo como pagado en efectivo',
        },
        duplicatedTransaction: {
            manual: 'resolvió el duplicado',
        },
    },
    videoPlayer: {
        play: 'Reproducir',
        pause: 'Pausar',
        fullscreen: 'Pantalla completa',
        playbackSpeed: 'Velocidad',
        expand: 'Expandir',
        mute: 'Silenciar',
        unmute: 'Activar sonido',
        normal: 'Normal',
    },
    exitSurvey: {
        header: 'Antes de irte',
        reasonPage: {
            title: 'Dinos por qué te vas',
            subtitle: 'Antes de irte, por favor dinos por qué te gustaría cambiarte a Expensify Classic.',
        },
        reasons: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Necesito una función que sólo está disponible en Expensify Classic.',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'No entiendo cómo usar New Expensify.',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Entiendo cómo usar New Expensify, pero prefiero Expensify Classic.',
        },
        prompts: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: '¿Qué función necesitas que no esté disponible en New Expensify?',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: '¿Qué estás tratando de hacer?',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: '¿Por qué prefieres Expensify Classic?',
        },
        responsePlaceholder: 'Tu respuesta',
        thankYou: '¡Gracias por tus comentarios!',
        thankYouSubtitle: 'Sus respuestas nos ayudarán a crear un mejor producto para hacer las cosas bien. ¡Muchas gracias!',
        goToExpensifyClassic: 'Cambiar a Expensify Classic',
        offlineTitle: 'Parece que estás atrapado aquí...',
        offline:
            'Parece que estás desconectado. Desafortunadamente, Expensify Classic no funciona sin conexión, pero New Expensify sí. Si prefieres utilizar Expensify Classic, inténtalo de nuevo cuando tengas conexión a internet.',
        quickTip: 'Consejo rápido...',
        quickTipSubTitle: 'Puedes ir directamente a Expensify Classic visitando expensify.com. Márcalo como favorito para tener un acceso directo fácil.',
        bookACall: 'Reservar una llamada',
        bookACallTitle: '¿Desea hablar con un responsable de producto?',
        benefits: {
            [CONST.EXIT_SURVEY.BENEFIT.CHATTING_DIRECTLY]: 'Chat directo sobre gastos e informes',
            [CONST.EXIT_SURVEY.BENEFIT.EVERYTHING_MOBILE]: 'Posibilidad de hacerlo todo desde el móvil',
            [CONST.EXIT_SURVEY.BENEFIT.TRAVEL_EXPENSE]: 'Viajes y gastos a la velocidad del chat',
        },
        bookACallTextTop: 'Al cambiar a Expensify Classic, se perderá:',
        bookACallTextBottom: 'Nos encantaría hablar con usted para entender por qué. Puede concertar una llamada con uno de nuestros jefes de producto para hablar de sus necesidades.',
        takeMeToExpensifyClassic: 'Llévame a Expensify Classic',
        goBackJustOnce: 'Volver solo esta vez',
    },
    systemMessage: {
        mergedWithCashTransaction: 'encontró un recibo para esta transacción',
        mergedExpenseDeleted: 'combinó gastos y movió uno a Eliminados',
    },
    subscription: {
        authenticatePaymentCard: 'Autenticar tarjeta de pago',
        mobileReducedFunctionalityMessage: 'No puedes hacer cambios en tu suscripción en la aplicación móvil.',
        badge: {
            freeTrial: ({count}) => ({
                one: 'Prueba gratuita: queda 1 día',
                other: `Prueba gratuita: quedan ${count} días`,
            }),
        },
        billingBanner: {
            policyOwnerAmountOwed: {
                title: 'Tu información de pago está desactualizada',
                subtitle: (date) => `Actualiza tu tarjeta de pago antes del ${date} para continuar utilizando todas tus herramientas favoritas`,
            },
            policyOwnerAmountOwedOverdue: {
                title: 'No se pudo procesar tu pago',
                subtitle: (date, purchaseAmountOwed) =>
                    date && purchaseAmountOwed
                        ? `No se ha podido procesar tu cargo de ${purchaseAmountOwed} del día ${date}. Por favor, añade una tarjeta de pago para saldar el importe adeudado.`
                        : 'Por favor, añade una tarjeta de pago para saldar el importe adeudado.',
            },
            policyOwnerUnderInvoicing: {
                title: 'Tu información de pago está desactualizada',
                subtitle: (date) => `Tu pago está vencido. Por favor, paga tu factura antes del ${date} para evitar la interrupción del servicio.`,
            },
            policyOwnerUnderInvoicingOverdue: {
                title: 'Tu información de pago está desactualizada',
                subtitle: 'Tu pago está vencido. Por favor, paga tu factura.',
            },
            billingDisputePending: {
                title: 'No se ha podido realizar el cobro a tu tarjeta',
                subtitle: (amountOwed, cardEnding) =>
                    `Has impugnado el cargo ${amountOwed} en la tarjeta terminada en ${cardEnding}. Tu cuenta estará bloqueada hasta que se resuelva la disputa con tu banco.`,
            },
            cardAuthenticationRequired: {
                title: 'Tu tarjeta de pago no ha sido autenticada por completo.',
                subtitle: (cardEnding) => `Completa el proceso de autenticación para activar tu tarjeta de pago que termina en ${cardEnding}.`,
            },
            insufficientFunds: {
                title: 'No se ha podido realizar el cobro a tu tarjeta',
                subtitle: (amountOwed) =>
                    `Tu tarjeta de pago fue rechazada por falta de fondos. Vuelve a intentarlo o añade una nueva tarjeta de pago para liquidar tu saldo pendiente de ${amountOwed}.`,
            },
            cardExpired: {
                title: 'No se ha podido realizar el cobro a tu tarjeta',
                subtitle: (amountOwed) => `Tu tarjeta de pago ha expirado. Por favor, añade una nueva tarjeta de pago para liquidar tu saldo pendiente de ${amountOwed}.`,
            },
            cardExpireSoon: {
                title: 'Tu tarjeta caducará pronto',
                subtitle:
                    'Tu tarjeta de pago caducará a finales de este mes. Haz clic en el menú de tres puntos que aparece a continuación para actualizarla y continuar utilizando todas tus herramientas favoritas.',
            },
            retryBillingSuccess: {
                title: 'Éxito!',
                subtitle: 'Tu tarjeta fue facturada correctamente.',
            },
            retryBillingError: {
                title: 'No se ha podido realizar el cobro a tu tarjeta',
                subtitle:
                    'Antes de volver a intentarlo, llama directamente a tu banco para que autorice los cargos de Expensify y elimine las retenciones. De lo contrario, añade una tarjeta de pago diferente.',
            },
            cardOnDispute: (amountOwed, cardEnding) =>
                `Has impugnado el cargo ${amountOwed} en la tarjeta terminada en ${cardEnding}. Tu cuenta estará bloqueada hasta que se resuelva la disputa con tu banco.`,
            preTrial: {
                title: 'Iniciar una prueba gratuita',
                subtitle: 'El próximo paso es <a href="#">completar la configuración</a> para que tu equipo pueda empezar a enviar gastos.',
            },
            trialStarted: {
                title: ({count}) => ({
                    one: 'Prueba gratuita: ¡queda 1 día!',
                    other: `Prueba gratuita: ¡${count} días!`,
                }),
                badgeTitle: ({count}) => ({
                    one: '¡Queda 1 día!',
                    other: `¡Quedan ${count} días!`,
                }),
                subtitle: 'Añade una tarjeta de pago para seguir utilizando tus funciones favoritas.',
            },
            trialEnded: {
                title: 'Tu prueba gratuita ha terminado',
                subtitle: 'Añade una tarjeta de pago para seguir utilizando tus funciones favoritas.',
            },
            subscriptionExpiringSoon: {
                title: ({date}: {date: string}) => `Tu suscripción termina el ${date}`,
                subtitle: 'Activa la renovación automática para mantener tu precio actual.',
                manage: 'Gestionar',
            },
            earlyDiscount: {
                claimOffer: 'Solicitar oferta',
                subscriptionPageTitle: (discountType) =>
                    `<strong>¡${discountType}% de descuento en tu primer año!</strong> ¡Solo añade una tarjeta de pago y comienza una suscripción anual!`,
                onboardingChatTitle: (discountType) => `Oferta por tiempo limitado: ¡${discountType}% de descuento en tu primer año!`,
                subtitle: (days, hours, minutes, seconds) => `Solicítala en ${days > 0 ? `${days}d : ` : ''}${hours}h : ${minutes}m : ${seconds}s`,
            },
            travelInvoiceOverdue: {title: 'Tu factura de viaje está vencida', subtitle: (date: string) => `Paga tu factura de viaje antes del ${date} para seguir reservando viajes.`},
            travelInvoiceOverdueLocked: {title: 'La reserva de viajes está en pausa', subtitle: 'Tu factura de viaje está vencida. Págala para volver a reservar viajes.'},
        },
        cardSection: {
            title: 'Pago',
            subtitle: 'Añade una tarjeta para pagar tu suscripción a Expensify.',
            addCardButton: 'Añade tarjeta de pago',
            addPaymentCardTitle: 'Añade una tarjeta de pago',
            addCard: 'Añadir tarjeta',
            cardInfo: (name, expiration, currency) => `Nombre: ${name}, Expiración: ${expiration}, Moneda: ${currency}`,
            cardNextPayment: (nextPaymentDate) => `Tu próxima fecha de pago es ${nextPaymentDate}.`,
            cardEnding: (cardNumber) => `Tarjeta terminada en ${cardNumber}`,
            changeCard: 'Cambiar tarjeta de pago',
            changeCurrency: 'Cambiar moneda de pago',
            cardNotFound: 'No se ha añadido ninguna tarjeta de pago',
            retryPaymentButton: 'Reintentar el pago',
            authenticatePayment: 'Autenticar el pago',
            requestRefund: 'Solicitar reembolso',
            requestRefundModal: {
                full: 'Obtener un reembolso es fácil, simplemente baja tu cuenta de categoría antes de la próxima fecha de facturación y recibirás un reembolso. <br /> <br /> Atención: Bajar tu cuenta de categoría significa que tu(s) espacio(s) de trabajo será(n) eliminado(s). Esta acción no se puede deshacer, pero siempre puedes crear un nuevo espacio de trabajo si cambias de opinión.',
                confirm: 'Eliminar y bajar de categoría',
            },
            viewPaymentHistory: 'Ver historial de pagos',
        },
        yourPlan: {
            title: 'Tu plan',
            exploreAllPlans: 'Explorar todos los planes',
            customPricing: 'Precios personalizados',
            asLowAs: (price) => `desde ${price} por miembro activo/mes`,
            pricePerMemberMonth: (price) => `${price} por miembro/mes`,
            pricePerMemberPerMonth: (price) => `${price} por miembro por mes`,
            perMemberMonth: 'por miembro/mes',
            collect: {
                title: 'Recopilar',
                description: 'El plan para pequeñas empresas que te ofrece gestión de gastos, viajes y chat.',
                priceAnnual: (lower, upper) => `Desde ${lower}/miembro activo con la Tarjeta Expensify, ${upper}/miembro activo sin la Tarjeta Expensify.`,
                pricePayPerUse: (lower, upper) => `Desde ${lower}/miembro activo con la Tarjeta Expensify, ${upper}/miembro activo sin la Tarjeta Expensify.`,
                benefit1: 'Escaneo de recibos',
                benefit2: 'Reembolsos',
                benefit3: 'Gestión de tarjetas corporativas',
                benefit4: 'Aprobaciones de gastos y viajes',
                benefit5: 'Reservas y reglas de viaje',
                benefit6: 'Integraciones con QuickBooks/Xero',
                benefit7: 'Chat sobre gastos, reportes y salas',
                benefit8: 'Soporte con IA y asistencia humana',
            },
            control: {
                title: 'Controlar',
                description: 'Gastos, viajes y chat para empresas más grandes.',
                priceAnnual: (lower, upper) => `Desde ${lower}/miembro activo con la Tarjeta Expensify, ${upper}/miembro activo sin la Tarjeta Expensify.`,
                pricePayPerUse: (lower, upper) => `Desde ${lower}/miembro activo con la Tarjeta Expensify, ${upper}/miembro activo sin la Tarjeta Expensify.`,
                benefit1: 'Todo lo incluido en el plan Collect',
                benefit2: 'Flujos de aprobación multinivel',
                benefit3: 'Reglas de gastos personalizadas',
                benefit4: 'Integraciones con ERP (NetSuite, Sage Intacct, Oracle, Certinia)',
                benefit5: 'Integraciones con RR. HH. (Gusto, TriNet, Workday)',
                benefit6: 'SAML/SSO',
                benefit7: 'Informes y análisis personalizados',
                benefit8: 'Presupuestación',
            },
            thisIsYourCurrentPlan: 'Este es tu plan actual',
            downgrade: 'Reducir a Collect',
            upgrade: 'Actualizar a Control',
            addMembers: 'Agregar miembros',
            saveWithExpensifyTitle: 'Ahorra con la Tarjeta Expensify',
            saveWithExpensifyDescription: 'Utiliza nuestra calculadora de ahorro para ver cómo el reembolso en efectivo de la Tarjeta Expensify puede reducir tu factura de Expensify',
            saveWithExpensifyButton: 'Más información',
            plan: 'Plan',
        },
        compareModal: {
            comparePlans: 'Comparar planes',
            subtitle: `<muted-text>Desbloquea las funciones que necesitas con el plan adecuado para ti. <a href="${CONST.PRICING}">Consulta nuestra página de precios</a> para ver un desglose completo de las funciones de cada uno de nuestros planes.</muted-text>`,
        },
        details: {
            title: 'Datos de suscripción',
            annual: 'Suscripción anual',
            creditBalance: 'Saldo de crédito',
            taxExempt: 'Solicitar estado de exención de impuestos',
            taxExemptEnabled: 'Exento de impuestos',
            payPerUse: 'Pago por uso',
            subscriptionSize: 'Tamaño de suscripción',
            zeroCommitment: 'Compromiso cero con la tarifa de suscripción anual reducida',
        },
        subscriptionSize: {
            title: 'Tamaño de suscripción',
            yourSize: 'El tamaño de tu suscripción es el número de plazas abiertas que puede ocupar cualquier miembro activo en un mes determinado.',
            eachMonth:
                'Cada mes, tu suscripción cubre hasta el número de miembros activos establecido anteriormente. Cada vez que aumentes el tamaño de tu suscripción, iniciarás una nueva suscripción de 12 meses con ese nuevo tamaño.',
            note: 'Nota: Un miembro activo es cualquiera que haya creado, editado, enviado, aprobado, reembolsado, o exportado datos de gastos vinculados al espacio de trabajo de tu empresa.',
            confirmDetails: 'Confirma los datos de tu nueva suscripción anual:',
            subscriptionSize: 'Tamaño de suscripción',
            activeMembers: (size) => `${size} miembros activos/mes`,
            subscriptionRenews: 'Renovación de la suscripción',
            youCantDowngrade: 'No puedes bajar de categoría durante tu suscripción anual.',
            youAlreadyCommitted: (size, date) =>
                `Ya se ha comprometido a un tamaño de suscripción anual de ${size} miembros activos al mes hasta el ${date}. Puede cambiar a una suscripción de pago por uso en ${date} desactivando la auto-renovación.`,
            error: {
                size: 'Por favor ingrese un tamaño de suscripción valido',
                sameSize: 'Por favor, introduce un número diferente al de tu subscripción actual',
            },
        },
        paymentCard: {
            addPaymentCard: 'Añade tarjeta de pago',
            enterPaymentCardDetails: 'Introduce los datos de tu tarjeta de pago',
            security: 'Expensify es PCI-DSS obediente, utiliza cifrado a nivel bancario, y emplea infraestructura redundante para proteger tus datos.',
            learnMoreAboutSecurity: 'Obtén más información sobre nuestra seguridad.',
        },
        expensifyCode: {
            title: 'Código Expensify',
            discountCode: 'Código de descuento',
            enterCode: 'Introduce un código Expensify para aplicarlo a tu suscripción.',
            discountMessage: (promoDiscount: string, validBillingCycles: string) =>
                `Obtendrás un ${promoDiscount}% de descuento en tus próximos ${validBillingCycles ? `${validBillingCycles} ` : ''}cargos de facturación.`,
            apply: 'Aplicar',
            error: {
                invalid: 'Este código no es válido',
            },
        },
        paymentHistory: {
            title: 'Ver historial de pagos',
            subtitle: 'Tu historial completo de pagos mensuales cargados a esta cuenta.',
            payments: 'Pagos',
            inclTax: 'incl. impuestos',
            empty: 'Aún no hay pagos.',
            activeUsers: ({count}: {count: number}) => ({
                one: '1 usuario activo',
                other: `${count} usuarios activos`,
            }),
            members: ({count}: {count: number}) => ({
                one: '1 miembro',
                other: `${count} miembros`,
            }),
            state: {paid: 'Pagado', cleared: 'Borrado', failed: 'Error', refunded: 'Reembolsado', disputed: 'En disputa', balanceTransfer: 'Transferencia de saldo'},
            details: 'Detalles del pago',
            badge: {
                balanceTransferTo: ({email}: {email: string}) => `Transferencia de saldo a ${email}`,
                balanceTransferFrom: ({email}: {email: string}) => `Transferencia de saldo de ${email}`,
                disputedPending: ({date}: {date: string}) => `En disputa el ${date} (Pendiente)`,
                disputedRefunded: ({date}: {date: string}) => `En disputa el ${date} (Reembolsado)`,
                disputedClosed: ({date}: {date: string}) => `En disputa el ${date} (Cerrado)`,
                refundedOn: ({date}: {date: string}) => `Reembolsado el ${date}`,
                refundedAmountOn: ({amount, date}: {amount: string; date: string}) => `Reembolsado ${amount} el ${date}`,
            },
            billedTo: 'Facturado a',
            activity: 'Actividad',
            findActiveUser: 'Buscar un usuario activo',
            findMember: 'Buscar un miembro',
            viewReceipt: 'Ver recibo',
            viewInvoice: 'Ver factura',
        },
        subscriptionSettings: {
            title: 'Configuración de suscripción',
            annual: 'Anual',
            autoRenew: 'Auto-renovación',
            autoIncrease: 'Auto-incremento',
            disableAutoRenew: 'Desactivar auto-renovación',
            helpUsImprove: 'Ayúdanos a mejorar Expensify',
            whatsMainReason: '¿Cuál es la razón principal por la que deseas desactivar la auto-renovación?',
            renewsOn: (date) => `Se renovará el ${date}.`,
            pricingConfiguration: 'El precio depende de la configuración. Para obtener el precio más bajo, elige una suscripción anual y obtén la Tarjeta Expensify.',
            learnMore: (hasAdminsRoom: boolean) =>
                `<muted-text>Obtén más información en nuestra <a href="${CONST.PRICING}">página de precios</a> o chatea con nuestro equipo en tu ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">Sala #admins.</a>` : 'sala #admins.'}</muted-text>`,
            estimatedPrice: 'Precio estimado',
            changesBasedOn: 'Esto varía según el uso de tu Tarjeta Expensify y las opciones de suscripción que elijas a continuación.',
            collectBillingDescription: 'Los espacios de trabajo del plan Collect se facturan mensualmente por miembro, sin compromiso anual.',
            pricing: 'Precios',
            subscriptionType: 'Tipo de suscripción',
            memberCount: ({count}: {count: number}) => ({
                one: '1 miembro',
                other: `${count} miembros`,
            }),
            sizeNotSet: `<muted-text-label>Si no estableces ahora el tamaño de tu suscripción, lo configuraremos automáticamente según el número de miembros activos de tu primer mes. <a href="${CONST.PRICING}">Más información</a></muted-text-label>`,
            expensifyCodeApplied: (code: string) => `${code} aplicado`,
            addExpensifyCode: 'Añade código de Expensify',
            saveWithAnnualSubscription: 'Ahorra con una suscripción anual',
            autoIncreaseDescription: (amountWithCurrency: string) =>
                `Ahorra hasta ${amountWithCurrency}/mes por cada miembro activo. Se añadirán plazas adicionales automáticamente cuando los usuarios activos superen tu suscripción, ampliando tu fecha de finalización anual.`,
            annualSavingsDescription: (hasAdminsRoom: boolean) =>
                `<muted-text>Para obtener el precio más bajo, elige una suscripción anual y consigue la Tarjeta Expensify. Más información en nuestra <a href="${CONST.PRICING}">página de precios</a> o chatea con nuestro equipo en tu ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">Sala #admins.</a>` : 'sala #admins.'}</muted-text>`,
            secretExpensifyCodeApplied: 'Código de Expensify aplicado',
        },
        cancelSubscription: {
            title: 'Cancelar suscripción',
            subtitle: '¿Cuál es la razón principal por la que solicitas cancelar tu suscripción?',
            subscriptionCanceled: {
                title: 'Suscripción cancelada',
                subtitle: 'Tu suscripción anual ha sido cancelada.',
                info: 'Ya puedes seguir utilizando tu(s) espacio(s) de trabajo en la modalidad de pago por uso.',
                preventFutureActivity: (workspacesListRoute) =>
                    `Si quieres evitar actividad y cargos futuros, debes <a href="${workspacesListRoute}">eliminar tu(s) espacio(s) de trabajo.</a> Ten en cuenta que cuando elimines tu(s) espacio(s) de trabajo, se te cobrará cualquier actividad pendienteque se haya incurrido durante el mes en curso.`,
                preventFutureActivityWithArchive: (workspacesListRoute: string) =>
                    `Para evitar actividad y cargos futuros, <a href="${workspacesListRoute}">archiva todos tus espacios de trabajo de pago</a>. Los espacios de trabajo archivados con actividad facturable durante el mes en curso seguirán incluidos en tu factura.`,
            },
            requestSubmitted: {
                title: 'Solicitud enviada',
                subtitle:
                    'Gracias por hacernos saber que deseas cancelar tu suscripción. Estamos revisando tu solicitud y nos comunicaremos contigo en breve a través de tu chat con <concierge-link>Concierge</concierge-link>.',
            },
            acknowledgement: `Al solicitar la cancelación, reconozco y acepto que Expensify no tiene ninguna obligación de conceder dicha solicitud en virtud de las <a href=${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}>Condiciones de Servicio</a> de Expensify u otro acuerdo de servicios aplicable entre Expensify y yo, y que Expensify se reserva el derecho exclusivo a conceder dicha solicitud.`,
        },
    },
    feedbackSurvey: {
        tooLimited: 'Hay que mejorar la funcionalidad',
        tooExpensive: 'Demasiado caro',
        inadequateSupport: 'Atención al cliente inadecuada',
        businessClosing: 'Cierre, reducción, o adquisición de la empresa',
        additionalInfoTitle: '¿A qué software está migrando y por qué?',
        additionalInfoInputLabel: 'Tu respuesta',
    },
    roomChangeLog: {
        updateRoomDescription: 'establece la descripción de la sala a:',
        clearRoomDescription: 'la descripción de la habitación ha sido borrada',
        changedRoomAvatar: 'Cambió el avatar de la sala',
        removedRoomAvatar: 'Eliminó el avatar de la sala',
    },
    delegate: {
        switchAccount: 'Cambiar de cuenta:',
        switch: 'Cambiar',
        copilot: 'Copiloto',
        copilotDelegatedAccess: 'Copilot: Acceso delegado',
        copilotDelegatedAccessDescription: 'Permite que otros miembros y agentes accedan a tu cuenta.',
        learnMoreAboutDelegatedAccess: 'Más información sobre acceso delegado',
        addCopilot: 'Añade un copiloto',
        membersCanAccessYourAccount: 'Estos miembros pueden acceder a tu cuenta:',
        youCanAccessTheseAccounts: 'Puedes acceder a estas cuentas:',
        role: (role) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Completo';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Limitado';
                default:
                    return '';
            }
        },
        genericError: '¡Ups! Ha ocurrido un error. Por favor, inténtalo de nuevo.',
        onBehalfOfMessage: (delegator) => `en nombre de ${delegator}`,
        accessLevel: 'Nivel de acceso',
        confirmCopilot: 'Confirma tu copiloto a continuación.',
        accessLevelDescription: 'Elige un nivel de acceso a continuación. Tanto el acceso Completo como el Limitado permiten a los copilotos ver todas las conversaciones y gastos.',
        roleDescription: (role) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Permite a otro miembro realizar todas las acciones en tu cuenta, en tu nombre. Incluye chat, presentaciones, aprobaciones, pagos, actualizaciones de configuración y más.';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Permite a otro miembro realizar la mayoría de las acciones en tu cuenta, en tu nombre. Excluye aprobaciones, pagos, rechazos y retenciones.';
                default:
                    return '';
            }
        },
        removeCopilot: 'Eliminar copiloto',
        removeCopilotConfirmation: '¿Estás seguro de que quieres eliminar este copiloto?',
        removeCopilotAccess: 'Eliminar mi acceso de copiloto',
        removeCopilotAccessTitle: '¿Eliminar acceso de copiloto?',
        removeCopilotAccessConfirmation: (delegatorName) =>
            `¿Estás seguro de que quieres eliminar tu acceso de copiloto a la cuenta de Expensify de ${delegatorName}? Esta acción no se puede deshacer.`,
        removeCopilotAccessConfirm: 'Eliminar acceso',
        changeAccessLevel: 'Cambiar nivel de acceso',
        makeSureItIsYou: 'Vamos a asegurarnos de que eres tú',
        enterSecurityCode: (contactMethod: string) => `Introduce el código de seguridad enviado a ${contactMethod} para añadir un copiloto. Debería llegar en uno o dos minutos.`,
        enterSecurityCodeUpdate: (contactMethod: string) => `Introduce el código de seguridad enviado a ${contactMethod} para actualizar tu copiloto.`,
        notAllowed: 'No tan rápido...',
        noAccessMessage: 'Como copiloto, no tienes acceso a esta página. ¡Lo sentimos!',
        notAllowedMessage: (accountOwnerEmail) =>
            `Como <a href="${CONST.DELEGATE_ROLE_HELP_DOT_ARTICLE_LINK}">copiloto</a> de ${accountOwnerEmail}, no tienes permiso para realizar esta acción. ¡Lo siento!`,
        copilotAccess: 'Acceso a Copilot',
        leaveAccount: 'Abandonar cuenta',
        leaveAccountConfirmationText: 'Volverás a tu propia cuenta. No cerrarás sesión por completo.',
    },
    debug: {
        debug: 'Depuración',
        details: 'Detalles',
        JSON: 'JSON',
        reportActions: 'Acciones',
        reportActionPreview: 'Previa',
        nothingToPreview: 'Nada que previsualizar',
        editJson: 'Editar JSON:',
        preview: 'Previa:',
        missingProperty: ({propertyName}: {propertyName: string}) => `Falta ${propertyName}`,
        invalidProperty: ({propertyName, expectedType}: {propertyName: string; expectedType: string}) => `Propiedad inválida: ${propertyName} - Esperado: ${expectedType}`,
        invalidValue: ({expectedValues}: {expectedValues: string}) => `Valor inválido - Esperado: ${expectedValues}`,
        missingValue: 'Valor en falta',
        createReportAction: 'Crear acción de informe',
        reportAction: 'Acciones del informe',
        report: 'Informe',
        transaction: 'Transacción',
        violations: 'Violaciones',
        transactionViolation: 'Violación de transacción',
        hint: 'Los cambios de datos no se enviarán al backend',
        textFields: 'Campos de texto',
        numberFields: 'Campos numéricos',
        booleanFields: 'Campos booleanos',
        constantFields: 'Campos constantes',
        dateTimeFields: 'Campos de fecha y hora',
        date: 'Fecha',
        time: 'Hora',
        none: 'Ninguno',
        visibleInLHN: 'Visible en LHN',
        GBR: 'GBR',
        RBR: 'RBR',
        true: 'verdadero',
        false: 'falso',
        viewReport: 'Ver Informe',
        viewTransaction: 'Ver transacción',
        createTransactionViolation: 'Crear infracción de transacción',
        reasonVisibleInLHN: {
            hasDraftComment: 'Tiene comentario en borrador',
            hasGBR: 'Tiene GBR',
            hasRBR: 'Tiene RBR',
            pinnedByUser: 'Fijado por el miembro',
            hasIOUViolations: 'Tiene violaciones de IOU',
            hasAddWorkspaceRoomErrors: 'Tiene errores al agregar sala de espacio de trabajo',
            isUnread: 'No leído (modo de enfoque)',
            isArchived: 'Archivado (modo más reciente)',
            isSelfDM: 'Es un mensaje directo propio',
            isFocused: 'Está temporalmente enfocado',
        },
        reasonGBR: {
            hasJoinRequest: 'Tiene solicitud de unión (sala de administrador)',
            isUnreadWithMention: 'No leído con mención',
            isWaitingForAssigneeToCompleteAction: 'Esperando a que el asignado complete la acción',
            hasChildReportAwaitingAction: 'Informe secundario pendiente de acción',
            hasUnresolvedCardFraudAlert: 'Tiene una alerta de fraude de tarjeta sin resolver',
            hasDEWApproveFailed: 'La aprobación DEW ha fallado',
        },
        reasonRBR: {
            hasErrors: 'Tiene errores en los datos o las acciones del informe',
            hasViolations: 'Tiene violaciones',
            hasTransactionThreadViolations: 'Tiene violaciones de hilo de transacciones',
        },
        indicatorStatus: {
            theresAReportAwaitingAction: 'Hay un informe pendiente de acción',
            theresAReportWithErrors: 'Hay un informe con errores',
            theresAWorkspaceWithCustomUnitsErrors: 'Hay un espacio de trabajo con errores en las unidades personalizadas',
            theresAProblemWithAWorkspaceMember: 'Hay un problema con un miembro del espacio de trabajo',
            theresAProblemWithAWorkspaceReimbursementExport: 'Hubo un problema con la configuración de exportación de la conexión del espacio de trabajo.',
            theresAProblemWithAContactMethod: 'Hay un problema con un método de contacto',
            aContactMethodRequiresVerification: 'Un método de contacto requiere verificación',
            theresAProblemWithAPaymentMethod: 'Hay un problema con un método de pago',
            theresAProblemWithAWorkspace: 'Hay un problema con un espacio de trabajo',
            theresAProblemWithYourReimbursementAccount: 'Hay un problema con tu cuenta de reembolso',
            theresABillingProblemWithYourSubscription: 'Hay un problema de facturación con tu suscripción',
            yourSubscriptionHasBeenSuccessfullyRenewed: 'Tu suscripción se ha renovado con éxito',
            theresWasAProblemDuringAWorkspaceConnectionSync: 'Hubo un problema durante la sincronización de la conexión del espacio de trabajo',
            theresAProblemWithYourWallet: 'Hay un problema con tu billetera',
            theresAProblemWithYourWalletTerms: 'Hay un problema con los términos de tu billetera',
            aBankAccountIsLocked: 'Una cuenta bancaria está bloqueada',
            completeHrSetup: 'Completa la configuración de RR. HH.',
            theresAProblemWithAnHRConnection: 'Hay un problema con una conexión de RR. HH.',
            theresAProblemWithYourAgent: 'Hay un problema con tu(s) agente(s)',
            theresAProblemWithAGmailConnection: 'Hay un problema con una conexión de Gmail',
        },
    },
    emptySearchView: {
        takeATestDrive: 'Haz una prueba',
    },
    migratedUserWelcomeModal: {
        title: '¡Bienvenido a New Expensify!',
        subtitle: 'Tiene todo lo que te encanta de nuestra experiencia clásica con un montón de mejoras para hacerte la vida aún más fácil:',
        confirmText: '¡Vamos!',
        helpText: 'Prueba la demo de 2 minutos',
        features: {
            search: 'Búsqueda más potente en móviles, web y ordenadores',
            concierge: 'Concierge AI integrada para ayudarte a automatizar tus gastos',
            chat: 'Chatea en tus gastos para resolver cualquier duda rápidamente.',
        },
    },
    submitPlanWelcomeModal: {
        title: '¿Quieres un plan de empleado GRATIS?',
        description: 'No esperes a que tu empresa use Expensify. Creamos un plan gratuito solo para ti:',
        confirmText: 'Obtener el plan gratuito',
        dismissText: 'No, gracias',
        features: {
            getReimbursed: 'Recibe tus reembolsos más rápido, directamente en Expensify',
            buildReports: 'Crea informes de gastos en segundos',
            categorize: 'Clasifica tus gastos',
            inviteBoss: 'Invita a tu jefe cuando estés listo',
        },
    },
    productMarketingWindow: {
        insights: {heading: 'Información: tus gastos, explicados.', body: 'Averigua adónde va tu dinero, qué retrasa tu cierre y las cifras detrás de todo ello con un solo clic.'},
        tryItOut: 'Pruébalo',
    },
    productTrainingTooltip: {
        conciergeLHNGBR: '<tooltip>¡Comienza <strong>aquí</strong>!</tooltip>',
        accountSwitcher: '<tooltip>¡Ahora puedes copilotar en otra cuenta!</tooltip>',
        outstandingFilter: '<tooltip>Filtra los gastos\nque <strong>necesitan aprobación</strong></tooltip>',
        scanTestDriveTooltip: '<tooltip>¡Envía este recibo para\n<strong>completar la prueba</strong>!</tooltip>',
        gpsTooltip: '<tooltip>¡Seguimiento por GPS en curso! Cuando termines, detén el seguimiento a continuación.</tooltip>',
        hasFilterNegation: '<tooltip>Busca gastos sin recibos usando <strong>-has:receipt</strong>.</tooltip>',
        mileageRateAutoUpdated: '<tooltip>Hemos actualizado la tasa según tu fecha de viaje.</tooltip>',
        markAllAsRead: '<tooltip>Haz clic derecho para <strong>marcar todo como leído</strong>.</tooltip>',
        markAllAsReadTouchScreen: '<tooltip>Mantén pulsado para <strong>marcar todo como leído</strong>.</tooltip>',
        connectionsMoved: 'Todas tus conexiones en un solo lugar',
    },
    discardChangesConfirmation: {
        title: '¿Descartar cambios?',
        body: '¿Estás seguro de que quieres descartar los cambios que hiciste?',
        confirmText: 'Descartar cambios',
    },
    scheduledCall: {
        book: {
            title: 'Programar llamada',
            description: 'Encuentra un horario que funcione para ti.',
            slots: ({date}) => `<muted-text>Horarios disponibles para el <strong>${date}</strong></muted-text>`,
        },
        confirmation: {
            title: 'Confirmar llamada',
            description: 'Asegúrate de que los detalles a continuación sean correctos. Una vez que confirmes la llamada, enviaremos una invitación con más información.',
            setupSpecialist: 'Tu ejecutivo de cuenta',
            meetingLength: 'Duración de la reunión',
            dateTime: 'Fecha y hora',
            minutes: '30 minutos',
        },
        callScheduled: 'Llamada programada',
    },
    autoSubmitModal: {
        title: '¡Todo claro y enviado!',
        description: 'Se han solucionado todas las advertencias e infracciones, así que:',
        submittedExpensesTitle: 'Estos gastos han sido enviados',
        submittedExpensesDescription: 'Estos gastos se han enviado a tu aprobador pero aún se pueden editar hasta que sean aprobados.',
        pendingExpensesTitle: 'Los gastos pendientes se han movido',
        pendingExpensesDescription: 'Todo gasto de tarjeta pendiente se ha movido a un informe separado hasta que sea contabilizado.',
    },
    testDrive: {
        quickAction: {
            takeATwoMinuteTestDrive: 'Haz una prueba de 2 minutos',
        },
        banner: {
            currentlyTestDrivingExpensify: 'Actualmente estás probando Expensify',
            readyForTheRealThing: '¿Listo para la versión real?',
            getStarted: 'Comenzar',
        },
        employeeInviteMessage: (name) =>
            `# ${name} te invitó a probar Expensify\n\n¡Hola! Acabo de conseguirnos *3 meses gratis* para probar Expensify, la forma más rápida de gestionar gastos.\n\nAquí tienes un *recibo de prueba* para mostrarte cómo funciona:`,
    },
    export: {
        downloadStatementPDF: 'Descargar extracto',
        basicExport: 'Exportar básico',
        reportLevelExport: 'Todos los datos - a nivel de informe',
        expenseLevelExport: 'Todos los datos - a nivel de gasto',
        multipleTaxExport: 'Exportación canadiense de impuestos múltiples',
        reconciliationAllExpenses: 'Conciliación - Todos los gastos',
        exportInProgress: 'Exportación en curso',
        conciergeWillSend: 'Concierge te enviará el archivo en breve.',
        currentView: 'Vista actual',
        currentViewGroupsOnly: 'Vista actual (solo grupos)',
        convertedCurrency: 'Divisa convertida',
        taxCurrency: 'Divisa del impuesto',
        totalPerAttendeeCurrency: 'Divisa por asistente',
        reportCurrency: 'Divisa del informe',
        reimbursableCurrency: 'Divisa reembolsable',
        nonReimbursableCurrency: 'Divisa no reembolsable',
        debitedCurrency: 'Divisa debitada',
        reimbursedCurrency: 'Divisa reembolsada',
    },
    exportDownload: {
        preparingTitle: 'Preparando descarga...',
        preparingBody: 'Puedes esperar a que termine la descarga o Concierge puede enviártelo por chat.',
        sendFromConcierge: 'Envíame el archivo cuando esté listo',
        conciergeTitle: '¡Por supuesto!',
        conciergeBody: 'Concierge te enviará un mensaje cuando el archivo esté listo.',
        goToConcierge: 'Ir a Concierge',
        dismiss: 'Descartar',
        readyTitle: '¡Tu archivo está listo!',
        readyBody: 'Si no se descargó automáticamente, usa el botón de abajo.',
        downloadFile: 'Descargar archivo',
        failedTitle: 'Exportación fallida',
        csvFailedBody: 'No se pudo completar la exportación. Inténtalo de nuevo más tarde.',
        pdfFailedBody: 'Your file could not be generated. Try again, or reach out to Concierge for help.',
        receiptsFailedBody: 'No se pudieron descargar los recibos. Inténtalo de nuevo más tarde.',
        noReceiptsTitle: 'No hay recibos para descargar',
        noReceiptsBody: 'Ninguno de los gastos en este informe tiene recibos descargables.',
        receiptsPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} de ${total} recibos se exportaron correctamente. Si no se descargó automáticamente, usa el botón de abajo.`,
        readyPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} of ${total} reports exported. If it didn't automatically download, use the button below. See which reports failed in <concierge-link>Concierge</concierge-link>.`,
        close: 'Cerrar',
        truncatedBody: '¡Atención! Esta exportación era demasiado grande y se ha limitado a los primeros 50.000 informes que coincidían con tu búsqueda.',
    },
    openAppFailureModal: {
        title: 'Algo salió mal...',
        subtitle: `No hemos podido cargar todos sus datos. Hemos sido notificados y estamos investigando el problema. Si esto persiste, por favor comuníquese con`,
        refreshAndTryAgain: 'Actualizar e intentar de nuevo',
    },
    cloudflareChallengeModal: {
        title: 'Control de seguridad',
        body: 'Complete el control para continuar',
    },
    domain: {
        notVerified: 'No verificado',
        accountMergeRequests: 'Solicitudes de fusión de cuentas',
        retry: 'Reintentar',
        requestSent: 'Solicitud enviada',
        requestAccessError: 'No pudimos enviar tu solicitud. Por favor, inténtalo de nuevo.',
        verifyDomain: {
            title: 'Verificar dominio',
            beforeProceeding: ({domainName}: {domainName: string}) =>
                `Antes de continuar, verifica que eres propietario de <strong>${domainName}</strong> actualizando su configuración DNS.`,
            accessYourDNS: ({domainName}: {domainName: string}) => `Accede a tu proveedor de DNS y abre la configuración DNS de <strong>${domainName}</strong>.`,
            addTXTRecord: 'Añade el siguiente registro TXT:',
            saveChanges: 'Guarda los cambios y vuelve aquí para verificar tu dominio.',
            youMayNeedToConsult: `Es posible que necesites consultar con el servicio informático de tu organización para completar la verificación. <a href="${CONST.DOMAIN_VERIFICATION_HELP_URL}">Más información</a>.`,
            warning:
                'Después de la verificación, todos los miembros de Expensify en tu dominio recibirán un correo electrónico informando que sus cuentas serán gestionadas bajo tu dominio.',
            codeFetchError: 'No se pudo obtener el código de verificación',
            genericError: 'No pudimos verificar tu dominio. Por favor, inténtalo de nuevo y contacta con Concierge si el problema persiste.',
        },
        domainVerified: {
            title: 'Dominio verificado',
            header: '¡Wooo! Tu dominio ha sido verificado',
            description: ({domainName}: {domainName: string}) =>
                `<muted-text><centered-text>El dominio <strong>${domainName}</strong> se ha verificado correctamente y ahora puedes configurar SAML y otras funciones de seguridad.</centered-text></muted-text>`,
        },
        saml: 'SAML',
        samlFeatureList: {
            title: 'Inicio de sesión único SAML (SSO)',
            subtitle: ({domainName}: {domainName: string}) =>
                `<muted-text><a href="${CONST.SAML_HELP_URL}">SAML SSO</a> es una función de seguridad que te da más control sobre cómo los miembros con correos <strong>${domainName}</strong> inician sesión en Expensify. Para habilitarla, deberás verificarte como administrador autorizado de la empresa.</muted-text>`,
            fasterAndEasierLogin: 'Inicio de sesión más rápido y sencillo',
            moreSecurityAndControl: 'Más seguridad y control',
            onePasswordForAnything: 'Una sola contraseña para todo',
        },
        goToDomain: 'Ir al dominio',
        samlLogin: {
            title: 'Inicio de sesión SAML',
            subtitle: `<muted-text>Configura el inicio de sesión de los miembros con <a href="${CONST.SAML_HELP_URL}">Inicio de sesión único SAML (SSO)</a>.</muted-text>`,
            enableSamlLogin: 'Habilitar inicio de sesión SAML',
            allowMembers: 'Permitir que los miembros inicien sesión con SAML.',
            requireSamlLogin: 'Requerir inicio de sesión SAML',
            anyMemberWillBeRequired: 'Cualquier miembro que haya iniciado sesión con un método diferente deberá volver a autenticarse usando SAML.',
            enableError: 'No se pudo actualizar la configuración de habilitación de SAML',
            requireError: 'No se pudo actualizar la configuración de requerimiento de SAML',
            disableSamlRequired: 'Deshabilitar requisito de SAML',
            oktaWarningPrompt: '¿Estás seguro? Esto también deshabilitará Okta SCIM.',
            requireWithEmptyMetadataError: 'Por favor, añade los metadatos del Proveedor de Identidad a continuación para habilitar',
            pleaseDisableTwoFactorAuth: (twoFactorAuthSettingsUrl: string) =>
                `<muted-text>Por favor, deshabilita <a href="${twoFactorAuthSettingsUrl}">forzar la autenticación de dos factores</a> para habilitar el inicio de sesión con SAML.</muted-text>`,
        },
        samlConfigurationDetails: {
            title: 'Detalles de configuración de SAML',
            subtitle: 'Utiliza estos detalles para configurar SAML.',
            identityProviderMetadata: 'Metadatos del proveedor de identidad',
            entityID: 'ID de entidad',
            nameIDFormat: 'Formato de ID de nombre',
            loginUrl: 'URL de inicio de sesión',
            acsUrl: 'URL ACS (Assertion Consumer Service)',
            logoutUrl: 'URL de cierre de sesión',
            sloUrl: 'URL SLO (Single Logout)',
            serviceProviderMetaData: 'Metadatos del proveedor de servicios',
            oktaScimToken: 'Token SCIM de Okta',
            revealToken: 'Revelar token',
            fetchError: 'No se pudieron obtener los detalles de configuración de SAML',
            setMetadataGenericError: 'No se pudieron establecer los metadatos de SAML',
        },
        accessRestricted: {
            headerTitle: 'Acceso restringido',
            title: 'Verificación requerida',
            description: (domainName: string) =>
                `<muted-text><centered-text>Por favor, verifícate como administrador autorizado de la empresa para <strong>${domainName}</strong> o solicita acceso a los administradores existentes.</centered-text></muted-text>`,
            requestAdminAccess: 'Solicitar acceso de administrador',
            verifyYourself: 'Verifícate',
        },
        addDomain: {
            title: 'Añadir dominio',
            subtitle: 'Introduce el nombre del dominio privado al que deseas acceder (por ejemplo, expensify.com).',
            domainName: 'Nombre de dominio',
            newDomain: 'Nuevo dominio',
            alreadyHaveAccessError: 'Este dominio ya existe en tu cuenta.',
        },
        domainAlreadyExists: {
            headerTitle: 'El dominio ya existe',
            title: 'Dominio ya configurado. ¿Solicitar acceso?',
            description: 'Alguien ya configuró este dominio en Expensify. ¿Quieres solicitar acceso de administrador?',
            requestAccess: 'Solicitar acceso de administrador',
        },
        domainAdded: {
            title: 'Dominio añadido',
            description: 'A continuación, deberás verificar la propiedad del dominio y ajustar tu configuración de seguridad.',
            configure: 'Configurar',
        },
        enhancedSecurity: {
            title: 'Seguridad mejorada',
            subtitle: 'Solicita que los miembros de tu dominio inicien sesión mediante inicio de sesión único, restringe la creación de espacios de trabajo y más.',
            enable: 'Habilitar',
        },
        domainAdmins: 'Administradores de dominio',
        admins: {
            title: 'Administradores',
            findAdmin: 'Encontrar administrador',
            primaryContact: 'Contacto principal',
            addPrimaryContact: 'Añadir contacto principal',
            setPrimaryContactError: 'No se pudo establecer el contacto principal. Por favor, inténtalo de nuevo más tarde.',
            consolidatedDomainBilling: 'Facturación consolidada del dominio',
            consolidatedDomainBillingDescription: (domainName: string) =>
                `<comment><muted-text-label>Cuando está habilitada, el contacto principal pagará todos los espacios de trabajo de los miembros de <strong>${domainName}</strong> y recibirá todos los recibos de facturación.</muted-text-label></comment>`,
            consolidatedDomainBillingError: 'No se pudo cambiar la facturación consolidada del dominio. Por favor, inténtalo de nuevo más tarde.',
            addAdmin: 'Añadir administrador',
            addAdminError: 'No se pudo añadir a este miembro como administrador. Por favor, inténtalo de nuevo.',
            requests: 'Solicitudes',
            approveRequestError: 'No se pudo aprobar esta solicitud. Por favor, inténtalo de nuevo.',
            declineRequestError: 'No se pudo rechazar esta solicitud. Por favor, inténtalo de nuevo.',
            revokeAdminAccess: 'Revocar acceso de administrador',
            cantRevokeAdminAccess: 'No se puede revocar el acceso de administrador del contacto técnico',
            error: {
                removeAdmin: 'No se pudo eliminar a este usuario como administrador. Por favor, inténtalo de nuevo.',
                removeDomain: 'No se pudo eliminar este dominio. Por favor inténtalo de nuevo.',
                removeDomainNameInvalid: 'Introduce el nombre de tu dominio para restablecerlo.',
            },
            resetDomain: 'Restablecer dominio',
            resetDomainExplanation: ({domainName}: {domainName?: string}) => `Por favor escribe <strong>${domainName}</strong> para confirmar el restablecimiento del dominio.`,
            enterDomainName: 'Introduce aquí tu nombre de dominio',
            resetDomainInfo: `Esta acción es <strong>permanente</strong> y se eliminarán los siguientes datos: <br/> <bullet-list><bullet-item>Conexiones de tarjeta corporativa y cualquier gasto no reportado de esas tarjetas</bullet-item><bullet-item>Configuración de SAML y grupos</bullet-item><bullet-item>Datos de viaje y acceso a Expensify Travel</bullet-item></bullet-list> Todas las cuentas, espacios de trabajo, informes, gastos y otros datos se conservarán. <br/><br/>Nota: Puedes eliminar este dominio de tu lista de dominios eliminando el correo electrónico asociado de tus <a href="#">métodos de contacto</a>.`,
        },
        domainMembers: 'Miembros del dominio',
        members: {
            title: 'Miembros',
            findMember: 'Buscar miembro',
            addMember: 'Añadir miembro',
            emptyMembers: {
                title: 'No hay miembros en este grupo',
                subtitle: 'Añade un miembro o intenta cambiar el filtro de arriba.',
            },
            allMembers: 'Todos los miembros',
            email: 'Dirección de correo electrónico',
            closeAccount: () => ({
                one: 'Cerrar cuenta',
                other: 'Cerrar cuentas',
            }),
            closeAccountPrompt: '¿Estás seguro? Esta acción es permanente.',
            forceCloseAccount: () => ({
                one: 'Forzar cierre de cuenta',
                other: 'Forzar cierre de cuentas',
            }),
            safeCloseAccount: () => ({
                one: 'Cierre seguro de cuenta',
                other: 'Cierre seguro de cuentas',
            }),
            closeAccountInfo: () => ({
                one: 'Recomendamos cerrar la cuenta de forma segura para omitir el cierre si hay: <bullet-list><bullet-item>Aprobaciones pendientes</bullet-item><bullet-item>Reembolsos en curso</bullet-item><bullet-item>No hay otro método de inicio de sesión</bullet-item></bullet-list>De lo contrario, puedes ignorar las precauciones de seguridad anteriores y forzar el cierre de la cuenta seleccionada.',
                other: 'Recomendamos cerrar las cuentas de forma segura para omitir el cierre si hay: <bullet-list><bullet-item>Aprobaciones pendientes</bullet-item><bullet-item>Reembolsos en curso</bullet-item><bullet-item>No hay otro método de inicio de sesión</bullet-item></bullet-list>De lo contrario, puedes ignorar las precauciones de seguridad anteriores y forzar el cierre de las cuentas seleccionadas.',
            }),
            error: {
                removeMember: 'No se pudo eliminar a este usuario. Por favor, inténtalo de nuevo.',
                addMember: 'No se pudo añadir este miembro. Por favor, inténtalo de nuevo.',
                vacationDelegate: 'No se pudo establecer a este usuario como delegado de vacaciones. Por favor, inténtalo de nuevo.',
                moveMember: 'No se pudo mover este miembro. Por favor, inténtalo de nuevo.',
                moveMemberNotPolicyAdmin:
                    'No se puede mover al miembro al grupo de dominio. Debes ser Administrador de Políticas para la Política Preferida establecida en el grupo de dominio al que intentas mover a este usuario.',
            },
            cannotSetVacationDelegateForMember: (email: string) =>
                `No puedes establecer un delegado de vacaciones para ${email} porque actualmente es el delegado de los siguientes miembros:`,
            reportSuspiciousActivityPrompt: (email: string) =>
                `¿Estás seguro? Esto bloqueará la cuenta de <strong>${email}</strong>. <br /><br /> Nuestro equipo revisará la cuenta y eliminará cualquier acceso no autorizado. Para recuperar el acceso, deberá comunicarse con Concierge.`,
            signOutAllDevicesConfirmation: 'Se cerrará la sesión de este miembro en todos los dispositivos. Tendrá que volver a iniciar sesión para usar Expensify.',
            signOutAllDevicesError: 'No pudimos cerrar la sesión de este miembro. Inténtalo de nuevo.',
            signOutAllDevicesSuccess: 'Se ha cerrado la sesión de este miembro en todos los dispositivos.',
            reportSuspiciousActivityConfirmationPrompt:
                'Revisaremos la cuenta para verificar que sea seguro desbloquearla y nos comunicaremos a través de Concierge si tenemos alguna pregunta.',
            moveToGroup: 'Mover al grupo',
            noBulkActionsAvailable: 'No hay opciones disponibles para las filas seleccionadas.',
            domainGroup: 'Grupo de dominio',
            chooseWhereToMove: ({count}: {count: number}) => ({
                one: 'Elige a dónde mover 1 miembro.',
                other: `Elige a dónde mover ${count} miembros.`,
            }),
            chooseWhereToMoveName: ({name}: {name: string}) => `Elige a dónde mover a ${name}.`,
            membersFeatureList: {
                subtitle: ({domainName}: {domainName: string}) =>
                    `<muted-text>Verifica tu dominio para tener más control sobre los miembros de <strong>${domainName}</strong> en Expensify.</muted-text>`,
                controlPolicyCreation: 'Restringir la creación de espacios de trabajo',
                enableSamlSso: 'Habilitar SSO SAML',
                enforce2FA: 'Forzar 2FA',
            },
        },
        common: {
            settings: 'Configuración',
            forceTwoFactorAuth: 'Forzar la autenticación de dos factores',
            forceTwoFactorAuthSAMLEnabledDescription: (samlPageUrl: string) =>
                `<muted-text>Por favor, deshabilita <a href="${samlPageUrl}">SAML</a> para forzar la autenticación de dos factores.</muted-text>`,
            forceTwoFactorAuthDescription: `<muted-text>Requiere la autenticación de dos factores para todos los miembros de este dominio. Se les pedirá a los miembros del dominio que configuren la autenticación de dos factores en su cuenta cuando inicien sesión.</muted-text>`,
            forceTwoFactorAuthError: 'No se pudo cambiar la autenticación de dos factores forzada. Por favor, inténtalo de nuevo más tarde.',
            resetTwoFactorAuth: 'Restablecer la autenticación de dos factores',
            error: 'No se pudo guardar este cambio. Por favor, inténtalo de nuevo.',
            neverMind: 'No importa',
        },
        groups: {
            title: 'Grupos',
            memberCount: () => {
                return {
                    one: '1 miembro',
                    other: (count: number) => `${count} miembros`,
                };
            },
            defaultGroup: 'Grupo predeterminado para nuevos miembros',
            defaultGroupPrompt: (currentName, newName) =>
                `¿Estás seguro de que quieres establecer ${newName} como el grupo predeterminado? Los nuevos miembros serán invitados a este grupo en lugar del grupo predeterminado anterior (${currentName}). `,
            makeDefault: 'Establecer como predeterminado',
            createGroupError: 'No se pudo crear este grupo. Inténtalo de nuevo.',
            permissions: 'Permisos de grupo',
            createNewGroupButton: 'Nuevo grupo',
            createGroupSubmitButton: 'Crear grupo',
            expensifyCardPreferredWorkspace: 'Espacio de trabajo preferido para la tarjeta',
            expensifyCardPreferredWorkspaceDescription:
                'Todas las transacciones de la Tarjeta Expensify y de las tarjetas de empresa se crearán en el espacio de trabajo preferido para tarjetas en lugar del espacio de trabajo preferido. Al habilitar esta función, se reemplazará la configuración de espacio de trabajo preferido solo para las transacciones con tarjeta.',
            strictlyEnforceWorkspaceRules: 'Hacer cumplir estrictamente las reglas del espacio de trabajo',
            strictlyEnforceWorkspaceRulesDescription: 'Todas las reglas del espacio de trabajo deben cumplirse antes de enviar un informe. No se permiten excepciones manuales.',
            restrictExpenseWorkspaceCreation: 'Restringir la creación/eliminación de espacios de trabajo de gastos',
            restrictExpenseWorkspaceCreationDescription:
                'Evita que los miembros creen un espacio de trabajo de gastos o se eliminen a sí mismos de uno. Esto, cuando se combina con la aplicación estricta de espacios de trabajo, es útil para evitar que se utilice Expensify para enviar informes destinados a usarse fuera de tu dominio.',
            deleteGroup: 'Eliminar grupo',
            deleteGroupDangerConfirmationModal: 'Eliminar grupo',
            deleteGroupDangerConfirmationModalDescription: (defaultGroupName: string) =>
                `¿Estás seguro? Esto reasignará a todos los miembros al grupo predeterminado (${defaultGroupName}) y no se puede deshacer.`,
            deleteGroupError: 'No se pudo eliminar este grupo. Por favor, inténtalo de nuevo.',
            preferredWorkspace: 'Espacio de trabajo preferido',
            preferredWorkspaceDescription: (enabled) =>
                `Todos los nuevos informes y gastos se crearán en ${enabled ? 'el espacio de trabajo preferido seleccionado' : 'este espacio de trabajo'}.`,
            preferredWorkspaceSelectDescription: 'Todos los nuevos gastos e informes se crearán en este espacio de trabajo.',
            noWorkspacesMessage: 'No hay espacios de trabajo en este dominio. Se requiere un espacio de trabajo para habilitar esta restricción.',
            restrictDefaultLoginSelection: 'Restringir el inicio de sesión predeterminado',
            restrictDefaultLoginSelectionDescription: 'Evita que los miembros cambien su correo de inicio de sesión fuera del dominio de la empresa para eludir restricciones de políticas.',
            expensifyCardPreferredWorkspaceDisabledMessage:
                'Para habilitar esta opción, primero habilita un espacio de trabajo preferido y configura una Tarjeta Expensify o una fuente de tarjetas de la empresa en tu dominio.',
            findGroup: 'Encontrar grupo',
        },
    },
    gps: {
        error: {
            failedToStart: 'No se pudo iniciar el seguimiento de la ubicación.',
            failedToGetPermissions: 'No se pudieron obtener los permisos de ubicación necesarios.',
        },
        trackingDistance: 'Seguimiento de distancia...',
        stopped: 'Detenido',
        start: 'Iniciar',
        stop: 'Detener',
        save: 'Guardar',
        resume: 'Reanudar',
        discard: 'Descartar',
        edit: 'Editar',
        editStop: 'Editar parada',
        totalDistance: 'Distancia total',
        discardDistanceTrackingModal: {
            title: 'Descartar seguimiento de distancia',
            prompt: '¿Estás seguro? Esto descartará tu trayecto actual y no se puede deshacer.',
            confirm: 'Descartar seguimiento de distancia',
        },
        zeroDistanceTripModal: {
            title: 'No se puede crear el gasto',
            prompt: 'No puedes crear un gasto con la misma ubicación de inicio y fin.',
        },
        locationRequiredModal: {
            title: 'Se requiere acceso a la ubicación',
            prompt: 'Por favor, permite el acceso a la ubicación en la configuración de tu dispositivo para iniciar el seguimiento de distancia por GPS.',
            allow: 'Permitir',
        },
        androidBackgroundLocationRequiredModal: {
            title: 'Se requiere acceso a la ubicación en segundo plano',
            prompt: 'Por favor, permite el acceso a la ubicación en segundo plano en la configuración de tu dispositivo (opción "Permitir solo con la app en uso") para iniciar el seguimiento de distancia por GPS.',
        },
        preciseLocationRequiredModal: {
            title: 'Se requiere ubicación precisa',
            prompt: 'Por favor, habilita la "ubicación precisa" en la configuración de tu dispositivo para iniciar el seguimiento de distancia por GPS.',
        },
        desktop: {
            title: 'Registra la distancia en tu teléfono',
            subtitle: 'Registra millas o kilómetros automáticamente con GPS y convierte los viajes en gastos al instante.',
            button: 'Descarga la app',
        },
        notification: {
            title: 'Seguimiento GPS en curso',
            body: 'Ve a la app para finalizar',
        },
        continueGpsTripModal: {
            title: '¿Continuar el registro del viaje por GPS?',
            prompt: 'Parece que la app se cerró durante tu último viaje por GPS. ¿Te gustaría continuar grabando ese viaje?',
            confirm: 'Continuar viaje',
            cancel: 'Ver viaje',
        },
        signOutWarningTripInProgress: {
            title: 'Seguimiento por GPS en curso',
            prompt: '¿Seguro que quieres descartar el viaje y cerrar sesión?',
            confirm: 'Descartar y cerrar sesión',
        },
        switchToODWarningTripInProgress: {
            title: 'Seguimiento por GPS en curso',
            prompt: '¿Seguro que quieres detener el seguimiento por GPS y cambiar a Expensify Classic?',
            confirm: 'Detener y cambiar',
        },
        switchAccountWarningTripInProgress: {
            title: 'Seguimiento GPS en curso',
            prompt: '¿Seguro que quieres detener el seguimiento GPS y cambiar de cuenta?',
            confirm: 'Detener y cambiar',
        },
        locationServicesRequiredModal: {
            title: 'Se requiere acceso a la ubicación',
            confirm: 'Abrir ajustes',
            prompt: 'Por favor, permite el acceso a la ubicación en los ajustes de tu dispositivo para iniciar el seguimiento de distancia por GPS.',
        },
        gpsFloatingPillText: 'Seguimiento GPS en curso...',
        liveActivity: {
            subtitle: 'Seguimiento de distancia',
            button: 'Ver progreso',
            lockScreenBadgeText: 'Distancia',
            lockScreenTrackingText: 'Siguiendo...',
        },
    },
    emailIssuePage: {
        title: 'Problema de correo electrónico',
        intro: (login: string) => `Nuestro proveedor de correo electrónico ha pausado el envío a <strong>${login}</strong> debido a problemas de entrega. Para solucionar este problema:`,
        confirmEmailTitle: 'Confirma tu dirección de correo electrónico',
        confirmEmailDescription: (login: string) =>
            `Asegúrate de que <strong>${login}</strong> esté escrito correctamente y sea un buzón real. Los alias como "expenses@domain.com" necesitan su propio buzón funcional para iniciar sesión en Expensify.`,
        allowlistTitle: 'Incluye expensify.com en la lista de permitidos',
        allowlistDescription: `Añade <strong>expensify.com</strong> a la lista de permitidos de tu cliente de correo electrónico. Es posible que tu equipo de TI deba ajustar la configuración del servidor siguiendo <a href="${CONST.SET_NOTIFICATION_LINK}">estas instrucciones</a>.`,
        getHelpFromConcierge: 'Obtén ayuda de Concierge',
        completedSteps: 'He completado los pasos anteriores',
        errorTitle: 'Algo salió mal. Por favor, inténtalo de nuevo.',
        errorPrompt: 'Parece que algo no ha funcionado. Por favor, inténtalo de nuevo. Si el problema persiste, ponte en contacto con Concierge.',
    },
    bulkAction: {
        approvingTitle: 'Aprobando informes...',
        unapprovingTitle: 'Desaprobando informes...',
        submittingTitle: 'Enviando informes...',
        payingTitle: 'Marcando informes como pagados...',
        payingWithBankTitle: 'Pagando informes...',
        holdingTitle: 'Reteniendo gastos...',
        unholdingTitle: 'Desbloqueando gastos...',
        rejectingTitle: 'Rechazando gastos...',
        deletingTitle: 'Eliminando informes...',
        deletingExpensesTitle: 'Eliminando gastos...',
        runningBody: 'Espera unos minutos o deja que Concierge te envíe un mensaje cuando termine.',
        changingWorkspaceTitle: 'Moviendo informes...',
        sendFromConcierge: 'Envíame un mensaje cuando esté listo',
        conciergeTitle: '¡Por supuesto!',
        conciergeBody: 'Concierge te enviará un mensaje cuando haya terminado.',
        goToConcierge: 'Ir a Concierge',
        approvedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Aprobados ${doneCount} de ${count} informe`,
            other: `Aprobados ${doneCount} de ${count} informes`,
        }),
        unapprovedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Desaprobados ${doneCount} de ${count} informe`,
            other: `Desaprobados ${doneCount} de ${count} informes`,
        }),
        submittedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Enviados ${doneCount} de ${count} informe`,
            other: `Enviados ${doneCount} de ${count} informes`,
        }),
        paidTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Marcados ${doneCount} de ${count} informe como pagados`,
            other: `Marcados ${doneCount} de ${count} informes como pagados`,
        }),
        paidWithBankTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Pagado ${doneCount} de ${count} informe`,
            other: `Pagados ${doneCount} de ${count} informes`,
        }),
        heldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Gastos retenidos en ${doneCount} de ${count} informe`,
            other: `Gastos retenidos en ${doneCount} de ${count} informes`,
        }),
        unheldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Gastos desbloqueados en ${doneCount} de ${count} informe`,
            other: `Gastos desbloqueados en ${doneCount} de ${count} informes`,
        }),
        rejectedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Gastos rechazados en ${doneCount} de ${count} informe`,
            other: `Gastos rechazados en ${doneCount} de ${count} informes`,
        }),
        deletedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Eliminados ${doneCount} de ${count} informe`,
            other: `Eliminados ${doneCount} de ${count} informes`,
        }),
        deletedExpensesTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Gastos eliminados en ${doneCount} de ${count} informe`,
            other: `Gastos eliminados en ${doneCount} de ${count} informes`,
        }),
        changedWorkspaceTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Espacio de trabajo cambiado en ${doneCount} de ${count} informe`,
            other: `Espacio de trabajo cambiado en ${doneCount} de ${count} informes`,
        }),
        noReportsTitle: 'No hay informes coincidentes',
        noReportsBody: 'Ninguno de los informes que seleccionaste necesitaba esta acción.',
        viewFailedReports: 'Ver informes',
        viewUnreportedExpenses: 'Ver gastos no reportados',
        failedTitle: 'Algo salió mal',
        failedBody: 'No se pudo iniciar esta acción. Por favor, inténtalo de nuevo más tarde.',
        notApprovedBody: ({count}: {count: number}) => ({
            one: 'No se pudo aprobar 1 informe.',
            other: `No se pudieron aprobar ${count} informes.`,
        }),
        notUnapprovedBody: ({count}: {count: number}) => ({
            one: 'No se pudo desaprobar 1 informe.',
            other: `No se pudieron desaprobar ${count} informes.`,
        }),
        notSubmittedBody: ({count}: {count: number}) => ({
            one: 'No se pudo enviar 1 informe.',
            other: `No se pudieron enviar ${count} informes.`,
        }),
        notPaidBody: ({count}: {count: number}) => ({
            one: 'No se pudo pagar 1 informe.',
            other: `No se pudieron pagar ${count} informes.`,
        }),
        skippedBankPayBody: ({count}: {count: number}) => ({
            one: '1 informe no se pagó a través de la cuenta bancaria porque no es reembolsable o tiene un importe total de cero o menos. Puedes marcarlo como pagado manualmente si lo prefieres.',
            other: `${count} informes no se pagaron a través de la cuenta bancaria porque no son reembolsables o tienen un importe total de cero o menos. Puedes marcarlos como pagados manualmente si lo prefieres.`,
        }),
        notHeldBody: ({count}: {count: number}) => ({
            one: 'No se pudieron retener los gastos en 1 informe.',
            other: `No se pudieron retener los gastos en ${count} informes.`,
        }),
        notUnheldBody: ({count}: {count: number}) => ({
            one: 'No se pudieron desbloquear los gastos de 1 informe.',
            other: `No se pudieron desbloquear los gastos en ${count} informes.`,
        }),
        notRejectedBody: ({count}: {count: number}) => ({
            one: 'No se pudieron rechazar los gastos en 1 informe.',
            other: `No se pudieron rechazar los gastos en ${count} informes.`,
        }),
        notDeletedBody: ({count}: {count: number}) => ({
            one: 'No se pudo eliminar 1 informe.',
            other: `No se pudieron eliminar ${count} informes.`,
        }),
        expensesNotDeletedBody: ({count}: {count: number}) => ({
            one: 'Los gastos de 1 informe no se pudieron eliminar.',
            other: `No se pudieron eliminar los gastos en ${count} informes.`,
        }),
        notMovedBody: ({count}: {count: number}) => ({
            one: 'No se pudo mover 1 informe.',
            other: `No se pudieron mover ${count} informes.`,
        }),
        skippedNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: 'No se pagó 1 informe porque primero es necesario configurar los reembolsos globales en la cuenta bancaria.',
            other: `${count} informes no se pagaron porque primero es necesario configurar los reembolsos globales en la cuenta bancaria.`,
        }),
        skippedDepositAccountNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 informe no se pagó porque la cuenta bancaria del miembro aún no está configurada para reembolsos globales.',
            other: `${count} informes no se pagaron porque las cuentas bancarias de los miembros aún no están configuradas para reembolsos globales.`,
        }),
        skippedNeedsQuoteBody: ({count}: {count: number}) => ({
            one: '1 informe no se pagó porque se abona en otra moneda. Págalo desde el informe para confirmar el tipo de cambio.',
            other: `${count} informes no se pagaron porque se pagan en otra moneda. Paga cada uno desde el informe para confirmar el tipo de cambio.`,
        }),
    },
    earlyRenewal: {
        confirmationDescription: ({startDate, endDate}: {startDate: string; endDate: string}) => `Renueva tu suscripción por un período de 12 meses, desde ${startDate} hasta ${endDate}.`,
        title: 'Renueva tu suscripción de Expensify',
        subtitle: 'Una cosa menos que hacer antes del nuevo año.',
        confirmTitle: 'Confirmar renovación',
        renew: 'Renovar',
        incentivizedTitle: 'Renueva antes y consigue hasta 2 meses gratis',
        incentivizedSubtitle: 'Solicita un descuento en tu suscripción anual.',
        claim: 'Reclamación',
        offer: {
            heading: 'Elige tu descuento',
            subtitle: 'Dos excelentes ofertas para que elijas:',
            oneYear: 'Renueva por 1 año,\nconsigue 1 mes gratis',
            twoYears: 'Renueva por 2 años, consigue 2 meses gratis',
            bestDeal: 'Mejor oferta',
            disclaimer: 'La oferta anterior se aplicará como un descuento del 9 % a tu suscripción anual. Los cargos por exceso no están incluidos.',
            renewAndClaim: 'Renueva y obtén el descuento',
            chooseOptionError: 'Elige una opción.',
        },
        adminTitle: 'Pídele a tu responsable de facturación que renueve antes de la fecha',
        adminSubtitle: 'Pueden conseguir hasta 2 meses gratis con tu suscripción anual.',
        adminCTA: 'Aviso',
        draftMessage: ({billingOwnerEmail, subscriptionURL}: {billingOwnerEmail: string; subscriptionURL: string}) =>
            `@${billingOwnerEmail}, ¿podrías renovar nuestra suscripción de Expensify antes de tiempo? Obtendríamos hasta 2 meses gratis. Reclámalo aquí: [página de suscripción](${subscriptionURL})`,
        mobileRenewPrompt: 'Visita Expensify en tu navegador web para renovar antes.',
        mobileClaimPrompt: 'Visita Expensify en tu navegador web para obtener tu descuento de renovación.',
    },
    bulkActionBar: {label: 'Acciones en bloque', clearSelection: 'Borrar selección', loadingSelection: 'Cargando selección'},
    reportHistoryPage: {
        title: 'Historial del informe',
        created: 'creó el informe',
        submitted: 'envió',
        approved: 'aprobó',
        paid: 'pagó',
        toSubmit: 'enviar',
        toSubmitAutomatically: (eta?: string, etaType?: ValueOf<typeof CONST.NEXT_STEP.ETA_TYPE>) => {
            if (!eta) {
                return 'enviar automáticamente';
            }
            return etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `enviar automáticamente el día ${eta} de cada mes` : `enviar automáticamente ${eta}`;
        },
        toMarkAsDone: 'marcar como listo',
        toApprove: 'aprobar',
        toPay: 'pagar',
        minutesAgo: (count: number) => `hace ${count} min`,
        hoursAgo: (count: number) => `hace ${count} h`,
        daysAgo: () => ({
            one: 'hace 1 d',
            other: (count: number) => `hace ${count} d`,
        }),
        offlineMessage: 'Estás sin conexión. El historial de informes puede estar desactualizado.',
        receivedPayment: 'pago recibido',
        markedAsManuallyExported: (label: string) => `marcó este informe como exportado manualmente a ${label}`,
    },
    connectionsPage: {
        title: 'Conexiones',
        gmail: {
            title: 'Gmail',
            description: 'Extrae recibos de correo electrónico directamente de tu bandeja de entrada.',
            active: 'Activo',
            inactive: 'Inactivo',
            notSyncedYet: 'Nunca sincronizado',
            notSynced: 'No sincronizado',
            removeConnection: 'Eliminar conexión',
            removeConnectionTitle: 'Eliminar conexión de Gmail',
            removeConnectionPrompt: (email: string) => `¿Seguro que quieres dejar de importar recibos para ${email}? Esta acción no se puede deshacer.`,
            error: {
                [CONST.OAUTH_CONNECTIONS.ERROR.INVALID_GRANT]: 'No se pudo conectar a Gmail debido a credenciales incorrectas.',
                [CONST.OAUTH_CONNECTIONS.ERROR.ADMIN_RESTRICTED]: 'Tu administrador de Google Workspace tiene que aprobar Expensify.',
            },
        },
    },
    reimbursementIntentStep: {
        title: '¿Cómo sueles querer pagar?',
        subtitle: 'No te preocupes, puedes configurar ambas opciones más tarde.',
        payViaExpensify: 'Pagar con Expensify',
        payViaExpensifyDescription: 'Rápido, seguro y fácil',
        payViaABAFile: 'Paga en otro lugar mediante un archivo ABA',
        payViaABAFileDescription: 'Para pagos manuales',
    },
    abaWithdrawalDetailsStep: {
        title: '¿Cuáles son los datos de tu cuenta?',
        bankUserIdentificationNumber: 'Número de identificación de usuario bancario',
        companyName: 'Nombre de la empresa',
        includeSelfBalancingTransaction: 'Incluir transacción de autocuadre en el archivo ABA',
        error: {
            bankUserIdentificationNumber: 'Por favor, introduce un número de identificación de usuario bancario válido de hasta 6 dígitos',
        },
    },
};
export default translations;
