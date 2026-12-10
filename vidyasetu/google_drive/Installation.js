// function installPaymentVerificationTrigger() {
//   ScriptApp.newTrigger('handlePaymentVerificationEdit')
//     .forSpreadsheet(getInstallationConfigValue_('REGISTRATION_SPREADSHEET_ID'))
//     .onEdit()
//     .create();
// }

function courseInitialization() {
  let stage = 'installation configuration bootstrap';
  const triggerInstallations = {
    registration: false,
    scheduler: false
  };

  try {
    bootstrapInstallationConfig();

    stage = 'Registration spreadsheet initialization';
    const initialization = initialiseCourse();

    stage = 'course configuration validation';
    const settings = getCourseConfiguration();
    const mode = String(settings['Registration Mode'] || '')
      .trim()
      .toLowerCase();

    if (['flexible', 'group', 'both'].indexOf(mode) === -1) {
      throw new Error('Unknown Registration Mode: ' + mode);
    }

    const installationConfig = getInstallationConfig_();
    const registrationSpreadsheetId =
      installationConfig.REGISTRATION_SPREADSHEET_ID;
    const registrationSpreadsheet = SpreadsheetApp.openById(
      registrationSpreadsheetId
    );

    stage = 'Flexible Registration prerequisite validation';
    validateFlexibleRegistrationPrerequisites_(
      registrationSpreadsheet,
      registrationSpreadsheetId,
      installationConfig.FLEXIBLE_REGISTRATION_FORM_ID
    );

    let groupValidation = null;
    if (mode === 'group' || mode === 'both') {
      stage = 'Group Configuration validation';
      groupValidation = validateGroupConfiguration_(
        registrationSpreadsheet,
        registrationSpreadsheetId
      );

      if (!groupValidation.groups.length) {
        const message =
          'Group Configuration is ready but no group is configured. Add the first group (BatchID, FormID, Course Start Date, Status Open, and exact Response Sheet Name), then run courseInitialization() again. No triggers were installed.';
        Logger.log(message);
        return {
          status: 'GROUP_CONFIGURATION_REQUIRED',
          ready: false,
          message: message,
          initialization: initialization,
          triggersInstalled: false
        };
      }

      if (!groupValidation.openGroupCount) {
        throw new Error(
          'At least one configured group must have Status exactly Open.'
        );
      }
    }

    stage = 'trigger installation';
    installRegistrationTrigger();
    triggerInstallations.registration = true;
    installSchedulerTrigger();
    triggerInstallations.scheduler = true;

    stage = 'readiness check';
    const readiness = runCourseReadinessCheck();
    const status = readiness.ready ? 'COURSE_READY' : 'INITIALIZED_NOT_READY';
    const summary = {
      status: status,
      ready: readiness.ready,
      initialization: initialization,
      groupCount: groupValidation ? groupValidation.groups.length : 0,
      openGroupCount: groupValidation
        ? groupValidation.openGroupCount
        : 0,
      triggersInstalled: true,
      triggerInstallations: triggerInstallations,
      readiness: readiness,
      message: readiness.ready
        ? 'Course initialization and readiness checks succeeded.'
        : 'Initialization and trigger installation succeeded, but readiness checks failed. Review failedChecks for videos or other operational prerequisites.'
    };

    Logger.log(summary.message);
    return summary;
  } catch (error) {
    const message = 'Course initialization failed during ' + stage + ': ' +
      (error && error.message ? error.message : String(error));
    Logger.log(message);

    return {
      status: triggerInstallations.registration && triggerInstallations.scheduler
        ? 'INITIALIZED_NOT_READY'
        : 'INITIALIZATION_FAILED',
      ready: false,
      triggersInstalled:
        triggerInstallations.registration && triggerInstallations.scheduler,
      triggerInstallations: triggerInstallations,
      message: message,
      failedChecks: []
    };
  }
}

function validateFlexibleRegistrationPrerequisites_(
  registrationSpreadsheet,
  registrationSpreadsheetId,
  formId
) {
  if (!registrationSpreadsheet) {
    throw new Error('Registration spreadsheet could not be opened.');
  }

  const responseSheet = registrationSpreadsheet.getSheetByName(
    'Form Responses 1'
  );
  if (!responseSheet) {
    throw new Error(
      'Form Responses 1 sheet not found. Link the Flexible Registration Form to Registration first.'
    );
  }

  const expectedHeaders = [
    'Timestamp',
    'नाव (Full Name)',
    'मोबाईल क्रमांक (Mobile Number)',
    'Email Address',
    'फी भरल्याचा संदर्भ (Payment Screenshot)',
    'अभ्यासक्रम सुरू करण्याची तारीख (Course Start Date)'
  ];
  const lastColumn = responseSheet.getLastColumn();
  const actualHeaders = lastColumn > 0
    ? responseSheet.getRange(1, 1, 1, lastColumn).getValues()[0]
    : [];
  const missingHeaders = expectedHeaders.filter(
    header => !actualHeaders.includes(header)
  );

  if (missingHeaders.length) {
    throw new Error(
      'Form Responses 1 is missing form-generated headers: ' +
      missingHeaders.join(', ')
    );
  }

  let formFile;
  let form;
  try {
    formFile = DriveApp.getFileById(formId);
    if (formFile.getMimeType() !== MimeType.GOOGLE_FORMS) {
      throw new Error('Configured file is not a Google Form.');
    }
    form = FormApp.openById(formId);
  } catch (error) {
    throw new Error(
      'Flexible Registration Form is invalid (FormID: ' + formId + '): ' +
      error.message
    );
  }

  const destinationId = form.getDestinationId();
  if (!destinationId) {
    throw new Error(
      'Flexible Registration Form is not linked to a response spreadsheet.'
    );
  }
  if (destinationId !== registrationSpreadsheetId) {
    throw new Error(
      'Flexible Registration Form destination does not match the configured Registration spreadsheet.'
    );
  }

  return {
    responseSheet: responseSheet,
    formId: formId,
    destinationId: destinationId
  };
}

