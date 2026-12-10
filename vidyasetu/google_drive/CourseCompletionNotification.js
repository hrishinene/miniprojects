/**
 * Sends one course completion email per enrolment after every course video
 * has expired and the enrolment's email no longer has viewer access.
 */
function sendCourseCompletionNotification_(enrolmentId) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const registrations = getRegistrations();
    const enrolment = registrations.find(
      item => item.enrolmentId === enrolmentId
    );

    if (!enrolment) {
      throw new Error('Enrolment not found: ' + enrolmentId);
    }
    if (!String(enrolment.email || '').trim()) {
      throw new Error('Enrolment email is missing.');
    }

    const normalizedEmail = String(enrolment.email).trim().toLowerCase();
    const matchingEnrolments = registrations.filter(
      item =>
        String(item.email || '').trim().toLowerCase() === normalizedEmail
    );

    if (matchingEnrolments.length > 1) {
      Logger.log(
        'COURSE COMPLETION EMAIL SKIPPED | Duplicate email ' +
        normalizedEmail + ' is used by ' + matchingEnrolments.length +
        ' enrolments; no enrolment was modified.'
      );
      return { status: 'SKIPPED', reason: 'DUPLICATE_EMAIL' };
    }

    const spreadsheet = SpreadsheetApp.openById(
      getInstallationConfigValue_('REGISTRATION_SPREADSHEET_ID')
    );
    const sheet = spreadsheet.getSheetByName('Form Responses 1');
    if (!sheet) {
      throw new Error('Central Registration sheet not found.');
    }

    const lastColumn = sheet.getLastColumn();
    const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
    const columns = {};
    headers.forEach((header, index) => {
      columns[header] = index + 1;
    });

    const requiredHeaders = [
      'EnrolmentID',
      'CourseCompletionEmailStatus',
      'CourseCompletionEmailSentAt'
    ];
    requiredHeaders.forEach(header => {
      if (!columns[header]) {
        throw new Error('Missing Registration column: ' + header);
      }
    });

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      throw new Error('No Registration enrolments found.');
    }

    const rows = sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues();
    let targetRow = null;
    for (let index = 0; index < rows.length; index++) {
      if (rows[index][columns.EnrolmentID - 1] === enrolmentId) {
        targetRow = index + 2;
        break;
      }
    }
    if (!targetRow) {
      throw new Error('Enrolment row not found: ' + enrolmentId);
    }

    const statusCell = sheet.getRange(
      targetRow,
      columns.CourseCompletionEmailStatus
    );
    const currentStatus = String(statusCell.getValue() || '').trim();
    const statusReason = getCourseCompletionStatusSkipReason_(currentStatus);
    if (statusReason) {
      return { status: 'SKIPPED', reason: statusReason };
    }

    if (!isEnrolmentEligibleForVideoAccess_(enrolment)) {
      Logger.log(
        'COURSE COMPLETION EMAIL SKIPPED | Enrolment ' + enrolmentId +
        ' is not eligible for video access (EmailVerified=' +
        enrolment.emailVerified + ', PaymentVerified=' +
        enrolment.paymentVerified + ').'
      );
      return { status: 'SKIPPED', reason: 'NOT_ELIGIBLE' };
    }

    const settings = getCourseConfiguration();
    const videos = getCourseVideos();
    const hasHistoricalGrant = hasHistoricalVideoGrant_(enrolmentId);
    if (!hasHistoricalGrant) {
      Logger.log(
        'COURSE COMPLETION EMAIL SKIPPED | Enrolment ' + enrolmentId +
        ' has no successful historical video access grant.'
      );
      return {
        status: 'SKIPPED',
        reason: 'NO_HISTORICAL_GRANT'
      };
    }

    const now = new Date();
    const allVideosExpired = videos.length > 0 && videos.every(video => {
      const schedule = calculateVideoSchedule(
        enrolment.courseStartDate,
        video.videoNumber,
        settings
      );
      return now >= schedule.expiryAt;
    });
    const viewerAccessRemains = videos.some(video =>
      checkVideoAccess(enrolmentId, video.videoNumber).hasViewerAccess
    );

    const decision = getCourseCompletionDecision_(
      currentStatus,
      matchingEnrolments.length,
      true,
      hasHistoricalGrant,
      allVideosExpired,
      viewerAccessRemains,
      videos.length
    );

    if (decision.reason !== 'READY') {
      return { status: 'SKIPPED', reason: decision.reason };
    }

    // Treat blank status as a legacy PENDING record, then claim before send.
    if (!currentStatus) {
      statusCell.setValue('PENDING');
    }
    statusCell.setValue('SENDING');
    SpreadsheetApp.flush();

    try {
      sendCourseCompletionEmail_(
        enrolment.email,
        enrolment.name || 'Participant',
        settings
      );

    } catch (error) {
      statusCell.setValue('ERROR');
      SpreadsheetApp.flush();
      Logger.log(
        'COURSE COMPLETION EMAIL ERROR | Enrolment ' + enrolmentId +
        ' | ' + normalizedEmail + ' | ' + error.message
      );
      return { status: 'ERROR', error: error.message };
    }

    statusCell.setValue('SENT');
    sheet.getRange(
      targetRow,
      columns.CourseCompletionEmailSentAt
    ).setValue(new Date());
    SpreadsheetApp.flush();

    Logger.log(
      'Course completion email sent for enrolment ' + enrolmentId +
      ' to ' + normalizedEmail
    );
    return { status: 'SENT' };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Composes and sends the course completion email using its shared template.
 */
