# VidyaSetu — New Course Creation Checklist

## Purpose

Create a new independent course from the VidyaSetu Template, configure its resources, deploy its automation and verify the complete student journey.

## 1. Prerequisites

- [ ] VidyaSetu Template is frozen and its source is pushed to Apps Script.
- [ ] VidyaSetu Copier source is pushed to its standalone Apps Script project.
- [ ] Template and Courses folder IDs are correctly configured in the Copier.
- [ ] New Course Creation checklist is available.
- [ ] No other course is being created simultaneously with the same name.

## 2. Create the Course Using Copier

Open the standalone VidyaSetu Copier Apps Script project.

The Copier function is `createCourse(courseName)`.

Since Apps Script's Run interface does not accept function arguments, add a temporary wrapper for the new course:

```javascript
function runDemo2Creation() {
  createCourse('Demo2');
}
```

Replace `Demo2` with the required course name.

- [ ] Save the temporary wrapper.
- [ ] Select and execute the wrapper.
- [ ] Authorise the Copier if prompted.
- [ ] Review the execution log.
- [ ] Confirm that the course folder was created under `Courses/`.
- [ ] Confirm the following assets were created:
  - Course Settings
  - Flexible Registration
  - Group Registration
  - Videos (empty folder)
- [ ] Record the IDs and URLs returned by the Copier.
- [ ] Confirm that copied asset names do not have the `Copy of` prefix.

Remove the temporary wrapper after successful execution so the remote Copier source remains consistent with the local source.

**Important:** If execution fails partway through, inspect the partially created course folder before retrying. The Copier does not automatically roll back.

## 3. Verify Course Assets

Open the newly created course folder.

- [ ] Course Settings spreadsheet exists.
- [ ] Flexible Registration Form exists.
- [ ] Group Registration Form exists.
- [ ] Videos folder exists and is initially empty.
- [ ] Copied Course Settings has its own bound Apps Script project.
- [ ] Rename the bound Apps Script project to `VidyaSetu [Course Name]`.
- [ ] Record the new course-specific Script ID.

Check for unexpected additional `Copy of ...` Forms. Do not delete unexplained duplicates until their origin and dependencies are understood.

## 4. Create Registration Spreadsheet

The Copier deliberately does not create the Registration spreadsheet.

- [ ] Create a new blank Google Spreadsheet inside the course folder.
- [ ] Name it `Registration`.
- [ ] Record its spreadsheet ID.

Do not manually create response tabs or add system columns.

## 5. Link Registration Forms

### Flexible Registration

- [ ] Open Flexible Registration.
- [ ] Go to Responses.
- [ ] Select Link to Sheets.
- [ ] Choose the existing course Registration spreadsheet.
- [ ] Verify the `Form Responses 1` tab is created.

### Group Registration

- [ ] Open Group Registration.
- [ ] Go to Responses.
- [ ] Select Link to Sheets.
- [ ] Choose the same course Registration spreadsheet.
- [ ] Verify a separate response tab is created.

Record the exact response tab names.

**Important:** Both Forms must use the same central Registration spreadsheet.

## 6. Configure InstallationConfig.js

Open the new course's bound Apps Script project.

Update these values:

| Configuration | Value |
|---|---|
| COURSE_SETTINGS_SPREADSHEET_ID | New Course Settings spreadsheet ID |
| REGISTRATION_SPREADSHEET_ID | New Registration spreadsheet ID |
| VERIFICATION_WEB_APP_URL | Initially empty; fill after first Web App deployment |
| VIDEOS_FOLDER_ID | New Videos folder ID |
| FLEXIBLE_REGISTRATION_FORM_ID | New Flexible Registration Form ID |

Save the file.

The Group Registration Form ID will be entered in the Group Configuration sheet, not InstallationConfig.js.

## 7. Configure Course Settings

Open the `Settings` tab in Course Settings.

Review and update all course-specific settings:

- [ ] Organisation Name
- [ ] Course Name
- [ ] Course Status
- [ ] Time Zone (normally `Asia/Kolkata`)
- [ ] Registration Mode
- [ ] Viewing Duration
- [ ] Video Release Interval
- [ ] First Video Release Time
- [ ] Registration Close Before Start
- [ ] Email Verification Validity
- [ ] Verification Resend Cooldown
- [ ] Maximum Verification Attempts
- [ ] Organisation Logo URL, if applicable
- [ ] Support Email
- [ ] Support Contact
- [ ] Website URL, if applicable
- [ ] Verification Success Message
- [ ] Notification Retry Interval

