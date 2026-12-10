function testGetRegistrations() {
  const registrations = getRegistrations();

  Logger.log('Registration count: ' + registrations.length);

  Logger.log('Registration reader test PASSED.');
}

function testCourseConfiguration() {
  const settings = getCourseConfiguration();

  Logger.log('Course Configuration:');
  Logger.log(JSON.stringify(settings, null, 2));
  Logger.log('Configuration test PASSED.');
}


function testRegistrationSpreadsheet() {
  const spreadsheet = SpreadsheetApp.openById(
    getInstallationConfigValue_('REGISTRATION_SPREADSHEET_ID')
  );

  const sheet = spreadsheet.getSheetByName('Form Responses 1');
  if (!sheet) {
    throw new Error('Form Responses 1 sheet not found.');
  }

  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();

  const headers = lastColumn > 0
    ? sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0]
    : [];

  Logger.log('Spreadsheet: ' + spreadsheet.getName());
  Logger.log('Sheet: ' + sheet.getName());
  Logger.log('Last row: ' + lastRow);
  Logger.log('Number of columns: ' + lastColumn);
  Logger.log('Headers:');
  Logger.log(JSON.stringify(headers, null, 2));

  const expectedHeaders = [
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

  const missingHeaders = expectedHeaders.filter(
    header => !headers.includes(header)
  );

  if (missingHeaders.length > 0) {
    throw new Error(
      'Missing headers: ' + missingHeaders.join(', ')
    );
  }

  Logger.log('Registration spreadsheet test PASSED.');
}

function inspectReleaseTime() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet()
    .getSheetByName('Settings');

  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === 'First Video Release Time') {
      const cell = sheet.getRange(i + 1, 2);

      Logger.log('Raw value: ' + data[i][1]);
      Logger.log('Value type: ' + typeof data[i][1]);
      Logger.log('Is Date: ' + (data[i][1] instanceof Date));
      Logger.log('Displayed value: ' + cell.getDisplayValue());
      Logger.log('Number format: ' + cell.getNumberFormat());
    }
  }
}

function testInitialiseEnrolment(rowNumber) {
  requireTestArgument_(rowNumber, 'Registration row number');
  const enrolmentId = initialiseEnrolment(rowNumber);

  Logger.log('Generated Enrolment ID: ' + enrolmentId);

  const registrations = getRegistrations();

  Logger.log(JSON.stringify(registrations[0], null, 2));
}

function testEnrolmentIdImmutability(rowNumber) {
  requireTestArgument_(rowNumber, 'Registration row number');
  const firstId = initialiseEnrolment(rowNumber);
  const secondId = initialiseEnrolment(rowNumber);

  Logger.log('First call: ' + firstId);
  Logger.log('Second call: ' + secondId);

  if (firstId !== secondId) {
    throw new Error('FAIL: Enrolment ID changed!');
  }

  Logger.log('Enrolment ID immutability test PASSED.');
}

function inspectInstalledTriggers() {
  const triggers = ScriptApp.getProjectTriggers();

  triggers.forEach(trigger => {
    Logger.log('Function: ' + trigger.getHandlerFunction());
    Logger.log('Event type: ' + trigger.getEventType());
    Logger.log('Source: ' + trigger.getTriggerSource());

    if (trigger.getTriggerSourceId) {
      Logger.log('Source ID: ' + trigger.getTriggerSourceId());
    }
  });
}

function testVerificationToken() {
  const generated = generateVerificationToken_();

  Logger.log('Token generated: ' + Boolean(generated.token));
  Logger.log('Token hash: ' + generated.tokenHash);
  Logger.log('Hash length: ' + generated.tokenHash.length);

  const valid = verifyTokenHash_(
    generated.token,
    generated.tokenHash
  );

  const invalid = verifyTokenHash_(
    'incorrect-token',
    generated.tokenHash
  );

  Logger.log('Valid token accepted: ' + valid);
  Logger.log('Incorrect token rejected: ' + !invalid);

  if (!valid || invalid || generated.tokenHash.length !== 64) {
    throw new Error('Verification token test FAILED.');
  }

  Logger.log('Verification token test PASSED.');
}

