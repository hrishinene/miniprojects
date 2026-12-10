# VidyaSetu — New Course Creation Checklist

## Purpose

Create an independent course from the VidyaSetu Template, configure its resources, initialise its automation, and verify the student journey.

## 1. Prerequisites

- **VERIFY:** Confirm the VidyaSetu Template source is reviewed and pushed to its Apps Script project.
- **VERIFY:** Confirm the VidyaSetu Copier source is reviewed and pushed to its separate, standalone Apps Script project.
- **VERIFY:** Confirm the Copier is configured with the intended Template and Courses folder IDs.
- [ ] **ACTION:** Make this checklist available to the course administrator.
- **VERIFY:** No other administrator is creating a course with the same name at the same time.

**Authorization assumption:** The administrator account needs permission to authorize and run the copied bound Apps Script, access the relevant Drive files, deploy the Web App, and install project triggers. Google Workspace policy may limit available Web App access settings; use an organization-permitted setting and verify that intended participants can reach the verification workflow.

## 2. Create the Course Using Copier

The standalone VidyaSetu Copier Apps Script project defines `createCourse(courseName)` in `copier/Code.gs`.

Because the Apps Script Run interface does not accept function arguments, the temporary course-specific wrapper in `copier/Code.gs` must call `createCourse('Exact Course Name')` with the intended exact course name.

The current Copier source also contains `runDemo2Creation()` in `copier/Code.gs`, which is hardcoded to `Demo2-Course`. Do not select that Demo-specific wrapper when creating a different course; add and select a new course-specific wrapper for the exact intended course name.

- [ ] **ACTION:** Open the standalone VidyaSetu Copier Apps Script project.
- [ ] **ACTION:** Add the temporary wrapper to `copier/Code.gs`.
- [ ] **ACTION:** Save the temporary wrapper, select it in the Apps Script editor, and run it.
- [ ] **ACTION:** Authorise the Copier if prompted.
- **VERIFY:** Review the execution log and returned folder, asset IDs, and URLs.
- **VERIFY:** Confirm that the course folder was created under `Courses/` and contains `Course Settings`, `Flexible Registration`, `Group Registration`, and an initially empty `Videos` folder.
- **VERIFY:** Confirm that none of the copied assets has a `Copy of` prefix.
- **VERIFY:** In the copied Course Settings `Settings` tab, confirm the five Copier-populated IDs listed in Section 3.
- [ ] **ACTION:** Remove the temporary wrapper from `copier/Code.gs` after the course is created.

**Important:** If creation fails after the course folder is created, inspect that folder and its contents before retrying. The Copier does not automatically roll back or clean up a partial course.

## 3. Verify Copied Assets and Installation IDs

The new course’s Course Settings spreadsheet has a `Settings` tab with keys in column A and values in column B, with headings in row 1.

The Copier writes these values for the new course:

| Settings key | Expected value |
|---|---|
| `COURSE_SETTINGS_SPREADSHEET_ID` | ID of the copied Course Settings spreadsheet |
| `VIDEOS_FOLDER_ID` | ID of the new Videos folder |
| `FLEXIBLE_REGISTRATION_FORM_ID` | ID of the copied Flexible Registration Form |
| `GROUP_REGISTRATION_FORM_ID` | ID of the copied Group Registration Form |
| `COURSE_FOLDER_ID` | ID of the new course folder |
| `REGISTRATION_SPREADSHEET_ID` | Blank until the administrator creates Registration |
| `VERIFICATION_WEB_APP_URL` | Blank until the administrator deploys the Web App |

- [ ] **ACTION:** Open the new course folder and its Course Settings spreadsheet.
- **VERIFY:** Confirm the Course Settings spreadsheet, both Forms, and Videos folder are in the new course folder.
- **VERIFY:** Confirm the copied Course Settings spreadsheet has its own bound Apps Script project.
- [ ] **ACTION:** Rename that bound Apps Script project to `VidyaSetu [Course Name]`.
- [ ] **ACTION:** Record the course-specific Apps Script Script ID.
- **VERIFY:** Inspect the folder for unexpected additional `Copy of ...` Forms. Do not delete unexplained copies until their origin and dependencies are understood.

