const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const sourceDirectory = path.join(__dirname, '..', 'google_drive');
const registrationSpreadsheetId = 'registration-sheet-123';
const installationConfig = {
  COURSE_SETTINGS_SPREADSHEET_ID: 'settings-sheet-123',
  VIDEOS_FOLDER_ID: 'videos-folder-123',
  FLEXIBLE_REGISTRATION_FORM_ID: 'flexible-form-123',
  GROUP_REGISTRATION_FORM_ID: 'group-form-123',
  COURSE_FOLDER_ID: 'course-folder-123',
  REGISTRATION_SPREADSHEET_ID: registrationSpreadsheetId,
  VERIFICATION_WEB_APP_URL:
    'https://script.google.com/macros/s/deployment-123/exec'
};

class MockSheet {
  constructor(rows) {
    this.rows = rows.map(row => row.slice());
  }

  getDataRange() {
    return { getValues: () => this.rows.map(row => row.slice()) };
  }

  getLastColumn() {
    return Math.max(0, ...this.rows.map(row => row.length));
  }

  getLastRow() {
    return this.rows.length;
  }

  getRange(row, column, rowCount, columnCount) {
    return {
      getValues: () => Array.from({ length: rowCount }, (_, rowOffset) =>
        Array.from({ length: columnCount }, (_, columnOffset) =>
          this.rows[row - 1 + rowOffset]?.[column - 1 + columnOffset] ?? ''
        )
      )
    };
  }
}

class MockSpreadsheet {
  constructor(sheets) {
    this.sheets = sheets;
  }

  getSheetByName(name) {
    return this.sheets[name] || null;
  }
}

let runtime;
let context;

function makeTrigger(handler, eventType, sourceId, id) {
  return {
    getHandlerFunction: () => handler,
    getEventType: () => eventType,
    getTriggerSourceId: () => sourceId,
    getUniqueId: () => id
  };
}