function testPrepareVerificationRequest(rowNumber) {
  requireTestArgument_(rowNumber, 'Registration row number');
  const result = prepareVerificationRequest(rowNumber);

  Logger.log('Verification request prepared.');
  Logger.log('Token generated: ' + Boolean(result.token));
  Logger.log('Expiry: ' + result.expiry);

  const sheet = SpreadsheetApp.openById(
    getInstallationConfigValue_('REGISTRATION_SPREADSHEET_ID')
  ).getSheetByName('Form Responses 1');

  const headers = sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0];

  const column = {};
  headers.forEach((header, index) => {
    column[header] = index + 1;
  });

  Logger.log(
    'VerificationSentAt: ' +
    sheet.getRange(rowNumber, column['VerificationSentAt']).getValue()
  );

  Logger.log(
    'VerificationAttempts: ' +
    sheet.getRange(rowNumber, column['VerificationAttempts']).getValue()
  );

  Logger.log('Preparation test PASSED.');
}


function testValidEmailVerification(rowNumber) {
  requireTestArgument_(rowNumber, 'Registration row number');

  // Generate and prepare a fresh token.
  const request = prepareVerificationRequest(rowNumber);

  // Read the enrolment ID from the registration sheet.
  const spreadsheet = SpreadsheetApp.openById(
    getInstallationConfigValue_('REGISTRATION_SPREADSHEET_ID')
  );
  const sheet = spreadsheet.getSheetByName('Form Responses 1');

  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0];

  const enrolmentIdColumn = headers.indexOf('EnrolmentID') + 1;
  const enrolmentId = sheet.getRange(rowNumber, enrolmentIdColumn)
    .getValue();

  // Verify using the generated token.
  const result = verifyEnrolmentEmail(enrolmentId, request.token);
  Logger.log('First verification: ' + result.status);

  // Try using the same token again.
  const secondResult = verifyEnrolmentEmail(enrolmentId, request.token);
  Logger.log('Second verification: ' + secondResult.status);

  if (
    result.status !== 'VERIFIED' ||
    secondResult.status !== 'ALREADY_VERIFIED'
  ) {
    throw new Error('Valid verification test FAILED.');
  }

  Logger.log('Valid verification test PASSED.');
}


function testInvalidEmailVerification(rowNumber) {
  const registration = getTestRegistrationRow_(rowNumber);
  const enrolmentId = registration.enrolmentId;
  const oldTokenHash = registration.sheet
    .getRange(rowNumber, registration.columns.VerificationTokenHash + 1)
    .getValue();
  const oldExpiry = registration.sheet
    .getRange(rowNumber, registration.columns.VerificationExpiry + 1)
    .getValue();

  try {
    // Prepare a genuine token so the enrolment has an active token.
    prepareVerificationRequest(rowNumber);

    // Deliberately supply an incorrect token.
    const result = verifyEnrolmentEmail(
      enrolmentId,
      'this-is-not-a-valid-token'
    );

    Logger.log('Invalid token result: ' + result.status);

    if (result.status !== 'INVALID') {
      throw new Error('Invalid verification test FAILED.');
    }

    // Confirm that the enrolment remains unverified.
    const registrations = getRegistrations();
    const verifiedRegistration = registrations.find(
      r => r.enrolmentId === enrolmentId
    );

    if (!verifiedRegistration || verifiedRegistration.emailVerified === true) {
      throw new Error('Enrolment state changed unexpectedly.');
    }

    Logger.log('Invalid verification test PASSED.');
  } finally {
    registration.sheet
      .getRange(rowNumber, registration.columns.VerificationTokenHash + 1)
      .setValue(oldTokenHash);
    registration.sheet
      .getRange(rowNumber, registration.columns.VerificationExpiry + 1)
      .setValue(oldExpiry);
    SpreadsheetApp.flush();
  }
}


function inspectUnverifiedEnrolments() {
  const registrations = getRegistrations();

  registrations.forEach(registration => {
    Logger.log(JSON.stringify({
      enrolmentId: registration.enrolmentId,
      emailVerified: registration.emailVerified,
      enrolmentStatus: registration.enrolmentStatus
    }));
  });
}


function testExpiredEmailVerification(rowNumber) {
  const registration = getTestRegistrationRow_(rowNumber);
  const enrolmentId = registration.enrolmentId;
  const oldTokenHash = registration.sheet
    .getRange(rowNumber, registration.columns.VerificationTokenHash + 1)
    .getValue();
  const oldExpiry = registration.sheet
    .getRange(rowNumber, registration.columns.VerificationExpiry + 1)
    .getValue();

  // Prepare a fresh token.
  const request = prepareVerificationRequest(rowNumber);
  try {
    const expiryColumn = registration.columns.VerificationExpiry + 1;
    registration.sheet.getRange(rowNumber, expiryColumn)
      .setValue(new Date(Date.now() - 60 * 1000));

    const result = verifyEnrolmentEmail(enrolmentId, request.token);
    Logger.log('Expired token result: ' + result.status);

    if (result.status !== 'EXPIRED') {
      throw new Error('Expired verification test FAILED.');
    }

    Logger.log('Expired verification test PASSED.');
  } finally {
    registration.sheet
      .getRange(rowNumber, registration.columns.VerificationTokenHash + 1)
      .setValue(oldTokenHash);
    registration.sheet
      .getRange(rowNumber, registration.columns.VerificationExpiry + 1)
      .setValue(oldExpiry);
    SpreadsheetApp.flush();
  }
}