## 4. Create Registration and Link Both Forms

The Copier does not create the Registration spreadsheet. Both Forms must send responses to the same course Registration spreadsheet.

- [ ] **ACTION:** Create a blank Google Spreadsheet inside the course folder and name it `Registration`.
- [ ] **ACTION:** Record its spreadsheet ID.
- [ ] **ACTION:** In Flexible Registration, open Responses → Link to Sheets and select the new Registration spreadsheet.
- **VERIFY:** Confirm the `Form Responses 1` tab exists.
- [ ] **ACTION:** In Group Registration, open Responses → Link to Sheets and select the same Registration spreadsheet.
- **VERIFY:** Confirm a separate Group Registration response tab was created and record its exact name.
- [ ] **ACTION:** In Course Settings → `Settings`, enter the Registration spreadsheet ID in `REGISTRATION_SPREADSHEET_ID`.

Do not manually create response tabs or add system headers. `initialiseCourse()` in `google_drive/Initialisation.js` creates the support structure and appends missing system headers without clearing response data.

## 5. Complete Course Settings

In Course Settings → `Settings`, complete the following course-specific values:

- [ ] **ACTION:** Set Organisation Name, Course Name, Course Status, Time Zone, and Registration Mode.
- [ ] **ACTION:** Set Viewing Duration, Video Release Interval, First Video Release Time, and Registration Close Before Start.
- [ ] **ACTION:** Set Email Verification Validity, Verification Resend Cooldown, Maximum Verification Attempts, and Notification Retry Interval.
- [ ] **ACTION:** Set Organisation Logo URL, Support Email, Support Contact, and Website URL where applicable.
- [ ] **ACTION:** Set Verification Success Message.
- [ ] **ACTION:** Replace template placeholders, especially support email and phone number, and keep Course Status as Draft during setup.

Demo Course used Registration Mode `Both`, a 48-hour viewing duration, a 24-hour release interval, first release at 23:00, and `Asia/Kolkata`. Use the values approved for the new course rather than copying these defaults without review.

The administrator enters installation values in the `Settings` tab; do not edit `InstallationConfig.js` or Script Properties manually. During initialization, `courseInitialization()` in `google_drive/Installation.js` calls `bootstrapInstallationConfig()` from `google_drive/InstallationProperties.js`. Bootstrap reads the bound Course Settings spreadsheet’s `Settings` tab, validates its installation values and stores them in Script Properties.

## 6. Deploy the Verification Web App

- [ ] **ACTION:** In the new course’s bound Apps Script project, select Deploy → New deployment → Web app.
- [ ] **ACTION:** Choose Execute as `Me`, select a Web App access setting permitted by the organisation, deploy, and authorise if prompted.
- [ ] **ACTION:** Copy the deployed URL ending in `/exec` and enter it in the Course Settings `Settings` tab as `VERIFICATION_WEB_APP_URL`.
- **VERIFY:** Confirm the URL is the new course deployment’s URL, ends in `/exec`, and is saved in `Settings` as `VERIFICATION_WEB_APP_URL`.

**When updating the Web App later:** Saving source does not update an existing deployment.

- [ ] **ACTION:** Use Deploy → Manage deployments, edit the existing Web App deployment, select New version, and deploy while preserving its URL and settings.
- [ ] **ACTION:** If the URL changes, update `VERIFICATION_WEB_APP_URL` in `Settings` and run `courseInitialization()` from `google_drive/Installation.js` again so Script Properties are refreshed.
- **VERIFY:** Confirm the intended verification workflow can still reach the updated deployment.

## 7. Upload and Name Course Videos

For final readiness, all course videos must be in the new Videos folder. Video files should have sequential numeric prefixes such as `1-...mp4`, `2-...mp4`, and `3-...mp4`.

- [ ] **ACTION:** Upload all videos required for the course.
- [ ] **ACTION:** Use sequential numbering and do not skip video numbers.
- **VERIFY:** Confirm every video is in the configured Videos folder and its filename has the intended number.
- **VERIFY:** Confirm the Apps Script execution account can apply and verify reader download restrictions for the videos.