function makeContext(options = {}) {
  runtime = {
    mode: options.mode || 'Flexible',
    bootstrapCalls: 0,
    initialiseCalls: 0,
    readiness: options.readiness || {
      ready: true,
      passed: 1,
      failed: 0,
      results: [],
      failedChecks: []
    },
    triggers: (options.triggers || []).slice(),
    triggerCreates: [],
    triggerDeletes: [],
    triggerSequence: [],
    groupFormMime: options.groupFormMime || 'GOOGLE_FORM',
    groupDestination: options.groupDestination || registrationSpreadsheetId,
    flexibleFormMime: options.flexibleFormMime || 'GOOGLE_FORM',
    flexibleDestination: options.flexibleDestination || registrationSpreadsheetId,
    failTriggerCreate: options.failTriggerCreate || false
  };

  const centralHeaders = [
    'Timestamp',
    'नाव (Full Name)',
    'मोबाईल क्रमांक (Mobile Number)',
    'Email Address',
    'फी भरल्याचा संदर्भ (Payment Screenshot)',
    'अभ्यासक्रम सुरू करण्याची तारीख (Course Start Date)'
  ];
  const groupConfigHeaders = [
    'BatchID',
    'FormID',
    'Course Start Date',
    'Status',
    'Response Sheet Name'
  ];
  const groupResponseHeaders = [
    'Timestamp',
    'नाव (Full Name)',
    'मोबाईल क्रमांक (Mobile Number)',
    'Email Address',
    'फी भरल्याचा संदर्भ (Payment Screenshot)',
    ...(options.processed === false ? [] : ['Processed'])
  ];
  const groupRows = options.groupRows || [];
  const sheets = {
    'Form Responses 1': new MockSheet([centralHeaders]),
    'Group Configuration': new MockSheet([
      groupConfigHeaders,
      ...groupRows
    ]),
    'Video Access Log': new MockSheet([['EnrolmentID']])
  };
  if (options.includeGroupResponse !== false) {
    sheets['Form Responses 2'] = new MockSheet([groupResponseHeaders]);
  }
  const registrationSpreadsheet = new MockSpreadsheet(sheets);

  const scriptApp = {
    EventType: {
      ON_FORM_SUBMIT: 'ON_FORM_SUBMIT',
      CLOCK: 'CLOCK'
    },
    getProjectTriggers: () => runtime.triggers.slice(),
    deleteTrigger(trigger) {
      runtime.triggerSequence.push('delete:' + trigger.getUniqueId());
      runtime.triggerDeletes.push(trigger.getUniqueId());
      runtime.triggers = runtime.triggers.filter(
        item => item.getUniqueId() !== trigger.getUniqueId()
      );
    },
    newTrigger(handler) {
      const builder = { handler: handler, sourceId: null, eventType: null };
      builder.forSpreadsheet = id => {
        builder.sourceId = id;
        return builder;
      };
      builder.onFormSubmit = () => {
        builder.eventType = 'ON_FORM_SUBMIT';
        return builder;
      };
      builder.timeBased = () => {
        builder.eventType = 'CLOCK';
        return builder;
      };
      builder.everyMinutes = minutes => {
        builder.minutes = minutes;
        return builder;
      };
      builder.create = () => {
        if (runtime.failTriggerCreate) {
          throw new Error('Mock trigger creation failure.');
        }
        const id = 'trigger-' + (runtime.triggerCreates.length + 1);
        const trigger = makeTrigger(
          builder.handler,
          builder.eventType,
          builder.sourceId,
          id
        );
        runtime.triggerSequence.push('create:' + id);
        runtime.triggerCreates.push({ trigger, minutes: builder.minutes });
        runtime.triggers.push(trigger);
        return trigger;
      };
      return builder;
    }
  };

  context = vm.createContext({
    DriveApp: {
      getFileById(id) {
        const mimeType = id === 'flexible-form-123'
          ? runtime.flexibleFormMime
          : runtime.groupFormMime;
        return { getMimeType: () => mimeType };
      }
    },
    FormApp: {
      openById(id) {
        const destinationId = id === 'flexible-form-123'
          ? runtime.flexibleDestination
          : runtime.groupDestination;
        return { getDestinationId: () => destinationId };
      }
    },
    Logger: { log() {} },
    LockService: {
      getScriptLock: () => ({ waitLock() {}, releaseLock() {} })
    },
    MimeType: { GOOGLE_FORMS: 'GOOGLE_FORM' },
    ScriptApp: scriptApp,
    SpreadsheetApp: {
      openById(id) {
        assert.equal(id, registrationSpreadsheetId);
        return registrationSpreadsheet;
      }
    }
  });

  for (const file of ['CourseReadiness.js', 'Installation.js']) {
    vm.runInContext(
      fs.readFileSync(path.join(sourceDirectory, file), 'utf8'),
      context,
      { filename: file }
    );
  }

  runtime.runCourseReadinessCheckImplementation =
    context.runCourseReadinessCheck;
  context.bootstrapInstallationConfig = () => {
    runtime.bootstrapCalls++;
    return { success: true };
  };
  context.initialiseCourse = () => {
    runtime.initialiseCalls++;
    return { success: true };
  };
  context.getCourseConfiguration = () => ({
    'Registration Mode': runtime.mode
  });
  context.getInstallationConfig_ = () => ({ ...installationConfig });
  context.getInstallationConfigValue_ = key => installationConfig[key];
  context.runCourseReadinessCheck = () => runtime.readiness;

  return context;
}

const openGroup = [
  'Batch-01',
  'group-form-123',
  new Date('2026-11-30T00:00:00Z'),
  'Open',
  'Form Responses 2'
];

test('Flexible-only initialization proceeds without group rows', () => {
  const app = makeContext({ mode: 'Flexible' });

  const result = app.courseInitialization();

  assert.equal(result.status, 'COURSE_READY');
  assert.equal(runtime.bootstrapCalls, 1);
  assert.equal(runtime.initialiseCalls, 1);
  assert.equal(runtime.triggerCreates.length, 2);
});

for (const mode of ['Group', 'Both']) {
  test(`${mode} initialization stops for the first group configuration`, () => {
    const app = makeContext({ mode });

    const result = app.courseInitialization();

    assert.equal(result.status, 'GROUP_CONFIGURATION_REQUIRED');
    assert.match(result.message, /Add the first group/);
    assert.equal(runtime.initialiseCalls, 1);
    assert.equal(runtime.triggerCreates.length, 0);
  });
}