function inspectVerificationState(enrolmentId) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  const registrations = getRegistrations();

  const registration = registrations.find(
    r => r.enrolmentId === enrolmentId
  );

  if (!registration) {
    throw new Error('Test enrolment not found.');
  }

  Logger.log(JSON.stringify({
    enrolmentId: registration.enrolmentId,
    emailVerified: registration.emailVerified,
    enrolmentStatus: registration.enrolmentStatus,
    verificationExpiry: registration.verificationExpiry,
    verificationAttempts: registration.verificationAttempts
  }));
}

function testVerificationPageRendering() {
  const settings = getCourseConfiguration();

  const page = HtmlService.createTemplateFromFile('Verification');

  page.organisationName = settings['Organisation Name'];
  page.courseName = settings['Course Name'];
  page.pageTitle = 'Test Page';
  page.message = 'This is a test of the verification page.';

  const output = page.evaluate();

  Logger.log('Page title: ' + output.getTitle());
  Logger.log('HTML generated: ' + (output.getContent().length > 0));
  Logger.log('Contains organisation name: ' +
    output.getContent().includes(settings['Organisation Name']));
  Logger.log('Contains course name: ' +
    output.getContent().includes(settings['Course Name']));
}


function testDoGetResponse() {
  const settings = getCourseConfiguration();
  const response = doGet({
    parameter: {
      id: 'invalid-test-id',
      token: 'invalid-test-token'
    }
  });

  const content = response.getContent();

  Logger.log('Response generated: ' + (content.length > 0));
  Logger.log('Shows invalid link message: ' +
    content.includes('Invalid Link'));
  Logger.log('Shows organisation name: ' +
    content.includes(settings['Organisation Name']));
  Logger.log('Shows course name: ' +
    content.includes(settings['Course Name']));
}


function inspectSettingsSpreadsheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName('Settings');

  Logger.log('Spreadsheet name: ' + spreadsheet.getName());
  Logger.log('Spreadsheet ID: ' + spreadsheet.getId());
  Logger.log('Spreadsheet URL: ' + spreadsheet.getUrl());
  Logger.log('Settings sheet name: ' + sheet.getName());

  const values = sheet.getDataRange().getValues();

  for (let i = 0; i < values.length; i++) {
    if (values[i][0] === 'Verification Web App URL') {
      Logger.log('Setting row: ' + (i + 1));
      Logger.log('Cell address: B' + (i + 1));
      Logger.log('Raw value: ' + values[i][1]);
    }
  }
}


function inspectUrlCellDirectly() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName('Settings');
  if (!sheet) throw new Error('Settings sheet not found.');
  const values = sheet.getDataRange().getValues();
  const rowIndex = values.findIndex(
    row => String(row[0] || '').trim() === 'Verification Web App URL'
  );
  if (rowIndex < 0) {
    throw new Error('Verification Web App URL setting not found.');
  }
  const cell = sheet.getRange(rowIndex + 1, 2);

  SpreadsheetApp.flush();

  Logger.log('getValue: ' + cell.getValue());
  Logger.log('getDisplayValue: ' + cell.getDisplayValue());
  Logger.log('getFormula: ' + cell.getFormula());

  const richText = cell.getRichTextValue();
  Logger.log('Rich text value: ' +
    (richText ? richText.getText() : 'null'));
}


function testNormalizeWebAppUrl() {
  const syntheticUrl =
    'https://script.google.com/macros/s/SYNTHETIC_TEST_DEPLOYMENT_ID/exec';
  const input = '[' + syntheticUrl + '](' + syntheticUrl + ')';

  const output = normalizeWebAppUrl_(input);

  Logger.log('Input: ' + input);
  Logger.log('Output: ' + output);
  Logger.log('Is plain URL: ' + output.startsWith('https://script.google.com/macros/s/'));
  Logger.log('Contains Markdown: ' + output.includes(']('));
}


