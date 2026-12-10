# VidyaSetu — New Group Creation Checklist

## Purpose

Add a new registration group to an existing VidyaSetu course, without creating a new course or separately installing triggers.

## 1. Prerequisites

- **VERIFY:** Existing course is configured and initialised.
- **VERIFY:** Central Registration spreadsheet exists.
- **VERIFY:** Existing Group Registration Form is available for duplication.
- **VERIFY:** Course Readiness check passes.

## 2. Create the Group Registration Form

- [ ] **ACTION:** Open an existing working Group Registration Form.
- [ ] **ACTION:** Select Make a copy.
- [ ] **ACTION:** Place the new Form inside the course folder.
- [ ] **ACTION:** Rename the Form file, removing the `Copy of` prefix.
- [ ] **ACTION:** Update the Form title to identify the new group.
- [ ] **ACTION:** Update the description with the group's course start date.
- [ ] **ACTION:** Preserve the existing questions and required settings.
- [ ] **ACTION:** Preserve the payment screenshot upload question and its settings.

## 3. Link the Form to Registration Spreadsheet

- [ ] **ACTION:** Open the new Form and select Responses.
- [ ] **ACTION:** Select Link to Sheets.
- [ ] **ACTION:** Choose Select existing spreadsheet.
- [ ] **ACTION:** Select the course's existing central Registration spreadsheet.
- [ ] **ACTION:** Confirm linking.
- **VERIFY:** Confirm that Google Forms creates a new response tab.
- [ ] **ACTION:** Record the exact response tab name (e.g. `Form Responses 3`).

**Important:** Do not create a separate Registration spreadsheet for the new group.

## 4. Configure Group Configuration

- [ ] **ACTION:** Open the `Group Configuration` tab in the central Registration spreadsheet and add a new row.

| Column | Required value |
|---|---|
| BatchID | Unique group identifier, e.g. `Demo-02` |
| FormID | ID of the newly copied Group Registration Form |
| Course Start Date | Actual group start date |
| Status | `Open` |
| Response Sheet Name | Exact name of the newly created response tab |

**VERIFY:** BatchID is unique within the course.
**VERIFY:** FormID belongs to the new Form.
**VERIFY:** Status is exactly `Open` (case-sensitive).
**VERIFY:** Response Sheet Name matches the response tab exactly.
- [ ] **ACTION:** Save the spreadsheet.

## 5. Run Course Initialization

After the new group row is saved, use the initialization step below in the existing course's bound Apps Script project.

- [ ] **ACTION:** Run `courseInitialization()` from `google_drive/Installation.js`.
- **VERIFY:** Confirm the returned status and execution log indicate initialization succeeded.
- [ ] **ACTION:** Open the new response tab.
- **VERIFY:** Confirm `Processed` is present.

This function calls `initialiseCourse()` from `google_drive/Initialisation.js`, validates the configured group, ensures the response tab has `Processed`, installs or preserves the course triggers, and runs readiness. It is idempotent; do not run `initialiseCourse()` separately or add the `Processed` column manually.

## 6. Run Course Readiness

`courseInitialization()` from `google_drive/Installation.js` runs `runCourseReadinessCheck()` from `google_drive/CourseReadiness.js` automatically.

- **VERIFY:** Review the initialization result and confirm Group Configuration validation passes.
- **VERIFY:** Confirm the new group is recognised, its Form destination is the correct Registration spreadsheet, and its response tab has the required headers.
- **VERIFY:** Confirm readiness reports `COURSE READY`.
- [ ] **ACTION:** For a separate diagnostic run, run `runCourseReadinessCheck()` from `google_drive/CourseReadiness.js`.

## 7. Test Group Registration

- [ ] **ACTION:** Submit one test registration using a designated, accessible test email address.

- [ ] **ACTION:** Open the new Group Registration Form.
- [ ] **ACTION:** Submit the required information.
- [ ] **ACTION:** Upload a payment screenshot.
- [ ] **ACTION:** Submit the Form.

**VERIFY — new response tab:**