test('valid group configuration proceeds after Processed is present', () => {
  const app = makeContext({ mode: 'Both', groupRows: [openGroup] });

  const result = app.courseInitialization();

  assert.equal(result.status, 'COURSE_READY');
  assert.equal(result.groupCount, 1);
  assert.equal(result.openGroupCount, 1);
  assert.equal(runtime.triggerCreates.length, 2);
});

test('readiness failures after trigger installation are reported separately', () => {
  const app = makeContext({
    mode: 'Flexible',
    readiness: {
      ready: false,
      passed: 4,
      failed: 1,
      results: [],
      failedChecks: [{ name: 'Videos folder and files', reason: 'No videos found.' }]
    }
  });

  const result = app.courseInitialization();

  assert.equal(result.status, 'INITIALIZED_NOT_READY');
  assert.equal(result.triggersInstalled, true);
  assert.equal(result.readiness.failedChecks[0].name, 'Videos folder and files');
});

test('invalid group Form prevents trigger installation', () => {
  const app = makeContext({
    mode: 'Group',
    groupRows: [openGroup],
    groupFormMime: 'application/pdf'
  });

  const result = app.courseInitialization();

  assert.equal(result.status, 'INITIALIZATION_FAILED');
  assert.match(result.message, /not a Google Form/);
  assert.equal(runtime.triggerCreates.length, 0);
});

test('missing group response sheet prevents trigger installation', () => {
  const app = makeContext({
    mode: 'Group',
    groupRows: [openGroup],
    includeGroupResponse: false
  });

  const result = app.courseInitialization();

  assert.equal(result.status, 'INITIALIZATION_FAILED');
  assert.match(result.message, /Response tab not found/);
  assert.equal(runtime.triggerCreates.length, 0);
});

test('missing Processed header prevents trigger installation', () => {
  const app = makeContext({
    mode: 'Group',
    groupRows: [openGroup],
    processed: false
  });

  const result = app.courseInitialization();

  assert.equal(result.status, 'INITIALIZATION_FAILED');
  assert.match(result.message, /Processed/);
  assert.equal(runtime.triggerCreates.length, 0);
});

test('duplicate BatchID prevents trigger installation', () => {
  const app = makeContext({
    mode: 'Group',
    groupRows: [openGroup, openGroup]
  });

  const result = app.courseInitialization();

  assert.equal(result.status, 'INITIALIZATION_FAILED');
  assert.match(result.message, /Duplicate BatchID/);
  assert.equal(runtime.triggerCreates.length, 0);
});

test('correct registration trigger is preserved untouched', () => {
  const existing = makeTrigger(
    'handleRegistrationSubmission',
    'ON_FORM_SUBMIT',
    registrationSpreadsheetId,
    'existing-correct-registration'
  );
  const app = makeContext({ triggers: [existing] });

  const result = app.installRegistrationTrigger();

  assert.equal(result.alreadyInstalled, true);
  assert.deepEqual(runtime.triggerCreates, []);
  assert.deepEqual(runtime.triggerDeletes, []);
});

test('one correct registration trigger is kept while duplicate incorrect triggers are removed', () => {
  const wrong = makeTrigger(
    'handleRegistrationSubmission', 'CLOCK', null, 'wrong-registration'
  );
  const correctDuplicate = makeTrigger(
    'handleRegistrationSubmission',
    'ON_FORM_SUBMIT',
    registrationSpreadsheetId,
    'duplicate-registration'
  );
  const app = makeContext({ triggers: [wrong, correctDuplicate] });

  app.installRegistrationTrigger();

  assert.equal(runtime.triggers.length, 1);
  assert.equal(runtime.triggers[0].getEventType(), 'ON_FORM_SUBMIT');
  assert.equal(runtime.triggers[0].getTriggerSourceId(), registrationSpreadsheetId);
  assert.equal(runtime.triggers[0].getUniqueId(), 'duplicate-registration');
  assert.equal(runtime.triggerCreates.length, 0);
  assert.deepEqual(runtime.triggerDeletes, ['wrong-registration']);
});