function installRegistrationTrigger() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const handler = 'handleRegistrationSubmission';
    const sourceId = getInstallationConfigValue_(
      'REGISTRATION_SPREADSHEET_ID'
    );
    const triggers = ScriptApp.getProjectTriggers().filter(
      trigger => trigger.getHandlerFunction() === handler
    );
    const correct = triggers.filter(trigger =>
      trigger.getEventType() === ScriptApp.EventType.ON_FORM_SUBMIT &&
      trigger.getTriggerSourceId() === sourceId
    );

    if (correct.length === 1 && triggers.length === 1) {
      Logger.log('Correct registration trigger is already installed.');
      return {
        installed: true,
        alreadyInstalled: true,
        triggerId: correct[0].getUniqueId()
      };
    }

    if (correct.length > 0) {
      const keeperId = correct[0].getUniqueId();
      triggers.forEach(trigger => {
        if (trigger.getUniqueId() !== keeperId) {
          ScriptApp.deleteTrigger(trigger);
        }
      });
      assertSingleRegistrationTrigger_(handler, sourceId);
      Logger.log('Duplicate or incorrect registration triggers repaired.');
      return { installed: true, alreadyInstalled: false, triggerId: keeperId };
    }

    // Create the replacement before deleting any existing handler trigger.
    const replacement = ScriptApp.newTrigger(handler)
      .forSpreadsheet(sourceId)
      .onFormSubmit()
      .create();
    const replacementId = replacement.getUniqueId();

    ScriptApp.getProjectTriggers().forEach(trigger => {
      if (
        trigger.getHandlerFunction() === handler &&
        trigger.getUniqueId() !== replacementId
      ) {
        ScriptApp.deleteTrigger(trigger);
      }
    });

    assertSingleRegistrationTrigger_(handler, sourceId);
    Logger.log('Registration trigger installed on the Registration spreadsheet.');
    return {
      installed: true,
      alreadyInstalled: false,
      triggerId: replacementId
    };
  } finally {
    lock.releaseLock();
  }
}

function assertSingleRegistrationTrigger_(handler, sourceId) {
  const triggers = ScriptApp.getProjectTriggers().filter(
    trigger => trigger.getHandlerFunction() === handler
  );
  if (
    triggers.length !== 1 ||
    triggers[0].getEventType() !== ScriptApp.EventType.ON_FORM_SUBMIT ||
    triggers[0].getTriggerSourceId() !== sourceId
  ) {
    throw new Error(
      'Registration trigger repair did not leave exactly one correct trigger.'
    );
  }
}

function installSchedulerTrigger() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const handler = 'runVideoAccessScheduler';
    const triggers = ScriptApp.getProjectTriggers().filter(
      trigger => trigger.getHandlerFunction() === handler
    );
    const clockTriggers = triggers.filter(
      trigger => trigger.getEventType() === ScriptApp.EventType.CLOCK
    );

    if (clockTriggers.length > 0) {
      const keeperId = clockTriggers[0].getUniqueId();
      triggers.forEach(trigger => {
        if (trigger.getUniqueId() !== keeperId) {
          ScriptApp.deleteTrigger(trigger);
        }
      });
      assertSingleSchedulerClockTrigger_(handler);
      Logger.log(
        'One scheduler clock trigger is installed. Apps Script does not expose its interval for verification.'
      );
      return {
        installed: true,
        alreadyInstalled: clockTriggers.length === 1 && triggers.length === 1,
        intervalVerified: false,
        triggerId: keeperId
      };
    }

    // Create the five-minute replacement before deleting an incorrect trigger.
    const replacement = ScriptApp.newTrigger(handler)
      .timeBased()
      .everyMinutes(5)
      .create();
    const replacementId = replacement.getUniqueId();

    ScriptApp.getProjectTriggers().forEach(trigger => {
      if (
        trigger.getHandlerFunction() === handler &&
        trigger.getUniqueId() !== replacementId
      ) {
        ScriptApp.deleteTrigger(trigger);
      }
    });

    assertSingleSchedulerClockTrigger_(handler);
    Logger.log('Five-minute scheduler clock trigger installed.');
    return {
      installed: true,
      alreadyInstalled: false,
      intervalVerified: false,
      triggerId: replacementId
    };
  } finally {
    lock.releaseLock();
  }
}

function assertSingleSchedulerClockTrigger_(handler) {
  const triggers = ScriptApp.getProjectTriggers().filter(
    trigger => trigger.getHandlerFunction() === handler
  );
  if (
    triggers.length !== 1 ||
    triggers[0].getEventType() !== ScriptApp.EventType.CLOCK
  ) {
    throw new Error(
      'Scheduler trigger repair did not leave exactly one clock trigger.'
    );
  }
}