For a test course, Demo Course used:

- Registration Mode: Both
- Viewing Duration: 48 hours
- Video Release Interval: 24 hours
- First Video Release Time: 23:00
- Time Zone: Asia/Kolkata

Replace all template placeholders, particularly support email and phone number.

Keep Course Status as Draft during initial configuration. Confirm the appropriate status before opening the actual course for registrations.

## 8. Initialise Course and Configure Initial Group

Initialisation is idempotent. In this setup sequence, the first run creates the central system structure before a group is configured; the second run prepares the configured group response sheet.

### First initialisation

After the Registration spreadsheet and both Registration Forms have been linked, and `InstallationConfig.js` has been configured:

- [ ] Run `initialiseCourse()` in the new course's bound Apps Script project.
- [ ] Confirm successful execution.
- [ ] Confirm system headers were added to `Form Responses 1`.
- [ ] Confirm `CourseCompletionEmailStatus` and `CourseCompletionEmailSentAt` are among the Registration system headers. `initialiseCourse()` creates these automatically; no manual action is required.
- [ ] Confirm `Group Configuration` was created with its required headers.
- [ ] Confirm `Video Access Log` was created with its required headers.

### Configure the initial group

Add the first group entry to `Group Configuration`:

| Field | Value |
|---|---|
| BatchID | Unique first-group identifier |
| FormID | Group Registration Form ID |
| Course Start Date | Actual group start date |
| Status | `Open` |
| Response Sheet Name | Exact Group Registration response tab name |

- [ ] Save the spreadsheet.

### Second initialisation

- [ ] Run `initialiseCourse()` again.
- [ ] Confirm successful execution.
- [ ] Confirm `Processed` was added to the configured Group Registration response tab.
- [ ] Verify all required headers in `Form Responses 1`, `Group Configuration`, and `Video Access Log`.

Do not add system columns manually.

## 9. Upload Videos

Upload the course video files into the new Videos folder.

- [ ] Copy the required video files.
- [ ] Use sequential numeric prefixes in filenames (e.g. `1-...mp4`, `2-...mp4`, `3-...mp4`).
- [ ] Ensure numbering is continuous.
- [ ] Verify files are in the correct Videos folder.

The readiness check requires video files. The Advanced Drive API permission check also needs an actual video file to test.

## 10. Deploy Verification Web App

In the new course's bound Apps Script project:

1. Select Deploy → New deployment.
2. Choose Web app.
3. Execute as: Me.
4. Who has access: Anyone.
5. Deploy and authorise if prompted.
6. Copy the Web App URL ending in `/exec`.

Update `VERIFICATION_WEB_APP_URL` in InstallationConfig.js with this URL.

Save the file.

**Important deployment lesson:**

Saving Apps Script source changes does not automatically update the deployed Web App version.

Therefore:

- [ ] Open Deploy → Manage deployments.
- [ ] Edit the existing Web App deployment.
- [ ] Select New version.
- [ ] Deploy while preserving the existing URL and settings.

The Web App must contain the updated InstallationConfig.js value.

## 11. Install Triggers

In the new course's Apps Script project, run the following installation functions.

### Registration trigger

- [ ] Run `installRegistrationTrigger()` from Installation.js.
- [ ] Confirm it is attached to the new course's central Registration spreadsheet.
- [ ] Confirm its event type is From spreadsheet — On form submit.
- [ ] Confirm handler is `handleRegistrationSubmission`.

### Video scheduler trigger

- [ ] Run `installSchedulerTrigger()` from Installation.js.
- [ ] Confirm it creates one time-driven trigger for `runVideoAccessScheduler`.
- [ ] Confirm interval is every 5 minutes.

Do not install triggers in the Template.

## 12. Run Course Readiness Check

Run the Course Readiness check in the new course's bound Apps Script project.

Confirm all checks pass:

