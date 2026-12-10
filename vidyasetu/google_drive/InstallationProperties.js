const INSTALLATION_CONFIG_KEYS_ = [
  'COURSE_SETTINGS_SPREADSHEET_ID',
  'VIDEOS_FOLDER_ID',
  'FLEXIBLE_REGISTRATION_FORM_ID',
  'GROUP_REGISTRATION_FORM_ID',
  'COURSE_FOLDER_ID',
  'REGISTRATION_SPREADSHEET_ID',
  'VERIFICATION_WEB_APP_URL'
];

const INSTALLATION_ID_KEYS_ = [
  'COURSE_SETTINGS_SPREADSHEET_ID',
  'VIDEOS_FOLDER_ID',
  'FLEXIBLE_REGISTRATION_FORM_ID',
  'GROUP_REGISTRATION_FORM_ID',
  'COURSE_FOLDER_ID',
  'REGISTRATION_SPREADSHEET_ID'
];

/**
 * Reads the installed course's configuration values from Script Properties.
 * Values are empty until bootstrapInstallationConfig() has been run.
 */
function getInstallationConfig_() {
  const stored = PropertiesService.getScriptProperties().getProperties();
  const config = {};

  INSTALLATION_CONFIG_KEYS_.forEach(key => {
    config[key] = stored[key] || '';
  });

  return config;
}

/** Returns one configured value or a clear bootstrap/missing-value error. */
function getInstallationConfigValue_(key) {
  if (INSTALLATION_CONFIG_KEYS_.indexOf(key) === -1) {
    throw new Error('Unknown installation configuration key: ' + key);
  }

  const value = getInstallationConfig_()[key];
  if (!value) {
    throw new Error(
      'Installation configuration is missing ' + key +
      '. Run bootstrapInstallationConfig() after completing Settings.'
    );
  }

  return value;
}

/**
 * Loads installation values from Settings and stores them in Script Properties.
 * The bound active spreadsheet is the bootstrap source, avoiding any
 * course-specific spreadsheet ID in source code.
 */
function bootstrapInstallationConfig() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error(
      'No active Course Settings spreadsheet is available for configuration bootstrap.'
    );
  }

  const activeSpreadsheetId = spreadsheet.getId();
  const sheet = spreadsheet.getSheetByName('Settings');

  if (!sheet) {
    throw new Error(
      'Settings sheet not found in the active Course Settings spreadsheet (ID: ' +
      activeSpreadsheetId + ').'
    );
  }

  const values = sheet.getDataRange().getValues();
  const installationValues = {};

  for (let rowIndex = 1; rowIndex < values.length; rowIndex++) {
    const key = String(values[rowIndex][0] || '').trim();
    if (INSTALLATION_CONFIG_KEYS_.indexOf(key) === -1) continue;

    if (Object.prototype.hasOwnProperty.call(installationValues, key)) {
      throw new Error('Duplicate installation setting in Settings: ' + key);
    }

    installationValues[key] = String(values[rowIndex][1] || '').trim();
  }

  const missing = INSTALLATION_CONFIG_KEYS_.filter(
    key => !installationValues[key]
  );
  if (missing.length) {
    throw new Error(
      'Missing required installation settings in Settings: ' +
      missing.join(', ')
    );
  }

  const invalidIds = INSTALLATION_ID_KEYS_.filter(
    key => !/^[A-Za-z0-9_-]+$/.test(installationValues[key])
  );
  if (invalidIds.length) {
    throw new Error(
      'Invalid Google resource ID value(s) in Settings: ' +
      invalidIds.join(', ')
    );
  }

  if (
    installationValues.COURSE_SETTINGS_SPREADSHEET_ID !==
    activeSpreadsheetId
  ) {
    throw new Error(
      'COURSE_SETTINGS_SPREADSHEET_ID in Settings does not match the active spreadsheet ID.'
    );
  }

  installationValues.VERIFICATION_WEB_APP_URL = normalizeWebAppUrl_(
    installationValues.VERIFICATION_WEB_APP_URL
  );

  PropertiesService.getScriptProperties().setProperties(
    installationValues,
    false
  );

  Logger.log(
    'Installation configuration saved to Script Properties: ' +
    INSTALLATION_CONFIG_KEYS_.join(', ')
  );

  return {
    success: true,
    configuredKeys: INSTALLATION_CONFIG_KEYS_.slice()
  };
}
