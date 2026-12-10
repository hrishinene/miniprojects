/**
 * Validates all configured group response forms and their response sheets.
 * Empty rows are ignored; any partially populated row is an error.
 */
function validateGroupConfiguration_(registrationSpreadsheet, registrationSpreadsheetId) {
  const sheet = registrationSpreadsheet.getSheetByName(
    'Group Configuration'
  );

  if (!sheet) {
    throw new Error('Group Configuration tab not found.');
  }

  const data = sheet.getDataRange().getValues();
  const headers = data.length ? data[0] : [];
  const requiredHeaders = [
    'BatchID',
    'FormID',
    'Course Start Date',
    'Status',
    'Response Sheet Name'
  ];
  const missingHeaders = requiredHeaders.filter(
    header => !headers.includes(header)
  );

  if (missingHeaders.length) {
    throw new Error('Missing Group Configuration headers: ' +
      missingHeaders.join(', '));
  }

  const columns = {};
  headers.forEach((header, index) => {
    columns[header] = index;
  });

  const configuredGroups = [];
  let openGroupCount = 0;
  const batchIdRows = {};
  const responseHeaders = [
    'Timestamp',
    'नाव (Full Name)',
    'मोबाईल क्रमांक (Mobile Number)',
    'Email Address',
    'फी भरल्याचा संदर्भ (Payment Screenshot)',
    'Processed'
  ];
  const reservedSheetNames = [
    'Form Responses 1',
    'Group Configuration',
    'Video Access Log'
  ];

  data.slice(1).forEach((row, index) => {
    const isBlankRow = requiredHeaders.every(
      key => row[columns[key]] === '' || row[columns[key]] === null
    );
    if (isBlankRow) return;

    const sheetRow = index + 2;
    const batchId = String(row[columns.BatchID] || '').trim();
    const formId = String(row[columns.FormID] || '').trim();
    const startDate = row[columns['Course Start Date']];
    const statusValue = row[columns.Status];
    const status = String(statusValue || '').trim();
    const responseSheetValue = row[columns['Response Sheet Name']];
    const responseSheetName = String(responseSheetValue || '').trim();
    const missingFields = [];

    if (!batchId) missingFields.push('BatchID');
    if (!formId) missingFields.push('FormID');
    if (!startDate) missingFields.push('Course Start Date');
    if (!status) missingFields.push('Status');
    if (!responseSheetName) missingFields.push('Response Sheet Name');

    if (missingFields.length) {
      throw new Error(
        'Incomplete Group Configuration row ' + sheetRow +
        '; missing: ' + missingFields.join(', ')
      );
    }

    if (String(row[columns.BatchID]) !== batchId) {
      throw new Error('BatchID has surrounding whitespace in row ' + sheetRow + '.');
    }
    if (batchIdRows[batchId]) {
      throw new Error(
        'Duplicate BatchID ' + batchId + ' in rows ' +
        batchIdRows[batchId] + ' and ' + sheetRow + '.'
      );
    }
    batchIdRows[batchId] = sheetRow;
    if (String(row[columns.FormID]) !== formId) {
      throw new Error('FormID has surrounding whitespace in row ' + sheetRow + '.');
    }
    if (String(responseSheetValue) !== responseSheetName) {
      throw new Error(
        'Response Sheet Name has surrounding whitespace in row ' + sheetRow + '.'
      );
    }
    if (String(statusValue) !== status) {
      throw new Error('Status has surrounding whitespace in row ' + sheetRow + '.');
    }
    if (reservedSheetNames.indexOf(responseSheetName) !== -1) {
      throw new Error(
        'Configured response sheet name is reserved for batch ' + batchId +
        ': ' + responseSheetName
      );
    }
    if (isNaN(new Date(startDate).getTime())) {
      throw new Error(
        'Invalid Course Start Date for batch ' + batchId + '.'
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
        'Invalid Group Registration Form for batch ' + batchId +
        ' (FormID: ' + formId + '): ' + error.message
      );
    }

    const destinationId = form.getDestinationId();
    if (!destinationId) {
      throw new Error(
        'Destination spreadsheet is not set for batch ' + batchId +
        ' (FormID: ' + formId + ').'
      );
    }
    if (destinationId !== registrationSpreadsheetId) {
      throw new Error(
        'Form destination mismatch for batch ' + batchId +
        ' (FormID: ' + formId + '). Expected the Registration spreadsheet.'
      );
    }

    const responseSheet = registrationSpreadsheet.getSheetByName(
      responseSheetName
    );
    if (!responseSheet) {
      throw new Error(
        'Response tab not found for batch ' + batchId + ': ' +
        responseSheetName
      );
    }

    const lastColumn = responseSheet.getLastColumn();
    const actualHeaders = lastColumn > 0
      ? responseSheet.getRange(1, 1, 1, lastColumn).getValues()[0]
      : [];
    const missingResponseHeaders = responseHeaders.filter(
      header => !actualHeaders.includes(header)
    );
    if (missingResponseHeaders.length) {
      throw new Error(
        'Missing response headers for batch ' + batchId +
        ' in sheet ' + responseSheetName + ': ' +
        missingResponseHeaders.join(', ')
      );
    }

    if (status === 'Open') openGroupCount++;
    configuredGroups.push({
      batchId: batchId,
      formId: formId,
      courseStartDate: startDate,
      status: status,
      responseSheetName: responseSheetName
    });
  });

  return {
    groups: configuredGroups,
    openGroupCount: openGroupCount
  };
}