- **VERIFY:** New response row appears.
- **VERIFY:** `Processed` becomes `TRUE`.

**VERIFY — central `Form Responses 1`:**

- **VERIFY:** Corresponding enrolment is created.
- **VERIFY:** RegistrationMode is `Group`.
- **VERIFY:** BatchID matches the new group.
- **VERIFY:** EnrolmentID is generated.
- **VERIFY:** EmailVerified is initially `FALSE`.
- **VERIFY:** PaymentVerified is initially `FALSE`.

## 8. Test Email Verification

- **VERIFY:** Verification email reaches the test email address.
- [ ] **ACTION:** Open the verification link.
- **VERIFY:** Confirm verification succeeds.
- **VERIFY:** EmailVerified becomes `TRUE`.
- **VERIFY:** EnrolmentStatus changes to `PENDING_PAYMENT`.

## 9. Test Payment Approval and Video Access

For the first test of a new group, complete the full journey:

- [ ] **ACTION:** Admin sets PaymentVerified to `TRUE` after confirming payment.
- **VERIFY:** Existing scheduler processes the enrolment.
- **VERIFY:** Video access permissions are granted.
- **VERIFY:** Video Access Log records the grant.
- **VERIFY:** Student receives the video access notification.
- **VERIFY:** Support account receives the scheduler summary notification when access changes.
- **VERIFY:** Student can open and play the video.

## 10. What Does NOT Need to Be Repeated?

Adding another group to an existing course does not require:

- Creating another Registration spreadsheet.
- Creating another Course Settings spreadsheet.
- Editing `InstallationConfig.js` or Script Properties manually; installation values are read from the course Settings sheet.
- Deploying another verification Web App.
- Manually installing another registration trigger.
- Manually installing another scheduler trigger.

The trigger installers handle their triggers separately:

- `installRegistrationTrigger()` in `google_drive/Installation.js` leaves a single trigger untouched when its handler, Registration spreadsheet source, and form-submit event are correct. If the handler has duplicate or incorrect triggers, it preserves a correct one when available; otherwise it creates a correct replacement before deleting the other triggers for that handler.
- `installSchedulerTrigger()` in `google_drive/Installation.js` keeps one existing clock trigger and removes other triggers for that handler. If no clock trigger exists, it creates a five-minute trigger before removing other triggers for that handler. Apps Script does not expose the interval of an existing clock trigger, so the installer cannot verify or correct that interval.

Those triggers handle submissions and video scheduling for all groups. All groups share the same verification Web App.

## 11. Important Notes and Known Limitations

**Duplicate email addresses:**

The behaviour when the same email address has multiple enrolments in one course is currently under investigation. We have identified a conflict between per-enrolment access logs and Google Drive's user/file-based permissions.

Until that issue is resolved:
- [ ] **ACTION:** Use a unique test email address for each enrolment.
- [ ] **ACTION:** Avoid testing concurrent enrolments with the same email address.
- [ ] **ACTION:** Do not manually alter Drive permissions to work around scheduler errors.

**Unexpected duplicate Forms:**

Additional `Copy of ...` Forms were observed in the Demo Course folder. Their origin is not yet established. This remains a separate investigation item.

## Completion Criteria

A new group is successfully configured when:

1. **VERIFY:** Its Form is linked to the central Registration spreadsheet.
2. **VERIFY:** Its Group Configuration entry is valid.
3. **VERIFY:** Its response tab has the `Processed` column.
4. **VERIFY:** Course Readiness passes.
5. **VERIFY:** Test registration is transferred correctly to central Registration.
6. **VERIFY:** Email verification succeeds.

Full functional sign-off additionally requires payment approval, video access and notification tests.

---

**Document metadata**

- Owner: VidyaSetu
- Applies to: New groups within an existing course
- Version: 1.0

**Validation history — Demo-02, 29 November 2026**

- Setup and Course Readiness: 14/14 passed.
- Group registration: successful.
- Email verification: successful.
- Payment approval and video access: not yet confirmed for Demo-02.
- Duplicate email handling: issue discovered; investigation pending.