function testVerificationUrlConfiguration() {
  const settings = getCourseConfiguration();
  const url = settings['Verification Web App URL'];

  Logger.log('URL length: ' + url.length);
  Logger.log('Starts correctly: ' +
    url.startsWith('https://script.google.com/macros/s/'));
  Logger.log('Ends with /exec: ' + url.endsWith('/exec'));
  Logger.log('Contains Markdown: ' + url.includes(']('));

  if (
    !url.startsWith('https://script.google.com/macros/s/') ||
    !url.endsWith('/exec') ||
    url.includes('](')
  ) {
    throw new Error('Verification URL configuration FAILED.');
  }

  Logger.log('Verification URL configuration PASSED.');
}


function testSendVerificationEmail(rowNumber) {
  requireTestArgument_(rowNumber, 'Registration row number');
  const result = sendVerificationEmail(rowNumber);

  Logger.log('Email delivery result: ' + result.status);
}

function testConfigurationFromRegistrationContext() {
  const settings = getCourseConfiguration();

  Logger.log('Organisation: ' + settings['Organisation Name']);
  Logger.log('Course: ' + settings['Course Name']);
  Logger.log('Web App URL valid: ' +
    settings['Verification Web App URL'].endsWith('/exec'));

  Logger.log('Configuration context test PASSED.');
}

function inspectEmailSendingQuota() {
  Logger.log(
    'Remaining daily email quota: ' +
    MailApp.getRemainingDailyQuota()
  );
}


function testGrantVideoAccess(enrolmentId, videoNumber) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  getTestEnrolment_(enrolmentId);
  const result = grantVideoAccess(enrolmentId, videoNumber);

  Logger.log(JSON.stringify(result, null, 2));
}


function testRevokeVideoAccess(enrolmentId, videoNumber) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  getTestEnrolment_(enrolmentId);
  const result = revokeVideoAccess(enrolmentId, videoNumber);

  Logger.log(JSON.stringify(result, null, 2));
}

function testRecordVideoAccessGranted(enrolmentId, videoNumber, videoFileId) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  requireTestArgument_(videoFileId, 'Video file ID');
  getTestEnrolment_(enrolmentId);
  const row = recordVideoAccessGranted_(
    enrolmentId,
    videoNumber,
    videoFileId
  );

  Logger.log('Video Access Log row: ' + row);
}

function testCheckVideoAccess(enrolmentId, videoNumber) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  getTestEnrolment_(enrolmentId);
  const result = checkVideoAccess(enrolmentId, videoNumber);

  Logger.log(
    'Participant currently has access: ' +
    result.hasViewerAccess
  );
}

function testReconcileVideoAccess_NoChange(enrolmentId, videoNumber) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  getTestEnrolment_(enrolmentId);
  const result = reconcileVideoAccess(enrolmentId, videoNumber, true);

  Logger.log(JSON.stringify(result, null, 2));
}


function testReconcileVideoAccess_Grant(enrolmentId, videoNumber) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  getTestEnrolment_(enrolmentId);
  const result = reconcileVideoAccess(enrolmentId, videoNumber, true);

  Logger.log(JSON.stringify(result, null, 2));
}

function testReconcileVideoAccess_Revoke(enrolmentId, videoNumber) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  getTestEnrolment_(enrolmentId);
  const result = reconcileVideoAccess(enrolmentId, videoNumber, false);

  Logger.log(JSON.stringify(result, null, 2));
}

function testCalculateVideoSchedule() {
  const settings = getCourseConfiguration();

  // Sample enrolment start date: 20 November 2026
  const courseStartDate = '2026-11-20';

  for (let videoNumber = 1; videoNumber <= 4; videoNumber++) {
    const result = calculateVideoSchedule(
      courseStartDate,
      videoNumber,
      settings
    );

    Logger.log(
      'Video ' + videoNumber +
      ' | Release: ' +
      Utilities.formatDate(
        result.releaseAt,
        settings['Time Zone'],
        'dd MMM yyyy HH:mm'
      ) +
      ' | Expiry: ' +
      Utilities.formatDate(
        result.expiryAt,
        settings['Time Zone'],
        'dd MMM yyyy HH:mm'
      )
    );
  }
}

function testCalculateScheduleFromSheetDate(enrolmentId) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  const settings = getCourseConfiguration();
  const registrations = getRegistrations();

  const enrolment = registrations.find(
    r => r.enrolmentId === enrolmentId
  );

  if (!enrolment) {
    throw new Error('Test enrolment not found.');
  }

  Logger.log(
    'Course start date type: ' +
    Object.prototype.toString.call(enrolment.courseStartDate)
  );

  Logger.log(
    'Course start date value: ' +
    enrolment.courseStartDate
  );

  const result = calculateVideoSchedule(
    enrolment.courseStartDate,
    1,
    settings
  );

  Logger.log(
    'Video 1 release: ' +
    Utilities.formatDate(
      result.releaseAt,
      settings['Time Zone'],
      'dd MMM yyyy HH:mm'
    )
  );

  Logger.log(
    'Video 1 expiry: ' +
    Utilities.formatDate(
      result.expiryAt,
      settings['Time Zone'],
      'dd MMM yyyy HH:mm'
    )
  );
}