- [ ] Installation IDs
- [ ] Course configuration
- [ ] Settings spreadsheet
- [ ] Registration spreadsheet
- [ ] Central registration sheet headers
- [ ] Video Access Log
- [ ] Videos folder and files
- [ ] Flexible Registration Form
- [ ] Group Configuration
- [ ] Registration trigger
- [ ] Video scheduler trigger
- [ ] Email authorisation
- [ ] Advanced Drive API
- [ ] Verification Web App (HTTP 200)

Expected result:

`COURSE READY`

## 13. Functional Testing

### Flexible Registration

- [ ] Submit a test registration using an accessible email address.
- [ ] Verify the response appears in Form Responses 1.
- [ ] Confirm EnrolmentID is generated.
- [ ] Confirm EmailVerified is initially FALSE.
- [ ] Confirm PaymentVerified is initially FALSE.
- [ ] Confirm verification email reaches the student.
- [ ] Click the verification link.
- [ ] Confirm EmailVerified becomes TRUE.
- [ ] Confirm EnrolmentStatus becomes PENDING_PAYMENT.

### Manual Payment Approval

- [ ] Admin marks PaymentVerified as TRUE.
- [ ] Existing scheduler processes the enrolment.
- [ ] Verify that video permissions are granted.
- [ ] Verify the Video Access Log.
- [ ] Verify the student notification email.
- [ ] Verify the support notification email.
- [ ] Confirm the student can actually play the video.

### Group Registration

- [ ] Submit a test registration through the Group Registration Form.
- [ ] Confirm the new response appears in its dedicated response tab.
- [ ] Confirm Processed becomes TRUE.
- [ ] Confirm corresponding enrolment appears in Form Responses 1.
- [ ] Confirm RegistrationMode is Group.
- [ ] Confirm the correct BatchID.
- [ ] Complete email verification.
- [ ] Complete payment approval and video access testing.

### Expiry and Revocation

- [ ] Leave at least one test enrolment running through its natural expiry time.
- [ ] Confirm Drive access is revoked automatically.
- [ ] Verify PermissionRevokedAt and AccessStatus in Video Access Log.
- [ ] Confirm that expiry notifications are handled correctly.

### Course Completion Email – Standalone Test

- [ ] Configure `COURSE_COMPLETION_TEST_RECIPIENT` in Test.js with the intended test email address.
- [ ] Run `testCourseCompletionEmail()` manually.
- [ ] Confirm that exactly one email is received.
- [ ] Check the subject, participant name, course name, organisation name, logo (if configured), and formatting.
- [ ] Confirm that the email uses the actual course settings.

This standalone test verifies email composition, template rendering and delivery only. It does not test the scheduler's completion decision, simulate video expiry, change Registration records, alter Video Access Log entries, or modify Drive permissions.

### Automatic Course Completion Email

The scheduler automatically sends one course-completion email to an eligible subscriber when all configured video expiry dates have passed, no viewer access remains, and the other completion safeguards are satisfied. Completion notification is tracked per enrolment and is not sent repeatedly. The email does not confirm that the student actually watched the videos.

## 14. Important Known Limitations

**Duplicate email addresses**

Multiple enrolments using the same email address currently have an unresolved permission reconciliation issue.

Until the business rule and code correction are decided:

- Use distinct email addresses for test enrolments.
- Do not create multiple enrolments with the same email in one course.
- Do not manually alter Drive permissions to work around scheduler errors.

**Unexpected duplicate Forms**

Additional `Copy of ...` Forms were observed in Demo Course. Their origin is still under investigation. Inspect new course folders for unexpected Forms and do not delete unexplained files without checking dependencies.

## Completion Criteria

A new course is considered successfully created when:

1. Copier has created all four intended assets.
2. Registration spreadsheet is created and both Forms are linked.
3. All course-specific installation IDs are configured.
4. Course Settings are completed.
5. Initial group is configured.
6. Initialisation has completed.
7. Videos are uploaded.
8. Verification Web App is deployed and updated to the correct version.
9. Both triggers are installed and verified.
10. Course Readiness passes.
11. Flexible Registration and Group Registration work end to end.
12. Video access, notifications and expiry/revocation have been verified.

---

**Document metadata**

- Owner: VidyaSetu
- Applies to: Creation of new independent courses from Template
- Version: 1.0