The scheduler protects discovered videos on each run, including newly uploaded files. Course readiness checks the effective reader download restriction. Missing video files or missing download protection can prevent `COURSE READY`.

## 8. Initialise the Course

The main administrator-operated setup entry point is `courseInitialization()` from `google_drive/Installation.js`. It calls `bootstrapInstallationConfig()` from `google_drive/InstallationProperties.js`, `initialiseCourse()` from `google_drive/Initialisation.js`, the trigger installers in `google_drive/Installation.js`, and `runCourseReadinessCheck()` from `google_drive/CourseReadiness.js` as part of its workflow.

Do not separately run `bootstrapInstallationConfig()` from `google_drive/InstallationProperties.js`, `initialiseCourse()` from `google_drive/Initialisation.js`, `installRegistrationTrigger()` from `google_drive/Installation.js`, or `installSchedulerTrigger()` from `google_drive/Installation.js` during course setup. `courseInitialization()` from `google_drive/Installation.js` calls them internally.

| Function | Source file | Role |
|---|---|---|
| `courseInitialization()` | `google_drive/Installation.js` | Administrator-run main setup function |
| `bootstrapInstallationConfig()` | `google_drive/InstallationProperties.js` | Called internally to load Settings into Script Properties |
| `initialiseCourse()` | `google_drive/Initialisation.js` | Called internally to create/complete spreadsheet structure |
| `installRegistrationTrigger()` | `google_drive/Installation.js` | Called internally after prerequisites pass |
| `installSchedulerTrigger()` | `google_drive/Installation.js` | Called internally after prerequisites pass |
| `runCourseReadinessCheck()` | `google_drive/CourseReadiness.js` | Called internally; also available as a separate diagnostic |

### Flexible-only mode

- [ ] **ACTION:** Run `courseInitialization()` from `google_drive/Installation.js` once all values and Form links above are ready.
- **VERIFY:** Confirm initialization proceeds without any Group Configuration data row.
- **VERIFY:** Review the returned status, execution log, and readiness results.

Flexible-only mode does not require a group configuration row. Flexible Form and `Form Responses 1` prerequisites are still validated.

### Group or Both mode — first pass

- [ ] **ACTION:** Run `courseInitialization()` from `google_drive/Installation.js` after the Forms are linked and the Settings values are complete.
- **VERIFY:** Confirm `Form Responses 1` system headers, `Group Configuration`, and `Video Access Log` were prepared.
- **VERIFY:** If there is no group row yet, confirm the returned status is `GROUP_CONFIGURATION_REQUIRED`. This means the initial structure was created, but group setup is required; trigger installation is not attempted on that run.

### Configure the initial group

Add a row in the Registration spreadsheet’s `Group Configuration` tab:

| Field | Required value |
|---|---|
| BatchID | Unique group identifier |
| FormID | ID of the copied Group Registration Form |
| Course Start Date | Actual group start date |
| Status | `Open` (exact spelling and case) |
| Response Sheet Name | Exact name of the Group Registration response tab |

- [ ] **ACTION:** Save the spreadsheet after entering the group row.
- **VERIFY:** Confirm that the Form’s destination is the same Registration spreadsheet and that the named response tab exists.

### Group or Both mode — second pass

- [ ] **ACTION:** Run `courseInitialization()` from `google_drive/Installation.js` again.
- **VERIFY:** Confirm the configured group and its Form/response sheet pass validation, and `Processed` exists in the group response tab.
- **VERIFY:** Confirm registration and scheduler trigger installation completed and review the readiness outcome below.

The two runs have different purposes: the first creates the support structure needed to enter a group; the second validates the group and completes trigger installation. Structural initialization is idempotent: repeated runs preserve existing response data and headers, and add only missing system headers and support structures.

The trigger installers handle their triggers separately:

- `installRegistrationTrigger()` in `google_drive/Installation.js` leaves a single trigger untouched when its handler, Registration spreadsheet source, and form-submit event are correct. If the handler has duplicate or incorrect triggers, it preserves a correct one when available; otherwise it creates a correct replacement before deleting the other triggers for that handler.
- `installSchedulerTrigger()` in `google_drive/Installation.js` keeps one existing clock trigger and removes other triggers for that handler. If no clock trigger exists, it creates a five-minute trigger before removing other triggers for that handler. Apps Script does not expose the interval of an existing clock trigger, so the installer cannot verify or correct that interval.