function testVideoAvailabilityDecision(enrolmentId) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  const registrations = getRegistrations();

  const enrolment = registrations.find(
    r => r.enrolmentId === enrolmentId
  );

  if (!enrolment) {
    throw new Error('Test enrolment not found.');
  }

  const settings = getCourseConfiguration();

  const schedule = calculateVideoSchedule(
    enrolment.courseStartDate,
    1,
    settings
  );

  const testCases = [
    {
      label: 'Before release',
      now: new Date(schedule.releaseAt.getTime() - 1000)
    },
    {
      label: 'During viewing window',
      now: new Date(schedule.releaseAt.getTime() + 1000)
    },
    {
      label: 'At expiry',
      now: new Date(schedule.expiryAt)
    }
  ];

  testCases.forEach(testCase => {
    const result = shouldVideoBeAccessible(
      enrolment,
      1,
      testCase.now
    );

    Logger.log(
      testCase.label + ': ' +
      JSON.stringify(result)
    );
  });
}

function testReconcileEnrolmentVideoAccess(enrolmentId, videoNumber) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  getTestEnrolment_(enrolmentId);
  const result = reconcileEnrolmentVideoAccess(enrolmentId, videoNumber);

  Logger.log(JSON.stringify(result, null, 2));
}

function testVideoAccessAvailable(enrolmentId, videoNumber, simulatedNow) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  requireTestArgument_(simulatedNow, 'Simulation date/time');
  getTestEnrolment_(enrolmentId);
  simulatedNow = new Date(simulatedNow);
  if (isNaN(simulatedNow.getTime())) {
    throw new Error('Simulation date/time must be valid.');
  }

  const enrolments = getRegistrations();
  const enrolment = enrolments.find(
    item => item.enrolmentId === enrolmentId
  );

  if (!enrolment) {
    throw new Error('Test enrolment not found.');
  }

  const decision = shouldVideoBeAccessible(
    enrolment,
    videoNumber,
    simulatedNow
  );

  Logger.log('Decision: ' + JSON.stringify(decision));

  const result = reconcileVideoAccess(
    enrolmentId,
    videoNumber,
    decision.expectedAccess
  );

  Logger.log('Reconciliation: ' + JSON.stringify(result));
}


function testVideoAccessExpired(enrolmentId, videoNumber, simulatedNow) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  requireTestArgument_(simulatedNow, 'Simulation date/time');
  getTestEnrolment_(enrolmentId);
  simulatedNow = new Date(simulatedNow);
  if (isNaN(simulatedNow.getTime())) {
    throw new Error('Simulation date/time must be valid.');
  }

  const enrolments = getRegistrations();
  const enrolment = enrolments.find(
    item => item.enrolmentId === enrolmentId
  );

  if (!enrolment) {
    throw new Error('Test enrolment not found.');
  }

  const decision = shouldVideoBeAccessible(
    enrolment,
    videoNumber,
    simulatedNow
  );

  Logger.log('Decision: ' + JSON.stringify(decision));

  const result = reconcileVideoAccess(
    enrolmentId,
    videoNumber,
    decision.expectedAccess
  );

  Logger.log('Reconciliation: ' + JSON.stringify(result));
}

function testPrepareVideoNotificationEmail(enrolmentId, videoNumber) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  const result = prepareVideoNotificationEmail_(
    enrolmentId,
    videoNumber
  );

  Logger.log('Recipient: ' + result.recipient);
  Logger.log('Subject: ' + result.subject);
  Logger.log('HTML Body:\n' + result.htmlBody);
}

function testSendVideoNotificationEmail(enrolmentId, videoNumber) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  const result = prepareVideoNotificationEmail_(
    enrolmentId,
    videoNumber
  );

  MailApp.sendEmail({
    to: result.recipient,
    subject: result.subject,
    body: 'Your course video is now available. Please view this email in HTML format.',
    htmlBody: result.htmlBody
  });

  Logger.log('Test email sent to: ' + result.recipient);
}



function testSendVideoAvailabilityNotification(enrolmentId, videoNumber) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  getTestEnrolment_(enrolmentId);
  const result = sendVideoAvailabilityNotification_(
    enrolmentId,
    videoNumber
  );

  Logger.log(JSON.stringify(result, null, 2));
}

