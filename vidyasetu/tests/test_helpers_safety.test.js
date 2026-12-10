const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const sourceDirectory = path.join(__dirname, '..', 'google_drive');
const testSource = fs.readFileSync(
  path.join(sourceDirectory, 'Test.js'),
  'utf8'
);
const readinessSource = fs.readFileSync(
  path.join(sourceDirectory, 'CourseReadiness.js'),
  'utf8'
);

test('test helpers contain no known original-course resource literals', () => {
  for (const staleValue of [
    '1wWr6rE3Tgg5izSGvP_bB0su5nfT8ReZ2LTDTlKp4gNE',
    'AKfycbx-UJJ6Bz5TawL69RLyGTz2X046zFOQqnTYRlvNpHWQOYpBwJdeXOoAGjXrKFM9sPTjHg',
    'VS-A1F50428E344',
    'VS-35C2D0622A20',
    '1U93PmUg8ijECBARtn2xH_u196x9rAMtu'
  ]) {
    assert.equal(testSource.includes(staleValue), false, staleValue);
  }
  assert.match(testSource, /SYNTHETIC_TEST_DEPLOYMENT_ID/);
});

test('Registration header checks include both completion tracking columns', () => {
  for (const header of [
    'CourseCompletionEmailStatus',
    'CourseCompletionEmailSentAt'
  ]) {
    assert.match(testSource, new RegExp("'" + header + "'"));
    assert.match(readinessSource, new RegExp("'" + header + "'"));
  }
});

test('resource-targeting manual helpers fail before work when arguments are omitted', () => {
  const context = vm.createContext({ Logger: { log() {} } });
  vm.runInContext(testSource, context, { filename: 'Test.js' });

  const helpers = [
    'testInitialiseEnrolment',
    'testEnrolmentIdImmutability',
    'testPrepareVerificationRequest',
    'testValidEmailVerification',
    'testInvalidEmailVerification',
    'testExpiredEmailVerification',
    'inspectVerificationState',
    'testSendVerificationEmail',
    'testGrantVideoAccess',
    'testRevokeVideoAccess',
    'testRecordVideoAccessGranted',
    'testCheckVideoAccess',
    'testReconcileVideoAccess_NoChange',
    'testReconcileVideoAccess_Grant',
    'testReconcileVideoAccess_Revoke',
    'testCalculateScheduleFromSheetDate',
    'testVideoAvailabilityDecision',
    'testReconcileEnrolmentVideoAccess',
    'testVideoAccessAvailable',
    'testVideoAccessExpired',
    'testPrepareVideoNotificationEmail',
    'testSendVideoNotificationEmail',
    'testSendVideoAvailabilityNotification',
    'testIntegratedVideoAccessAndNotification',
    'testVideo2Schedule'
  ];

  helpers.forEach(name => {
    assert.throws(
      () => context[name](),
      /must be supplied explicitly/,
      name
    );
  });
});