### Verify the Web App after initialization

After `courseInitialization()` has bootstrapped Script Properties, test that the verification workflow can reach the deployment using the selected access setting and intended participant context.

- [ ] **ACTION:** Test the verification workflow with the deployed Web App.
- **VERIFY:** Confirm that the workflow reaches the deployment and succeeds.
- **VERIFY:** Ensure this functional test passes before go-live.

### Initialization outcomes

- `GROUP_CONFIGURATION_REQUIRED` — initial structure was created, but Group or Both mode needs at least one complete group configuration with Status exactly `Open`; add it and run `courseInitialization()` in `google_drive/Installation.js` again.
- `INITIALIZED_NOT_READY` — initialization and trigger installation succeeded, but one or more readiness checks failed. Missing videos, missing download protection, or another operational prerequisite can cause this result. Review the returned failed checks and logs.
- `COURSE_READY` — all readiness checks passed.
- `INITIALIZATION_FAILED` — a configuration or setup error stopped initialization before it completed. Trigger installation may have partially succeeded, and an already installed trigger is not rolled back. Before retrying, inspect `triggerInstallations` in the returned result and review the execution log; then correct the reported issue and run `courseInitialization()` in `google_drive/Installation.js` again.

## 9. Readiness Check

`courseInitialization()` from `google_drive/Installation.js` runs `runCourseReadinessCheck()` from `google_drive/CourseReadiness.js` automatically after setup and trigger installation.

The readiness check covers installation values, course settings, Settings and Registration spreadsheets, required Registration headers, Video Access Log, video folder/files, video download protection, Flexible Form destination and response headers, Group Configuration when Group or Both mode is selected, trigger presence, email authorization, Advanced Drive API access, and Verification Web App response.

- **VERIFY:** Review the readiness summary and failed check names/reasons returned by initialization.
- [ ] **ACTION:** If you need a separate diagnostic run, run `runCourseReadinessCheck()` from `google_drive/CourseReadiness.js`.
- **VERIFY:** Confirm the separate diagnostic run reports `COURSE READY` before opening the course for registrations.

Readiness is diagnostic; it does not configure Settings, link Forms, install the Web App deployment, upload videos, or fix failed checks. The check requires course videos and effective download protection to report fully ready.

## 10. Verify Trigger Installation

The registration and scheduler trigger installers are called automatically by `courseInitialization()` from `google_drive/Installation.js`; do not run them separately during this workflow.

- **VERIFY:** Confirm a registration form-submit trigger is attached to the configured Registration spreadsheet and uses `handleRegistrationSubmission()` from `google_drive/Registration.js`.
- **VERIFY:** Confirm one time-driven trigger exists for `runVideoAccessScheduler()` from `google_drive/Scheduler.js`.
- **VERIFY:** For a newly created scheduler trigger, the installer creates a five-minute trigger. For a pre-existing clock trigger, the installer cannot verify its interval and reports that limitation.
- [ ] **ACTION:** If you must confirm the interval of a pre-existing trigger, inspect its configuration in Apps Script.

Triggers are installed in the new course’s bound project, not in the Template project. Re-running course initialization preserves a single correct registration trigger and a single scheduler clock trigger visible to the executing account.

## 11. Functional Testing

**Important:** Testing must use designated test registrations, distinct test email addresses, and course videos approved for testing. Some helpers in `google_drive/Test.js` modify the explicitly selected registration row, access log, or Drive permission, and email helpers can send email. Review a helper’s required arguments before running it, and never target an ordinary participant by mistake.

### Flexible Registration

- [ ] **ACTION:** Submit a test registration through Flexible Registration using an accessible test email.
- **VERIFY:** Confirm the response appears in `Form Responses 1`, an EnrolmentID is generated, and EmailVerified and PaymentVerified initially read `FALSE`.
- **VERIFY:** Confirm the verification email arrives and its link opens the verification page.
- **VERIFY:** After verification, confirm EmailVerified is `TRUE` and EnrolmentStatus is `PENDING_PAYMENT`.