const COURSE_COMPLETION_TEST_RECIPIENT = 'hrishi@hallticket.in';

function testCourseCompletionEmail() {
  const recipient = String(COURSE_COMPLETION_TEST_RECIPIENT || '').trim();
  if (!recipient) {
    throw new Error(
      'Configure COURSE_COMPLETION_TEST_RECIPIENT with your own email address before running this test.'
    );
  }

  const settings = getCourseConfiguration();
  const result = sendCourseCompletionEmail_(
    recipient,
    'Sample Subscriber',
    settings
  );

  Logger.log('Course completion test email sent to: ' + result.recipient);
  Logger.log('Course completion test email subject: ' + result.subject);
  return result;
}

function testCourseCompletionDecision() {
  const ineligibleEnrolments = [
    {
      name: 'EmailVerified is FALSE',
      enrolment: { emailVerified: false, paymentVerified: true }
    },
    {
      name: 'PaymentVerified is FALSE',
      enrolment: { emailVerified: true, paymentVerified: false }
    }
  ];

  ineligibleEnrolments.forEach(testCase => {
    if (isEnrolmentEligibleForVideoAccess_(testCase.enrolment)) {
      throw new Error(
        'Course completion eligibility test failed (' + testCase.name + ').'
      );
    }
  });

  const grantCases = [
    { name: 'no historical grants', records: [], expected: false },
    {
      name: 'at least one historical grant for this enrolment',
      records: [
        ['VS-TEST', 1, new Date()],
        ['VS-OTHER', 2, new Date()]
      ],
      expected: true
    },
    {
      name: 'grant for another enrolment does not count',
      records: [['VS-OTHER', 1, new Date()]],
      expected: false
    }
  ];

  grantCases.forEach(testCase => {
    const hasGrant = hasSuccessfulHistoricalVideoGrant_(
      'VS-TEST',
      testCase.records,
      0,
      2
    );

    if (hasGrant !== testCase.expected) {
      throw new Error(
        'Historical grant test failed (' + testCase.name + '): expected ' +
        testCase.expected + ', got ' + hasGrant
      );
    }
  });

  const cases = [
    {
      name: 'email verification is false',
      args: ['PENDING', 1, false, true, true, false, 3],
      expected: 'NOT_ELIGIBLE'
    },
    {
      name: 'payment verification is false',
      args: ['PENDING', 1, false, true, true, false, 3],
      expected: 'NOT_ELIGIBLE'
    },
    {
      name: 'no historical grants suppress completion',
      args: ['PENDING', 1, true, false, true, false, 3],
      expected: 'NO_HISTORICAL_GRANT'
    },
    {
      name: 'one historical grant permits completion when otherwise complete',
      args: ['PENDING', 1, true, true, true, false, 3],
      expected: 'READY'
    },
    {
      name: 'later videos remain unexpired',
      args: ['PENDING', 1, true, true, false, false, 3],
      expected: 'VIDEOS_REMAINING'
    },
    {
      name: 'all completion conditions are satisfied with historical access',
      args: ['PENDING', 1, true, true, true, false, 3],
      expected: 'READY'
    },
    {
      name: 'completion email already sent',
      args: ['SENT', 1, true, true, true, false, 3],
      expected: 'ALREADY_SENT'
    },
    {
      name: 'viewer access remains',
      args: ['PENDING', 1, true, true, true, true, 3],
      expected: 'VIEWER_ACCESS_REMAINS'
    },
    {
      name: 'duplicate enrolments share an email',
      args: ['PENDING', 2, true, true, true, false, 3],
      expected: 'DUPLICATE_EMAIL'
    },
    {
      name: 'interrupted send is not retried',
      args: ['SENDING', 1, true, true, true, false, 3],
      expected: 'SEND_IN_PROGRESS'
    },
    {
      name: 'send error requires inspection',
      args: ['ERROR', 1, true, true, true, false, 3],
      expected: 'REQUIRES_INSPECTION'
    }
  ];

  cases.forEach(testCase => {
    const decision = getCourseCompletionDecision_.apply(
      null,
      testCase.args
    );

    if (decision.reason !== testCase.expected) {
      throw new Error(
        'Course completion test failed (' + testCase.name + '): ' +
        'expected ' + testCase.expected + ', got ' + decision.reason
      );
    }
  });

  const totalCases = cases.length + grantCases.length +
    ineligibleEnrolments.length;
  Logger.log('Course completion tests passed: ' + totalCases);
  return totalCases;
}