function runCourseReadinessCheck() {
  const results = [];
  const installationConfig = getInstallationConfig_();

  function check(name, callback) {
    try {
      const detail = callback();
      results.push({ name, passed: true, detail: detail || 'OK' });
    } catch (error) {
      results.push({
        name,
        passed: false,
        detail: error.message
      });
    }
  }

  Logger.log('====================================');
  Logger.log('VIDYASETU COURSE READINESS CHECK');
  Logger.log('====================================');

  // 1. Installation configuration
  check('Installation IDs', () => {
    const missing = INSTALLATION_CONFIG_KEYS_.filter(
      key => !installationConfig[key]
    );
    if (missing.length) {
      throw new Error(
        'Missing Script Properties: ' + missing.join(', ') +
        '. Run bootstrapInstallationConfig().'
      );
    }

    return 'All seven installation values are present in Script Properties.';
  });

  // 2. Course settings

  let settings = null;

  check('Course configuration', () => {
    settings = getCourseConfiguration();

    Logger.log('Organisation: ' + settings['Organisation Name']);
    Logger.log('Course: ' + settings['Course Name']);
    Logger.log('Registration Mode: ' + settings['Registration Mode']);
    Logger.log('Time Zone: ' + settings['Time Zone']);
    Logger.log('Verification URL: ' +
      settings['Verification Web App URL']);

    return 'Required settings and verification URL are valid.';
  });

  check('Settings spreadsheet', () => {
    const spreadsheet = SpreadsheetApp.openById(
      installationConfig.COURSE_SETTINGS_SPREADSHEET_ID
    );

    if (!spreadsheet.getSheetByName('Settings')) {
      throw new Error('Settings tab not found.');
    }

    return spreadsheet.getName();
  });

  // 3. Registration spreadsheet

  let registrationSpreadsheet = null;

  check('Registration spreadsheet', () => {
    registrationSpreadsheet = SpreadsheetApp.openById(
      installationConfig.REGISTRATION_SPREADSHEET_ID
    );

    return registrationSpreadsheet.getName();
  });

  const registrationHeaders = [
    'Timestamp',
    'नाव (Full Name)',
    'मोबाईल क्रमांक (Mobile Number)',
    'Email Address',
    'फी भरल्याचा संदर्भ (Payment Screenshot)',
    'अभ्यासक्रम सुरू करण्याची तारीख (Course Start Date)',
    'EnrolmentID',
    'RegistrationMode',
    'BatchID',
    'EmailVerified',
    'VerificationTokenHash',
    'VerificationExpiry',
    'VerificationSentAt',
    'VerificationAttempts',
    'PaymentVerified',
    'EnrolmentStatus',
    'LastProcessed',
    'CertificateID',
    'CertificateURL',
    'CourseCompletionEmailStatus',
    'CourseCompletionEmailSentAt'
  ];

  if (registrationSpreadsheet) {
    check('Central registration sheet', () => {
      const sheet = registrationSpreadsheet.getSheetByName(
        'Form Responses 1'
      );

      if (!sheet) {
        throw new Error('Form Responses 1 tab not found.');
      }

      const headers = sheet
        .getRange(1, 1, 1, sheet.getLastColumn())
        .getValues()[0];

      const missing = registrationHeaders.filter(
        header => !headers.includes(header)
      );

      if (missing.length) {
        throw new Error('Missing headers: ' + missing.join(', '));
      }

      return 'All required registration headers are present.';
    });

    // 4. Video Access Log

    check('Video Access Log', () => {
      const sheet = registrationSpreadsheet.getSheetByName(
        'Video Access Log'
      );

      if (!sheet) {
        throw new Error('Video Access Log tab not found.');
      }

      const requiredHeaders = [
        'EnrolmentID',
        'VideoNumber',
        'VideoFileID',
        'ScheduledReleaseAt',
        'ScheduledExpiryAt',
        'PermissionGrantedAt',
        'PermissionRevokedAt',
        'AccessStatus',
        'NotificationStatus',
        'NotificationSentAt',
        'LastProcessedAt',
        'ErrorDetails'
      ];

      const headers = sheet
        .getRange(1, 1, 1, sheet.getLastColumn())
        .getValues()[0];

      const missing = requiredHeaders.filter(
        header => !headers.includes(header)
      );

      if (missing.length) {
        throw new Error('Missing headers: ' + missing.join(', '));
      }

      return 'All required log headers are present.';
    });
  }

  // 5. Videos

  check('Videos folder and files', () => {
    const folder = DriveApp.getFolderById(
      installationConfig.VIDEOS_FOLDER_ID
    );
    const files = folder.getFiles();

    const videos = [];
    const invalidFiles = [];

    while (files.hasNext()) {
      const file = files.next();
      const name = file.getName();
      const match = name.match(/^(\d+)-/);

      if (!match) {
        invalidFiles.push(name);
      } else {
        videos.push({
          number: Number(match[1]),
          name: name
        });
      }
    }

    if (invalidFiles.length) {
      throw new Error(
        'Files without numeric prefix: ' + invalidFiles.join(', ')
      );
    }

    if (!videos.length) {
      throw new Error('No videos found.');
    }

    videos.sort((a, b) => a.number - b.number);

    for (let i = 0; i < videos.length; i++) {
      if (videos[i].number !== i + 1) {
        throw new Error(
          'Video numbering must be sequential from 1. Found: ' +
          videos.map(video => video.number).join(', ')
        );
      }
    }

    return videos.length + ' videos found: ' +
      videos.map(video => video.name).join(', ');
  });

  check('Video download protection', () => {
    const videos = getCourseVideos();
    const unprotected = [];

    videos.forEach(video => {
      try {
        const file = Drive.Files.get(
          video.id,
          {
            fields: 'id,name,downloadRestrictions'
          }
        );
        const effectiveRestriction = file.downloadRestrictions &&
          file.downloadRestrictions.effectiveDownloadRestrictionWithContext;

        if (!hasReaderDownloadRestriction_(effectiveRestriction)) {
          unprotected.push(video.name + ' (File ID: ' + video.id + ')');
        }
      } catch (error) {
        unprotected.push(
          video.name + ' (File ID: ' + video.id + '; ' + error.message + ')'
        );
      }
    });

    if (unprotected.length) {
      throw new Error(
        'Effective reader download restriction is not enabled for: ' +
        unprotected.join(', ')
      );
    }

    return videos.length +
      ' videos have effective reader download protection enabled.';
  });

  // 6. Flexible response structure is required in every registration mode.

  if (settings) {
    check('Flexible Registration Form', () => {
      validateFlexibleRegistrationPrerequisites_(
        registrationSpreadsheet,
        installationConfig.REGISTRATION_SPREADSHEET_ID,
        installationConfig.FLEXIBLE_REGISTRATION_FORM_ID
      );

      return 'Form is valid, has the expected response headers, and is linked to the central Registration spreadsheet.';
    });
  }
  // 6.1. Group registration, when enabled

  if (settings) {
    const mode = String(settings['Registration Mode'])
      .trim()
      .toLowerCase();

    if (mode === 'group' || mode === 'both') {
      check('Group Configuration', () => {
        const validation = validateGroupConfiguration_(
          registrationSpreadsheet,
          installationConfig.REGISTRATION_SPREADSHEET_ID
        );

        if (!validation.groups.length) {
          throw new Error('No group batches configured.');
        }
        if (!validation.openGroupCount) {
          throw new Error(
            'At least one configured group must have Status exactly Open.'
          );
        }

        return validation.groups.length + ' group batch(es) validated; ' +
          validation.openGroupCount + ' are open.';
      });
    } else if (mode !== 'flexible') {
      results.push({
        name: 'Group Configuration',
        passed: false,
        detail: 'Unknown Registration Mode: ' + mode
      });
    } else {
      results.push({
        name: 'Group Configuration',
        passed: true,
        detail: 'Skipped (Flexible registration only).'
      });
    }
  }

  // 7. Installed triggers

  check('Registration trigger', () => {
    const triggers = ScriptApp.getProjectTriggers().filter(
      trigger =>
        trigger.getHandlerFunction() ===
        'handleRegistrationSubmission'
    );

    if (triggers.length !== 1) {
      throw new Error(
        'Expected exactly one registration trigger; found ' +
        triggers.length
      );
    }

    const trigger = triggers[0];

    if (
      trigger.getEventType() !== ScriptApp.EventType.ON_FORM_SUBMIT
    ) {
      throw new Error('Registration trigger is not On Form Submit.');
    }

    if (
      trigger.getTriggerSourceId() !==
      installationConfig.REGISTRATION_SPREADSHEET_ID
    ) {
      throw new Error('Registration trigger points to the wrong spreadsheet.');
    }

    return 'Installed on the central Registration spreadsheet.';
  });

  check('Video scheduler trigger', () => {
    const triggers = ScriptApp.getProjectTriggers().filter(
      trigger =>
        trigger.getHandlerFunction() === 'runVideoAccessScheduler'
    );

    if (triggers.length !== 1) {
      throw new Error(
        'Expected exactly one scheduler trigger; found ' +
        triggers.length
      );
    }

    if (
      triggers[0].getEventType() !== ScriptApp.EventType.CLOCK
    ) {
      throw new Error('Scheduler trigger is not time-driven.');
    }

    return 'Time-driven scheduler trigger is installed.';
  });

  // Email service authorization

  check('Email authorization', () => {
    const quota = MailApp.getRemainingDailyQuota();

    if (quota <= 0) {
      throw new Error('No email quota remaining today.');
    }

    return 'Email service accessible. Remaining quota: ' + quota;
  });

  // Advanced Drive API authorization

  check('Advanced Drive API', () => {
    const folder = DriveApp.getFolderById(
      installationConfig.VIDEOS_FOLDER_ID
    );
    const files = folder.getFiles();

    if (!files.hasNext()) {
      throw new Error('No video files available for permission test.');
    }

    const video = files.next();

    const permissions = Drive.Permissions.list(
      video.getId(),
      {
        fields: 'permissions(id,type,role)'
      }
    );

    return 'Drive API accessible. Read permissions for: ' +
      video.getName();
  });

  // 7.1. Verification Web App
  check('Verification Web App', () => {
    const response = UrlFetchApp.fetch(
      installationConfig.VERIFICATION_WEB_APP_URL,
      {
        muteHttpExceptions: true,
        followRedirects: true
      }
    );

    const status = response.getResponseCode();

    if (status !== 200) {
      throw new Error('Web App returned HTTP ' + status);
    }

    return 'Web App responded successfully (HTTP 200).';
  });

  // 8. Final report

  Logger.log('');
  Logger.log('--------------- RESULTS ---------------');

  results.forEach(result => {
    const status = result.passed ? 'PASS' : 'FAIL';
    Logger.log(
      status + ' | ' + result.name + ' | ' + result.detail
    );
  });

  const summary = summarizeCourseReadiness_(results);
  Logger.log('---------------------------------------');
  Logger.log('Passed: ' + summary.passed);
  Logger.log('Failed: ' + summary.failed);

  Logger.log(
    summary.ready
      ? 'COURSE READY'
      : 'COURSE NOT READY'
  );

  Logger.log('====================================');

  return summary;
}

function summarizeCourseReadiness_(results) {
  const passed = results.filter(result => result.passed).length;
  const failedChecks = results
    .filter(result => !result.passed)
    .map(result => ({
      name: result.name,
      reason: result.detail
    }));

  return {
    ready: failedChecks.length === 0,
    passed: passed,
    failed: failedChecks.length,
    results: results,
    failedChecks: failedChecks
  };
}

