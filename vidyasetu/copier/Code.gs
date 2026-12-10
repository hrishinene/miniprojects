const CONFIG = {
  TEMPLATE_FOLDER_ID: '1WtBhA_qkztw_IHRxj1DyjOHTbP7DjQB',
  COURSES_FOLDER_ID: '1XoAJiXB5Yqnf07nkodbU3vI42giMmxVM',
  COURSE_SETTINGS_ID: '18S1WSWrhNlM7OijWIkZmGNDm6ZqncXBlftoSTHxo2JI',
  FLEXIBLE_FORM_ID: '1dQDdQNFK8-9NLKYZLkZr0eln3Z9LhE8AALyok5RAcFo',
  GROUP_FORM_ID: '1fUk7KW1twEnomW-keXgRLiTohCiLhXNzpAsczSaCmAo'
};

function createCourse(courseName) {
  if (typeof courseName !== 'string' || !courseName.trim()) {
    throw new Error('courseName must be a non-empty string.');
  }

  const coursesFolder = DriveApp.getFolderById(CONFIG.COURSES_FOLDER_ID);
  const existingFolders = coursesFolder.getFoldersByName(courseName);

  if (existingFolders.hasNext()) {
    throw new Error(
      'A course folder named "' + courseName + '" already exists.'
    );
  }

  const courseFolder = coursesFolder.createFolder(courseName);

  try {
    const courseSettings = DriveApp.getFileById(
      CONFIG.COURSE_SETTINGS_ID
    ).makeCopy('Course Settings', courseFolder);
    const flexibleForm = DriveApp.getFileById(
      CONFIG.FLEXIBLE_FORM_ID
    ).makeCopy('Flexible Registration', courseFolder);
    const groupForm = DriveApp.getFileById(
      CONFIG.GROUP_FORM_ID
    ).makeCopy('Group Registration', courseFolder);
    const videosFolder = courseFolder.createFolder('Videos');

    const installationIds = {
      COURSE_SETTINGS_SPREADSHEET_ID: courseSettings.getId(),
      VIDEOS_FOLDER_ID: videosFolder.getId(),
      FLEXIBLE_REGISTRATION_FORM_ID: flexibleForm.getId(),
      GROUP_REGISTRATION_FORM_ID: groupForm.getId(),
      COURSE_FOLDER_ID: courseFolder.getId(),
      REGISTRATION_SPREADSHEET_ID: '',
      VERIFICATION_WEB_APP_URL: ''
    };

    const settingsSpreadsheet = SpreadsheetApp.openById(
      courseSettings.getId()
    );
    writeInstallationSettings_(settingsSpreadsheet, installationIds);

    Logger.log(
      'Installation IDs written to Course Settings: ' +
      JSON.stringify({
        COURSE_SETTINGS_SPREADSHEET_ID:
          installationIds.COURSE_SETTINGS_SPREADSHEET_ID,
        VIDEOS_FOLDER_ID: installationIds.VIDEOS_FOLDER_ID,
        FLEXIBLE_REGISTRATION_FORM_ID:
          installationIds.FLEXIBLE_REGISTRATION_FORM_ID,
        GROUP_REGISTRATION_FORM_ID:
          installationIds.GROUP_REGISTRATION_FORM_ID,
        COURSE_FOLDER_ID: installationIds.COURSE_FOLDER_ID
      }, null, 2)
    );

    const result = {
      courseFolder: {
        id: courseFolder.getId(),
        url: courseFolder.getUrl()
      },
      assets: {
        courseSettingsSpreadsheet: {
          id: courseSettings.getId(),
          url: courseSettings.getUrl()
        },
        flexibleRegistrationForm: {
          id: flexibleForm.getId(),
          url: flexibleForm.getUrl()
        },
        groupRegistrationForm: {
          id: groupForm.getId(),
          url: groupForm.getUrl()
        },
        videosFolder: {
          id: videosFolder.getId(),
          url: videosFolder.getUrl()
        }
      }
    };

    Logger.log(JSON.stringify(result, null, 2));
    return result;
  } catch (error) {
    const detail = error && error.message
      ? error.message
      : String(error);
    const message =
      'Course creation failed after creating folder ID ' +
      courseFolder.getId() + ': ' + detail;

    Logger.log(message);
    throw new Error(message);
  }
}

/**
 * Writes installation IDs into the Settings sheet's existing key/value table.
 * Keys are in column A, values in column B, and row 1 contains the headers.
 * Existing settings and their formatting are left unchanged.
 */
function writeInstallationSettings_(spreadsheet, installationIds) {
  const sheet = spreadsheet.getSheetByName('Settings');

  if (!sheet) {
    throw new Error(
      'Settings sheet not found in copied Course Settings spreadsheet (ID: ' +
      spreadsheet.getId() + ').'
    );
  }

  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();

  if (lastRow < 1 || lastColumn < 2) {
    throw new Error(
      'Settings sheet must use the expected key/value layout: headers in row 1, keys in column A, and values in column B.'
    );
  }

  const values = sheet.getRange(1, 1, lastRow, 2).getValues();
  if (!String(values[0][0] || '').trim() ||
      !String(values[0][1] || '').trim()) {
    throw new Error(
      'Settings sheet must have non-empty key and value headers in cells A1 and B1.'
    );
  }

  const targetKeys = Object.keys(installationIds);
  const rowByKey = {};

  for (let rowIndex = 1; rowIndex < values.length; rowIndex++) {
    const key = String(values[rowIndex][0] || '').trim();
    if (targetKeys.indexOf(key) === -1) continue;

    if (rowByKey[key]) {
      throw new Error(
        'Duplicate installation setting key in Settings sheet: ' + key
      );
    }
    rowByKey[key] = rowIndex + 1;
  }

  const missingKeys = [];
  targetKeys.forEach(key => {
    if (rowByKey[key]) {
      sheet.getRange(rowByKey[key], 2).setValue(installationIds[key]);
    } else {
      missingKeys.push(key);
    }
  });

  if (missingKeys.length) {
    const startRow = lastRow + 1;
    const newRows = missingKeys.map(key => [key, installationIds[key]]);
    sheet.getRange(startRow, 1, newRows.length, 2).setValues(newRows);
  }
}

function runDemo2Creation() {
  createCourse('Demo2-Course');
}