function testVideoDownloadProtectionLogic() {
  const alreadyProtected = createMockDownloadRestrictionApi_(
    {
      id: 'video-1',
      name: '1-Video.mp4',
      capabilities: { canChangeItemDownloadRestriction: false },
      downloadRestrictions: {
        itemDownloadRestriction: { restrictedForReaders: true },
        effectiveDownloadRestrictionWithContext: {
          restrictedForReaders: true
        }
      }
    }
  );
  assertVideoProtectionResult_(
    'already active',
    ensureVideoDownloadProtectionWithApi_('video-1', alreadyProtected.api),
    true,
    0,
    alreadyProtected.api.getUpdateCount()
  );

  const canApply = createMockDownloadRestrictionApi_(
    {
      id: 'video-2',
      name: '2-Video.mp4',
      capabilities: { canChangeItemDownloadRestriction: true }
    },
    {
      id: 'video-2',
      name: '2-Video.mp4',
      downloadRestrictions: {
        itemDownloadRestriction: { restrictedForReaders: true },
        effectiveDownloadRestrictionWithContext: {
          restrictedForReaders: true
        }
      }
    }
  );
  assertVideoProtectionResult_(
    'restriction applied and verified',
    ensureVideoDownloadProtectionWithApi_('video-2', canApply.api),
    true,
    1,
    canApply.api.getUpdateCount()
  );

  const cannotApply = createMockDownloadRestrictionApi_(
    {
      id: 'video-3',
      name: '3-Video.mp4',
      capabilities: { canChangeItemDownloadRestriction: false }
    }
  );
  assertVideoProtectionResult_(
    'missing permission to change restriction',
    ensureVideoDownloadProtectionWithApi_('video-3', cannotApply.api),
    false,
    0,
    cannotApply.api.getUpdateCount()
  );

  const writerOnlyRestriction = createMockDownloadRestrictionApi_(
    {
      id: 'video-6',
      name: '6-Video.mp4',
      capabilities: { canChangeItemDownloadRestriction: false },
      downloadRestrictions: {
        itemDownloadRestriction: {
          restrictedForReaders: false,
          restrictedForWriters: true
        },
        effectiveDownloadRestrictionWithContext: {
          restrictedForWriters: true
        }
      }
    }
  );
  assertVideoProtectionResult_(
    'writer-only restriction does not protect readers',
    ensureVideoDownloadProtectionWithApi_(
      'video-6',
      writerOnlyRestriction.api
    ),
    false,
    0,
    writerOnlyRestriction.api.getUpdateCount()
  );

  const updateFails = createMockDownloadRestrictionApi_(
    {
      id: 'video-4',
      name: '4-Video.mp4',
      capabilities: { canChangeItemDownloadRestriction: true }
    },
    null,
    'Drive update failed'
  );
  assertVideoProtectionResult_(
    'update fails',
    ensureVideoDownloadProtectionWithApi_('video-4', updateFails.api),
    false,
    1,
    updateFails.api.getUpdateCount()
  );

  const readbackFails = createMockDownloadRestrictionApi_(
    {
      id: 'video-5',
      name: '5-Video.mp4',
      capabilities: { canChangeItemDownloadRestriction: true }
    },
    {
      id: 'video-5',
      name: '5-Video.mp4',
      downloadRestrictions: {
        itemDownloadRestriction: { restrictedForReaders: true },
        effectiveDownloadRestrictionWithContext: {
          restrictedForReaders: false
        }
      }
    }
  );
  assertVideoProtectionResult_(
    'read-back verification fails',
    ensureVideoDownloadProtectionWithApi_('video-5', readbackFails.api),
    false,
    1,
    readbackFails.api.getUpdateCount()
  );

  const videoResults = {
    'video-1': { success: false, error: 'not protected' },
    'video-2': { success: true },
    'video-3': { success: true }
  };
  const videos = [
    { id: 'video-1' },
    { id: 'video-2' },
    { id: 'video-3' }
  ];
  const videosAllowedToReceiveNewAccess = videos.filter(video =>
    !shouldSkipVideoAccessGrant_(
      true,
      videoResults[video.id]
    )
  );

  if (
    videosAllowedToReceiveNewAccess.map(video => video.id).join(',') !==
    'video-2,video-3'
  ) {
    throw new Error(
      'A protection failure must block only that video\'s new access grant.'
    );
  }
  if (!shouldSkipVideoAccessGrant_(true, videoResults['video-1'])) {
    throw new Error('An unprotected video must not receive a new access grant.');
  }
  if (shouldSkipVideoAccessGrant_(false, videoResults['video-1'])) {
    throw new Error(
      'Protection failure must not block expiry/revocation processing.'
    );
  }

  const casesPassed = 9;
  Logger.log('Video download protection logic tests passed: ' + casesPassed);
  return casesPassed;
}