### Manual Payment Approval and Video Access

- [ ] **ACTION:** An administrator sets PaymentVerified to `TRUE` for the test enrolment after confirming payment.
- **VERIFY:** Confirm the five-minute scheduler processes the eligible enrolment. The scheduler function is `runVideoAccessScheduler()` in `google_drive/Scheduler.js`.
- **VERIFY:** Confirm Viewer access is granted only after download protection succeeds, the Video Access Log records the grant, and the student and support notifications behave as configured.
- **VERIFY:** Confirm the student can play the video in Drive and normal download, print, and copy options are disabled.

### Group Registration

- [ ] **ACTION:** Submit a test registration through the configured Group Registration Form.
- **VERIFY:** Confirm the response appears in the configured group response tab and `Processed` becomes `TRUE`.
- **VERIFY:** Confirm the corresponding central Registration row has RegistrationMode `Group`, the expected BatchID, an EnrolmentID, and initially false email/payment verification values.
- **VERIFY:** Complete the same email verification and payment approval checks as for Flexible Registration.

### Expiry and Revocation

- [ ] **ACTION:** Keep a designated test enrolment through its natural video expiry window.
- **VERIFY:** Confirm the scheduler removes Drive viewer access, and the Video Access Log records PermissionRevokedAt and the resulting access status.
- **VERIFY:** Confirm existing video notifications and any applicable course completion notification behave as expected.

### Course Completion Email — Standalone Test

- [ ] **ACTION:** Set `COURSE_COMPLETION_TEST_RECIPIENT` in `google_drive/Test.js` to the intended test address.
- [ ] **ACTION:** Run `testCourseCompletionEmail()` from `google_drive/Test.js` manually.
- **VERIFY:** Confirm exactly one email arrives, and check its subject, participant name, course name, organisation name, logo if configured, and formatting.
- **VERIFY:** Confirm the email uses the current course settings.

This standalone test verifies email composition, template rendering, and delivery only. It does not test the scheduler’s completion decision, simulate video expiry, change Registration records, alter Video Access Log entries, or modify Drive permissions.

### Automatic Course Completion Email

The scheduler automatically sends a single course completion email per eligible enrolment after all configured video expiry times have passed, no viewer access remains, and the remaining completion safeguards pass. The status is tracked per enrolment to prevent repeated sends. The email does not confirm that a student watched the videos.

## 12. Known Limitations and Operational Notes

**Duplicate email addresses:** Multiple enrolments sharing one email address still have an unresolved Drive permission reconciliation issue. The completion email is suppressed when duplicate normalized addresses are found.

- [ ] **ACTION:** Use distinct email addresses for test enrolments in the same course.
- [ ] **ACTION:** Do not manually change Drive permissions to work around scheduler errors.

**Unexpected duplicate Forms:** Additional `Copy of ...` Forms were observed during Demo Course setup. Their origin may be unclear; inspect unexpected copies and do not delete them until their origin and dependencies are understood.

## 13. Go-Live Review and Sign-Off

- **VERIFY:** Copier created the intended course folder and four assets; the Settings IDs were checked.
- **VERIFY:** Registration exists, both Forms use it, and course-specific Settings are complete.
- **VERIFY:** The Verification Web App is deployed from the course-bound project and the `/exec` URL is stored in Settings.
- **VERIFY:** Videos are uploaded, numbered, and protected against reader download.
- **VERIFY:** `courseInitialization()` from `google_drive/Installation.js` completed, triggers are present, and readiness reports `COURSE_READY`.
- **VERIFY:** Flexible and, where enabled, Group registration were tested end to end, including email verification and administrator payment approval.
- **VERIFY:** Video access, notification, playback, expiry, revocation, and completion email behavior were reviewed with designated test accounts.
- [ ] **ACTION:** Set the approved Course Status and authorize opening registration.
- [ ] **ACTION:** Record administrator sign-off and the course Script ID in the course operations record.

---

**Document metadata**

- Owner: VidyaSetu
- Applies to: Creation of new independent courses from Template
- Version: 1.1