test('incorrect registration trigger is replaced before the old trigger is deleted', () => {
  const wrong = makeTrigger(
    'handleRegistrationSubmission', 'CLOCK', null, 'wrong-registration'
  );
  const wrongDuplicate = makeTrigger(
    'handleRegistrationSubmission', 'ON_FORM_SUBMIT', 'wrong-sheet',
    'wrong-registration-duplicate'
  );
  const app = makeContext({ triggers: [wrong, wrongDuplicate] });

  app.installRegistrationTrigger();

  assert.equal(runtime.triggers.length, 1);
  assert.equal(runtime.triggers[0].getEventType(), 'ON_FORM_SUBMIT');
  assert.equal(runtime.triggers[0].getTriggerSourceId(), registrationSpreadsheetId);
  assert.equal(runtime.triggerCreates.length, 1);
  assert.ok(
    runtime.triggerSequence.indexOf('create:trigger-1') <
    runtime.triggerSequence.indexOf('delete:wrong-registration')
  );
});

test('registration trigger creation failure preserves the existing trigger', () => {
  const wrong = makeTrigger(
    'handleRegistrationSubmission', 'CLOCK', null, 'old-registration'
  );
  const app = makeContext({
    triggers: [wrong],
    failTriggerCreate: true
  });

  assert.throws(
    () => app.installRegistrationTrigger(),
    /Mock trigger creation failure/
  );
  assert.deepEqual(runtime.triggerDeletes, []);
  assert.equal(runtime.triggers.length, 1);
  assert.equal(runtime.triggers[0].getUniqueId(), 'old-registration');
});

test('one existing scheduler clock trigger is preserved without claiming interval verification', () => {
  const existing = makeTrigger(
    'runVideoAccessScheduler', 'CLOCK', null, 'existing-scheduler'
  );
  const app = makeContext({ triggers: [existing] });

  const result = app.installSchedulerTrigger();

  assert.equal(result.alreadyInstalled, true);
  assert.equal(result.intervalVerified, false);
  assert.deepEqual(runtime.triggerCreates, []);
  assert.deepEqual(runtime.triggerDeletes, []);
});

test('scheduler installer creates a five-minute clock trigger when none exists', () => {
  const wrong = makeTrigger(
    'runVideoAccessScheduler', 'ON_FORM_SUBMIT', registrationSpreadsheetId,
    'wrong-scheduler'
  );
  const app = makeContext({ triggers: [wrong] });

  const result = app.installSchedulerTrigger();

  assert.equal(result.alreadyInstalled, false);
  assert.equal(result.intervalVerified, false);
  assert.equal(runtime.triggerCreates[0].minutes, 5);
  assert.equal(runtime.triggers.length, 1);
  assert.equal(runtime.triggers[0].getEventType(), 'CLOCK');
});

test('readiness summary returns overall status and failed check names/reasons', () => {
  const app = makeContext();
  const summary = app.summarizeCourseReadiness_([
    { name: 'Settings', passed: true, detail: 'OK' },
    { name: 'Videos', passed: false, detail: 'No videos found.' }
  ]);

  assert.equal(summary.ready, false);
  assert.equal(summary.passed, 1);
  assert.equal(summary.failed, 1);
  assert.deepEqual(
    JSON.parse(JSON.stringify(summary.failedChecks)),
    [{ name: 'Videos', reason: 'No videos found.' }]
  );
});

test('runCourseReadinessCheck returns its structured logged results', () => {
  makeContext();
  context.getCourseConfiguration = () => ({
    'Organisation Name': 'Test Organisation',
    'Course Name': 'Test Course',
    'Registration Mode': 'Flexible',
    'Time Zone': 'Asia/Kolkata'
  });

  const summary = runtime.runCourseReadinessCheckImplementation();

  assert.equal(typeof summary.ready, 'boolean');
  assert.equal(summary.failed, summary.failedChecks.length);
  assert.ok(summary.results.length > 0);
  assert.ok(summary.failedChecks.some(result => result.name === 'Videos folder and files'));
  assert.ok(summary.failedChecks.every(
    result => result.name && result.reason
  ));
});