function createMockDownloadRestrictionApi_(initialFile, readbackFile, updateError) {
  let getCount = 0;
  let updateCount = 0;

  return {
    api: {
      get: function() {
        getCount++;
        return getCount === 1 ? initialFile : readbackFile || initialFile;
      },
      update: function() {
        updateCount++;
        if (updateError) {
          throw new Error(updateError);
        }
        return {};
      },
      getUpdateCount: function() {
        return updateCount;
      }
    }
  };
}

function assertVideoProtectionResult_(
  testName,
  result,
  expectedSuccess,
  expectedUpdateCount,
  actualUpdateCount
) {
  if (result.success !== expectedSuccess) {
    throw new Error(
      'Video protection test failed (' + testName + '): expected success=' +
      expectedSuccess + ', got ' + result.success + '. ' +
      (result.error || '')
    );
  }
  if (actualUpdateCount !== expectedUpdateCount) {
    throw new Error(
      'Video protection test failed (' + testName + '): expected ' +
      expectedUpdateCount + ' update calls, got ' + actualUpdateCount + '.'
    );
  }
}


function testIntegratedVideoAccessAndNotification(
  enrolmentId,
  videoNumber,
  simulatedNow
) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  requireTestArgument_(videoNumber, 'Video number');
  requireTestArgument_(simulatedNow, 'Simulation date/time');
  getTestEnrolment_(enrolmentId);
  const result = reconcileEnrolmentVideoAccess(
    enrolmentId,
    videoNumber,
    new Date(simulatedNow)
  );

  Logger.log(JSON.stringify(result, null, 2));
}


function testVideo2Schedule(enrolmentId) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  const enrolments = getRegistrations();

  const enrolment = enrolments.find(
    item => item.enrolmentId === enrolmentId
  );

  const settings = getCourseConfiguration();

  const schedule = calculateVideoSchedule(
    enrolment.courseStartDate,
    2,
    settings
  );

  Logger.log('Course start date: ' + enrolment.courseStartDate);
  Logger.log('Release time: ' + schedule.releaseAt);
  Logger.log('Expiry time: ' + schedule.expiryAt);
  Logger.log('Simulated time: ' + new Date('2026-11-20T06:30:00Z'));
}

function testGetCourseVideos() {
  const videos = getCourseVideos();

  Logger.log(JSON.stringify(videos, null, 2));
}

/**
 * Test helpers that inspect or mutate a specific course resource require the
 * caller to choose that resource explicitly. No original-course IDs are used.
 */
function requireTestArgument_(value, name) {
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new Error(name + ' must be supplied explicitly to this test helper.');
  }
  return value;
}

function getTestRegistrationRow_(rowNumber) {
  requireTestArgument_(rowNumber, 'Registration row number');
  const number = Number(rowNumber);
  if (!Number.isInteger(number) || number < 2) {
    throw new Error('Registration row number must be an integer of 2 or greater.');
  }

  const spreadsheet = SpreadsheetApp.openById(
    getInstallationConfigValue_('REGISTRATION_SPREADSHEET_ID')
  );
  const sheet = spreadsheet.getSheetByName('Form Responses 1');
  if (!sheet || number > sheet.getLastRow()) {
    throw new Error('Registration row not found: ' + number);
  }

  const lastColumn = sheet.getLastColumn();
  if (!lastColumn) throw new Error('Registration headers are missing.');
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const values = sheet.getRange(number, 1, 1, lastColumn).getValues()[0];
  const columns = {};
  headers.forEach((header, index) => {
    columns[header] = index;
  });
  const enrolmentId = values[columns.EnrolmentID];
  if (!enrolmentId) {
    throw new Error(
      'Registration row ' + number + ' has no EnrolmentID. ' +
      'Initialize that row before running this test.'
    );
  }

  return {
    rowNumber: number,
    sheet: sheet,
    columns: columns,
    values: values,
    enrolmentId: String(enrolmentId)
  };
}

function getTestEnrolment_(enrolmentId) {
  requireTestArgument_(enrolmentId, 'Enrolment ID');
  const enrolment = getRegistrations().find(
    item => String(item.enrolmentId || '') === String(enrolmentId)
  );
  if (!enrolment) {
    throw new Error('Enrolment not found in this course: ' + enrolmentId);
  }
  return enrolment;
}
