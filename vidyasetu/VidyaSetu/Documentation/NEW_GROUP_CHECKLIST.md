# VidyaSetu — New Group Creation Checklist

## Purpose

Add a new registration group to an existing VidyaSetu course, without creating a new course or installing additional triggers.

## 1. Prerequisites

- [ ] Existing course is configured and initialised.
- [ ] Central Registration spreadsheet exists.
- [ ] Existing Group Registration Form is available for duplication.
- [ ] Course Readiness check passes.

## 2. Create the Group Registration Form

- [ ] Open an existing working Group Registration Form.
- [ ] Select Make a copy.
- [ ] Place the new Form inside the course folder.
- [ ] Rename the Form file, removing the `Copy of` prefix.
- [ ] Update the Form title to identify the new group.
- [ ] Update the description with the group's course start date.
- [ ] Preserve the existing questions and required settings.
- [ ] Preserve the payment screenshot upload question and its settings.

## 3. Link the Form to Registration Spreadsheet

- [ ] Open the new Form and select Responses.
- [ ] Select Link to Sheets.
- [ ] Choose Select existing spreadsheet.
- [ ] Select the course's existing central Registration spreadsheet.
- [ ] Confirm linking.
- [ ] Verify that Google Forms creates a new response tab.
- [ ] Record the exact response tab name (e.g. `Form Responses 3`).

**Important:** Do not create a separate Registration spreadsheet for the new group.

## 4. Configure Group Configuration

Open the `Group Configuration` tab in the central Registration spreadsheet and add a new row.

| Column | Required value |
|---|---|
| BatchID | Unique group identifier, e.g. `Demo-02` |
| FormID | ID of the newly copied Group Registration Form |
| Course Start Date | Actual group start date |
| Status | `Open` |
| Response Sheet Name | Exact name of the newly created response tab |

Verify:
- [ ] BatchID is unique within the course.
- [ ] FormID belongs to the new Form.
- [ ] Status is exactly `Open` (case-sensitive).
- [ ] Response Sheet Name matches the response tab exactly.
- [ ] Save the spreadsheet.

## 5. Run Initialisation

In the existing course's bound Apps Script project:

- [ ] Run `initialiseCourse()`.
- [ ] Confirm successful execution.
- [ ] Open the new response tab.
- [ ] Confirm that the `Processed` column has been added.

Initialisation is idempotent and can be run again safely. Do not add the `Processed` column manually.

## 6. Run Course Readiness

- [ ] Run the Course Readiness check.
- [ ] Confirm Group Configuration validation passes.
- [ ] Confirm the new group is recognised.
- [ ] Confirm the new Form is linked to the correct Registration spreadsheet.
- [ ] Confirm the response tab and required headers are valid.
- [ ] Confirm the overall result is `COURSE READY`.

## 7. Test Group Registration

Submit one test registration using an accessible email address.

- [ ] Open the new Group Registration Form.
- [ ] Submit the required information.
- [ ] Upload a payment screenshot.
- [ ] Submit the Form.

Verify the new response tab:

- [ ] New response row appears.
- [ ] `Processed` becomes `TRUE`.

Verify central `Form Responses 1`:

- [ ] Corresponding enrolment is created.
- [ ] RegistrationMode is `Group`.
- [ ] BatchID matches the new group.
- [ ] EnrolmentID is generated.
- [ ] EmailVerified is initially `FALSE`.
- [ ] PaymentVerified is initially `FALSE`.

## 8. Test Email Verification

- [ ] Verification email reaches the test email address.
- [ ] Open the verification link.
- [ ] Verification succeeds.
- [ ] EmailVerified becomes `TRUE`.
- [ ] EnrolmentStatus changes to `PENDING_PAYMENT`.

## 9. Test Payment Approval and Video Access

For the first test of a new group, complete the full journey:

- [ ] Admin sets PaymentVerified to `TRUE`.
- [ ] Existing scheduler processes the enrolment.
- [ ] Video access permissions are granted.
- [ ] Video Access Log records the grant.
- [ ] Student receives the video access notification.
- [ ] Support account receives the appropriate notification.
- [ ] Student can open and play the video.

## 10. What Does NOT Need to Be Repeated?

Adding another group to an existing course does not require:

- Creating another Registration spreadsheet.
- Creating another Course Settings spreadsheet.
- Updating InstallationConfig.js.
- Deploying another verification Web App.
- Installing another registration trigger.
- Installing another scheduler trigger.

The existing course-level triggers handle submissions and video scheduling for all groups. All groups share the same verification Web App.

## 11. Important Notes and Known Limitations

**Duplicate email addresses:**

The behaviour when the same email address has multiple enrolments in one course is currently under investigation. We have identified a conflict between per-enrolment access logs and Google Drive's user/file-based permissions.

Until that issue is resolved:
- Use a unique test email address for each enrolment.
- Avoid testing concurrent enrolments with the same email address.
- Do not manually alter Drive permissions to work around scheduler errors.

**Unexpected duplicate Forms:**

Additional `Copy of ...` Forms were observed in the Demo Course folder. Their origin is not yet established. This remains a separate investigation item.

## Completion Criteria

A new group is successfully configured when:

1. Its Form is linked to the central Registration spreadsheet.
2. Its Group Configuration entry is valid.
3. Its response tab has the `Processed` column.
4. Course Readiness passes.
5. Test registration is transferred correctly to central Registration.
6. Email verification succeeds.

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
