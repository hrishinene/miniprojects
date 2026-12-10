const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const properties = { UNRELATED_PROPERTY: 'keep-me' };
let settingsRows = [];
let settingsTabExists = true;
const activeSpreadsheetId = 'active-settings-sheet-123';

const context = vm.createContext({
  Logger: { log() {} },
  PropertiesService: {
    getScriptProperties() {
      return {
        getProperties: () => ({ ...properties }),
        getProperty: key => properties[key] || null,
        setProperties(values, deleteAllOthers) {
          if (deleteAllOthers) {
            Object.keys(properties).forEach(key => delete properties[key]);
          }
          Object.assign(properties, values);
        }
      };
    }
  },
  SpreadsheetApp: {
    getActiveSpreadsheet() {
      return {
        getId: () => activeSpreadsheetId,
        getSheetByName(name) {
          if (name !== 'Settings' || !settingsTabExists) return null;
          return {
            getDataRange: () => ({ getValues: () => settingsRows })
          };
        }
      };
    }
  }
});

const sourceDirectory = path.join(__dirname, '..', 'google_drive');
for (const file of [
  'Config.js',
  'InstallationProperties.js'
]) {
  vm.runInContext(
    fs.readFileSync(path.join(sourceDirectory, file), 'utf8'),
    context,
    { filename: file }
  );
}

const config = {
  COURSE_SETTINGS_SPREADSHEET_ID: activeSpreadsheetId,
  VIDEOS_FOLDER_ID: 'videos-folder-123',
  FLEXIBLE_REGISTRATION_FORM_ID: 'flexible-form-123',
  GROUP_REGISTRATION_FORM_ID: 'group-form-123',
  COURSE_FOLDER_ID: 'course-folder-123',
  REGISTRATION_SPREADSHEET_ID: 'registration-sheet-123',
  VERIFICATION_WEB_APP_URL:
    'https://script.google.com/macros/s/test-deployment-id/exec'
};

function settingsTable(overrides = {}) {
  return [
    ['Setting', 'Value'],
    ...Object.entries({ ...config, ...overrides })
  ];
}

test('bootstrap reads Settings from the active spreadsheet and persists seven values', () => {
  settingsTabExists = true;
  settingsRows = settingsTable();

  const result = context.bootstrapInstallationConfig();
  const stored = context.getInstallationConfig_();

  assert.equal(result.success, true);
  assert.deepEqual(Array.from(result.configuredKeys), Object.keys(config));
  for (const [key, value] of Object.entries(config)) {
    assert.equal(stored[key], value, key);
  }
  assert.equal(properties.UNRELATED_PROPERTY, 'keep-me');
});

test('bootstrap reports missing required values without persisting partial data', () => {
  settingsTabExists = true;
  settingsRows = settingsTable({ REGISTRATION_SPREADSHEET_ID: '' });
  delete properties.REGISTRATION_SPREADSHEET_ID;

  assert.throws(
    () => context.bootstrapInstallationConfig(),
    /Missing required installation settings in Settings: REGISTRATION_SPREADSHEET_ID/
  );
  assert.equal(properties.REGISTRATION_SPREADSHEET_ID, undefined);
});

test('bootstrap rejects a Settings spreadsheet ID that differs from the active spreadsheet', () => {
  settingsTabExists = true;
  settingsRows = settingsTable({
    COURSE_SETTINGS_SPREADSHEET_ID: 'different-settings-sheet-456'
  });

  assert.throws(
    () => context.bootstrapInstallationConfig(),
    /COURSE_SETTINGS_SPREADSHEET_ID in Settings does not match the active spreadsheet ID/
  );
});

test('bootstrap reports a missing Settings tab', () => {
  settingsTabExists = false;
  settingsRows = settingsTable();

  assert.throws(
    () => context.bootstrapInstallationConfig(),
    /Settings sheet not found in the active Course Settings spreadsheet/
  );
  settingsTabExists = true;
});

test('bootstrap rejects an invalid Web App URL', () => {
  settingsRows = settingsTable({ VERIFICATION_WEB_APP_URL: 'https://example.com' });

  assert.throws(
    () => context.bootstrapInstallationConfig(),
    /Invalid Verification Web App URL/
  );
});

test('configuration accessor returns values and reports unconfigured keys', () => {
  properties.REGISTRATION_SPREADSHEET_ID = 'registration-sheet-123';
  delete properties.VIDEOS_FOLDER_ID;

  assert.equal(
    context.getInstallationConfigValue_('REGISTRATION_SPREADSHEET_ID'),
    'registration-sheet-123'
  );
  assert.throws(
    () => context.getInstallationConfigValue_('VIDEOS_FOLDER_ID'),
    /Run bootstrapInstallationConfig\(\)/
  );
  assert.throws(
    () => context.getInstallationConfigValue_('NOT_A_SETTING'),
    /Unknown installation configuration key/
  );
});
