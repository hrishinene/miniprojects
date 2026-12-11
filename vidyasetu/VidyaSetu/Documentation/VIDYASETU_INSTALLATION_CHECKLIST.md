# VidyaSetu — Installation Checklist

## Purpose

Install VidyaSetu once in a destination Google Drive, typically a client's Drive. This is a one-time infrastructure installation. Creating and configuring individual courses is a separate task covered by `NEW_COURSE_CHECKLIST.md`.

## 1. Prepare the Destination Google Drive

- [ ] **ACTION:** Sign in to the Google account that will own and operate VidyaSetu.
- [ ] **ACTION:** Create a root folder named `VidyaSetu_v2`.
- [ ] **ACTION:** Inside `VidyaSetu_v2`, create these four folders:
  - `Template`
  - `Script`
  - `Document`
  - `Courses`
- **VERIFY:** Confirm the root folder and all four subfolders have the exact names above.
- **VERIFY:** Confirm `Courses` is the destination folder the Copier will use when creating new courses.

## 2. Install the Template

Copy the contents of the source Template into the destination `Template` folder. The Template is a reusable starting point, not an operational course.

- [ ] **ACTION:** Copy the Course Settings spreadsheet, including its bound Apps Script project, into `Template`.
- [ ] **ACTION:** Copy the Flexible Registration Form into `Template`.
- [ ] **ACTION:** Copy the Group Registration Form into `Template`.
- [ ] **ACTION:** Copy the Videos folder into `Template`.
- **VERIFY:** Confirm the copied files and folder are in the destination `Template` folder.
- [ ] **ACTION:** Rename copied files to remove unwanted `Copy of` prefixes.
- **VERIFY:** Confirm copied files no longer have unwanted `Copy of` prefixes.
- **VERIFY:** Confirm the destination Google account can access the copied Course Settings spreadsheet, both Forms, and Videos folder. Do not assume that placing files in a folder automatically grants the required access or changes ownership.
- **VERIFY:** Confirm the Course Settings spreadsheet has its bound Apps Script project and that the latest pushed Template source is present in it.
- **VERIFY:** Confirm the Template is being kept as a template and has not been set up as an operational course.

## 3. Install the Copier

- [ ] **ACTION:** Copy the standalone VidyaSetu Copier Apps Script project into the destination `Script` folder.
- [ ] **ACTION:** Rename the Copier project appropriately for the destination installation.
- **VERIFY:** Confirm the destination Google account can access and operate the Copier project.
- **VERIFY:** Confirm the Copier contains the latest Copier source.

## 4. Configure the Copier

Update these five installation-specific IDs in the Copier source:

| Configuration | Destination |
|---|---|
| `TemplateFolderId` | Destination `Template` folder |
| `CourseSettingsId` | Copied Template Course Settings spreadsheet |
| `CoursesFolderId` | Destination `Courses` folder where new courses will be created |
| `FlexibleFormId` | Copied Flexible Registration Form |
| `GroupFormId` | Copied Group Registration Form |

In the current Copier source, these settings correspond to `CONFIG.TEMPLATE_FOLDER_ID`, `CONFIG.COURSE_SETTINGS_ID`, `CONFIG.COURSES_FOLDER_ID`, `CONFIG.FLEXIBLE_FORM_ID`, and `CONFIG.GROUP_FORM_ID`, respectively.

- [ ] **ACTION:** Update the five corresponding Copier configuration values to the destination asset IDs.
- **VERIFY:** Check each configured ID against the actual destination folder, spreadsheet, or Form.
- **VERIFY:** Confirm the Copier project can access the configured Template folder, Course Settings spreadsheet, Registration Forms, and `Courses` folder. Do not assume folder placement alone resolves ownership or access.
- **VERIFY:** Confirm no source-installation IDs remain in the Copier configuration.

## 5. Install the Documentation

- [ ] **ACTION:** Copy the current VidyaSetu documentation into the destination `Document` folder.
- **VERIFY:** Confirm the documentation folder includes at least:
  - `NEW_COURSE_CHECKLIST.md`
  - `NEW_GROUP_CHECKLIST.md`
  - `VIDYASETU_INSTALLATION_CHECKLIST.md`
  - Other relevant operating instructions

## 6. Verify the Installation

- **VERIFY:** Confirm the `VidyaSetu_v2` root folder contains `Template`, `Script`, `Document`, and `Courses`.
- **VERIFY:** Confirm Template assets are present and named appropriately.
- **VERIFY:** Confirm the destination Google account can access the copied Template spreadsheet, both Forms, Videos folder, and Copier project.
- **VERIFY:** Confirm the Copier can access all configured destination assets and uses `Courses` as its new-course destination.
- **VERIFY:** Confirm the Course Settings spreadsheet's bound Apps Script project is present and contains the latest pushed Template source.
- **VERIFY:** Confirm the standalone Copier project is present, accessible from the destination Google account, and contains the latest Copier source.
- **VERIFY:** Confirm all five Copier IDs point to the destination assets.
- **VERIFY:** Confirm current VidyaSetu documentation is available in `Document`.

## 7. Create the First Course

The infrastructure installation is not an individual course setup and does not establish that a course is operationally ready.

- [ ] **ACTION:** Follow `NEW_COURSE_CHECKLIST.md` to create and configure the first course using the destination Copier and Template.
- **VERIFY:** Confirm the first course is successfully created and initialized.
- **VERIFY:** Confirm the course readiness check and designated functional tests pass.

## Completion Criteria

VidyaSetu is operationally validated in the destination Drive only after:

- **VERIFY:** Template assets and their bound Apps Script project are present.
- **VERIFY:** The Copier is installed and configured with the five destination IDs.
- **VERIFY:** Documentation is available in the destination `Document` folder.
- **VERIFY:** A first course is successfully created and initialized.
- **VERIFY:** Readiness and designated functional tests pass for that course.

---

**Document metadata**

- Owner: VidyaSetu
- Applies to: One-time installation in a destination Google Drive
- Version: 1.0