function sendCourseCompletionEmail_(recipient, participantName, settings) {
  const template = HtmlService.createTemplateFromFile(
    'CourseCompletionEmail'
  );
  template.organisationName = settings['Organisation Name'];
  template.logoUrl = settings['Organisation Logo URL'] || '';
  template.participantName = participantName || 'Participant';
  template.courseName = settings['Course Name'];
  template.supportEmail = settings['Support Email'] || '';
  template.supportContact = settings['Support Contact'] || '';

  const email = {
    to: recipient,
    subject: 'Course ' + settings['Course Name'] + ' Completed',
    body: 'Course ' + settings['Course Name'] +
      ' is complete. Thank you for participating!',
    htmlBody: template.evaluate().getContent()
  };

  MailApp.sendEmail(email);
  return { recipient: email.to, subject: email.subject };
}

/**
 * Pure completion gate, also used by the manual test helper.
 */
function getCourseCompletionDecision_(
  emailStatus,
  duplicateCount,
  eligible,
  hasHistoricalGrant,
  allVideosExpired,
  viewerAccessRemains,
  videoCount
) {
  if (duplicateCount > 1) {
    return { ready: false, reason: 'DUPLICATE_EMAIL' };
  }
  const statusReason = getCourseCompletionStatusSkipReason_(emailStatus);
  if (statusReason) {
    return { ready: false, reason: statusReason };
  }
  if (!eligible) {
    return { ready: false, reason: 'NOT_ELIGIBLE' };
  }
  if (!videoCount) {
    return { ready: false, reason: 'NO_VIDEOS' };
  }
  if (!hasHistoricalGrant) {
    return { ready: false, reason: 'NO_HISTORICAL_GRANT' };
  }
  if (!allVideosExpired) {
    return { ready: false, reason: 'VIDEOS_REMAINING' };
  }
  if (viewerAccessRemains) {
    return { ready: false, reason: 'VIEWER_ACCESS_REMAINS' };
  }
  return { ready: true, reason: 'READY' };
}

function hasHistoricalVideoGrant_(enrolmentId) {
  const spreadsheet = SpreadsheetApp.openById(
    getInstallationConfigValue_('REGISTRATION_SPREADSHEET_ID')
  );
  const sheet = spreadsheet.getSheetByName('Video Access Log');
  if (!sheet) {
    throw new Error('Video Access Log sheet not found.');
  }

  const lastColumn = sheet.getLastColumn();
  if (!lastColumn) {
    throw new Error('Video Access Log has no headers.');
  }

  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const columns = {};
  headers.forEach((header, index) => {
    columns[header] = index;
  });

  ['EnrolmentID', 'PermissionGrantedAt'].forEach(header => {
    if (columns[header] === undefined) {
      throw new Error('Missing Video Access Log column: ' + header);
    }
  });

  const lastRow = sheet.getLastRow();
  const records = lastRow > 1
    ? sheet.getRange(2, 1, lastRow - 1, lastColumn).getValues()
    : [];
  return hasSuccessfulHistoricalVideoGrant_(
    enrolmentId,
    records,
    columns.EnrolmentID,
    columns.PermissionGrantedAt
  );
}

function hasSuccessfulHistoricalVideoGrant_(
  enrolmentId,
  records,
  enrolmentColumn,
  grantTimestampColumn
) {
  return records.some(row => {
    const grantAt = row[grantTimestampColumn];
    return (
      row[enrolmentColumn] === enrolmentId &&
      grantAt !== '' && grantAt !== null && grantAt !== undefined
    );
  });
}

function getCourseCompletionStatusSkipReason_(emailStatus) {
  if (emailStatus === 'SENT') {
    return 'ALREADY_SENT';
  }
  if (emailStatus === 'SENDING') {
    return 'SEND_IN_PROGRESS';
  }
  if (emailStatus === 'ERROR' ||
      (emailStatus && emailStatus !== 'PENDING')) {
    return 'REQUIRES_INSPECTION';
  }
  return null;
}
