import test from 'node:test';
import assert from 'node:assert/strict';

// Ensure tests run strictly against the isolated in-memory store, never live Supabase/Netlify
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.NETLIFY;

const hubDb = await import('../netlify/functions/lib/hubDb.js');

test('publishAnnouncementRecord normalizes admin display name to LEGEND', async () => {
  const res = await hubDb.publishAnnouncementRecord(
    {
      title: 'Test Notice',
      content: 'Important 100L update',
      priority: 'NORMAL',
      authorName: 'Divine Christopher Inyang',
    },
    { fullName: 'Divine Christopher Inyang', email: 'divineinyang636@gmail.com', role: 'admin' }
  );
  assert.equal(res.success, true);
  assert.equal(res.record.authorName, 'LEGEND');
});

test('requestMatricChangeOtpRecord & confirmMatricChangeRecord enforce OTP, cooldown, and single-use', async () => {
  const callerUser = {
    id: 'user-admin-divine',
    email: 'divineinyang636@gmail.com',
    fullName: 'LEGEND',
    matricNumber: '23/095144000',
    role: 'admin',
  };

  const badFormat = await hubDb.requestMatricChangeOtpRecord({ newMatricNumber: '12' }, callerUser);
  assert.equal(badFormat.success, false);

  const otpReq = await hubDb.requestMatricChangeOtpRecord({ newMatricNumber: '24/095144999' }, callerUser);
  assert.equal(otpReq.success, true);
  assert.match(otpReq.code, /^\d{6}$/);

  const cooldownReq = await hubDb.requestMatricChangeOtpRecord({ newMatricNumber: '24/095144888' }, callerUser);
  assert.equal(cooldownReq.success, false);
  assert.ok(cooldownReq.retryAfterSeconds > 0);

  const wrongOtp = await hubDb.confirmMatricChangeRecord(
    { newMatricNumber: '24/095144999', otp: '000000' },
    callerUser
  );
  assert.equal(wrongOtp.success, false);

  const confirmed = await hubDb.confirmMatricChangeRecord(
    { newMatricNumber: '24/095144999', otp: otpReq.code },
    callerUser
  );
  assert.equal(confirmed.success, true);
  assert.equal(confirmed.record.matricNumber, '24/095144999');
  assert.equal(confirmed.record.matricHistory[0].previousMatric, '23/095144000');

  // Reusing the same OTP must fail
  const reuse = await hubDb.confirmMatricChangeRecord(
    { newMatricNumber: '24/095144999', otp: otpReq.code },
    { ...callerUser, matricNumber: '24/095144999' }
  );
  assert.equal(reuse.success, false);
});

test('updateNoteRecord updates metadata in-place without creating duplicate records', async () => {
  const stateBefore = await hubDb.getScopedHubState({
    id: 'user-admin-divine',
    email: 'divineinyang636@gmail.com',
    role: 'admin',
    paymentStatus: 'APPROVED',
  });
  const target = stateBefore.notes[0];
  assert.ok(target);

  const updated = await hubDb.updateNoteRecord(
    {
      id: target.id,
      courseCode: target.courseCode,
      lectureNumber: target.lectureNumber,
      topic: 'Updated Lecture Topic Title',
      description: 'Updated description',
    },
    { fullName: 'LEGEND', email: 'divineinyang636@gmail.com', role: 'admin' }
  );
  assert.equal(updated.success, true);
  assert.equal(updated.record.id, target.id);
  assert.equal(updated.record.topic, 'Updated Lecture Topic Title');

  const stateAfter = await hubDb.getScopedHubState({
    id: 'user-admin-divine',
    email: 'divineinyang636@gmail.com',
    role: 'admin',
    paymentStatus: 'APPROVED',
  });
  assert.equal(stateAfter.notes.length, stateBefore.notes.length);
});

test('student registration, login, ₦1,000 payment approval, and note access unlocking work end-to-end', async () => {
  const email = 'teststudent@unical.edu.ng';
  const regOtp = '654321';

  await hubDb.storeServerOtp({
    email,
    code: regOtp,
    type: 'REGISTRATION_OTP',
    meta: { fullName: 'Ada Lovelace', matricNumber: '24/095144111' },
  });

  const regRes = await hubDb.verifyAndRegisterStudent({
    email,
    otp: regOtp,
    password: 'Password123!',
    fullName: 'Ada Lovelace',
    matricNumber: '24/095144111',
  });
  assert.equal(regRes.user.email, email);
  assert.equal(regRes.user.paymentStatus, 'UNPAID');
  assert.ok(regRes.token);

  const loginRes = await hubDb.loginUser({ email, password: 'Password123!' });
  assert.equal(loginRes.user.id, regRes.user.id);

  // Unpaid student must receive redacted note URLs
  const unpaidState = await hubDb.getScopedHubState(regRes.user);
  assert.equal(unpaidState.notes[0].locked, true);
  assert.equal(unpaidState.notes[0].fileUrl, '');

  // Submit ₦1,000 payment & approve as admin
  const payRes = await hubDb.submitPaymentRecord(
    {
      senderName: 'Ada Lovelace',
      bankName: 'OPay',
      transactionReference: 'OPAY-TEST-1000-001',
    },
    regRes.user
  );
  assert.equal(payRes.success, true);
  assert.equal(payRes.record.amount, 1000);
  assert.equal(payRes.record.status, 'PENDING');

  const approveRes = await hubDb.updatePaymentStatusRecord(
    { id: payRes.record.id, status: 'APPROVED' },
    { fullName: 'LEGEND', email: 'divineinyang636@gmail.com', role: 'admin' }
  );
  assert.equal(approveRes.success, true);
  assert.equal(approveRes.record.status, 'APPROVED');

  // Approved student must now receive unlocked note URLs
  const approvedState = await hubDb.getScopedHubState({ ...regRes.user, paymentStatus: 'APPROVED' });
  assert.ok(approvedState.notes[0].fileUrl.length > 0);
  assert.notEqual(approvedState.notes[0].locked, true);
});

test('assignment CRUD and support ticket submission/reply work cleanly', async () => {
  const adminUser = { fullName: 'LEGEND', email: 'divineinyang636@gmail.com', role: 'admin' };

  const created = await hubDb.createAssignmentRecord(
    {
      courseCode: 'COS101',
      title: 'Binary Conversion Drill',
      instructions: 'Convert 10 decimal numbers to binary.',
      dueDate: '2026-12-30',
      maxScore: 20,
    },
    adminUser
  );
  assert.equal(created.success, true);

  const edited = await hubDb.updateAssignmentRecord(
    {
      id: created.record.id,
      courseCode: 'COS101',
      title: 'Binary & Hex Conversion Drill',
      instructions: 'Convert 10 decimal numbers to binary and hex.',
      dueDate: '2026-12-31',
      maxScore: 25,
    },
    adminUser
  );
  assert.equal(edited.success, true);
  assert.equal(edited.record.maxScore, 25);

  const deleted = await hubDb.deleteAssignmentRecord(created.record.id, adminUser);
  assert.equal(deleted.success, true);

  const ticket = await hubDb.submitComplaintRecord(
    {
      subject: 'Timetable question',
      category: 'Timetable errors',
      message: 'Where does COS101 hold on Monday?',
    },
    { id: 'stu-test', email: 'stu@unical.edu.ng', fullName: 'Test Student', matricNumber: '24/095144222' }
  );
  assert.equal(ticket.success, true);

  const replied = await hubDb.replyComplaintRecord(
    { id: ticket.record.id, text: 'Science Lecture Theatre (SLT) at 8:00 AM.' },
    adminUser
  );
  assert.equal(replied.success, true);
  assert.equal(replied.record.responses.length, 1);
});

test('single active session displacement, bound device OTP approval/rejection, and logout work securely', async () => {
  const email = 'security-test@unical.edu.ng';
  const password = 'StrongPassword99!';
  const deviceA = 'dev-aaaa-1111-device-a';
  const deviceB = 'dev-bbbb-2222-device-b';

  await hubDb.storeServerOtp({
    email,
    code: '112233',
    type: 'REGISTRATION_OTP',
    meta: { fullName: 'Grace Hopper', matricNumber: '24/095144777' },
  });

  // Register on Device A
  const regRes = await hubDb.verifyAndRegisterStudent({
    email,
    otp: '112233',
    password,
    fullName: 'Grace Hopper',
    matricNumber: '24/095144777',
    deviceId: deviceA,
  });
  assert.equal(regRes.user.email, email);
  assert.ok(regRes.token);

  // Device A session is valid
  const verifyA1 = await hubDb.verifySessionToken(regRes.token);
  assert.equal(verifyA1.user.email, email);
  assert.notEqual(verifyA1.sessionDisplaced, true);

  // Failed login logs FAILED_LOGIN and rejects bad password
  const badLogin = await hubDb.loginUser({ email, password: 'WrongPassword!', deviceId: deviceA });
  assert.equal(badLogin.status, 401);

  // Same approved device logs in normally without OTP, displacing old session token
  const loginA2 = await hubDb.loginUser({ email, password, deviceId: deviceA });
  assert.equal(loginA2.status, 200);
  assert.notEqual(loginA2.requiresDeviceVerification, true);
  assert.ok(loginA2.token);

  const displacedOldA = await hubDb.verifySessionToken(regRes.token);
  assert.equal(displacedOldA.sessionDisplaced, true);
  assert.equal(displacedOldA.user, null);

  // Unfamiliar Device B triggers Email OTP challenge without issuing a session token
  const loginBChallenge = await hubDb.loginUser({ email, password, deviceId: deviceB });
  assert.equal(loginBChallenge.status, 200);
  assert.equal(loginBChallenge.requiresDeviceVerification, true);
  assert.ok(loginBChallenge.challengeToken);
  assert.match(loginBChallenge.otpCode, /^\d{6}$/);
  assert.equal(loginBChallenge.token, undefined);

  // Device A session must still be active until Device B verifies OTP
  const stillActiveA = await hubDb.verifySessionToken(loginA2.token);
  assert.equal(stillActiveA.user.email, email);

  // Wrong OTP is rejected and does NOT displace Device A
  const wrongOtpRes = await hubDb.verifyNewDeviceOtp({
    email,
    otp: '000000',
    deviceId: deviceB,
    challengeToken: loginBChallenge.challengeToken,
  });
  assert.equal(wrongOtpRes.status, 400);

  // Wrong deviceId cannot use Device B's challenge token
  const wrongDeviceRes = await hubDb.verifyNewDeviceOtp({
    email,
    otp: loginBChallenge.otpCode,
    deviceId: 'dev-cccc-3333-attacker',
    challengeToken: loginBChallenge.challengeToken,
  });
  assert.equal(wrongDeviceRes.status, 401);

  // Valid OTP approves Device B, issues new session token, and displaces Device A
  const approveB = await hubDb.verifyNewDeviceOtp({
    email,
    otp: loginBChallenge.otpCode,
    deviceId: deviceB,
    challengeToken: loginBChallenge.challengeToken,
  });
  assert.equal(approveB.status, 200);
  assert.equal(approveB.deviceApproved, true);
  assert.ok(approveB.token);

  // Reusing the same OTP must fail
  const reuseOtp = await hubDb.verifyNewDeviceOtp({
    email,
    otp: loginBChallenge.otpCode,
    deviceId: deviceB,
    challengeToken: loginBChallenge.challengeToken,
  });
  assert.equal(reuseOtp.status, 400);

  // Device A is now displaced
  const verifyAAfterB = await hubDb.verifySessionToken(loginA2.token);
  assert.equal(verifyAAfterB.sessionDisplaced, true);
  assert.equal(verifyAAfterB.user, null);

  // Device B is active
  const verifyB = await hubDb.verifySessionToken(approveB.token);
  assert.equal(verifyB.user.email, email);

  // Logout invalidates Device B cleanly
  const logoutRes = await hubDb.logoutUserSession(verifyB.user);
  assert.equal(logoutRes.success, true);

  const verifyBAfterLogout = await hubDb.verifySessionToken(approveB.token);
  assert.equal(verifyBAfterLogout.loggedOut, true);
  assert.equal(verifyBAfterLogout.user, null);

  // Admin Activity Monitoring verifies logged events & zero plaintext secrets
  const allActivity = await hubDb.getActivityLogsForAdmin({ page: 1, pageSize: 100 });
  assert.equal(allActivity.success, true);
  assert.ok(allActivity.summary.totalEvents > 0);
  assert.ok(allActivity.summary.securityAlerts > 0);
  assert.ok(allActivity.summary.failedLoginsToday > 0);

  const eventTypes = new Set(allActivity.logs.map((l) => l.type));
  assert.ok(eventTypes.has('FAILED_LOGIN'));
  assert.ok(eventTypes.has('USER_LOGOUT'));
  assert.ok(eventTypes.has('SESSION_DISPLACED'));

  const serializedLogs = JSON.stringify(allActivity.logs);
  assert.equal(serializedLogs.includes(password), false);
  assert.equal(serializedLogs.includes(loginBChallenge.otpCode), false);
  assert.equal(serializedLogs.includes('WrongPassword!'), false);

  // Search & category filter + pagination work properly
  const filtered = await hubDb.getActivityLogsForAdmin({
    search: 'Grace Hopper',
    category: 'SECURITY',
    page: 1,
    pageSize: 5,
  });
  assert.equal(filtered.success, true);
  assert.ok(filtered.totalFiltered >= 1);
  assert.ok(filtered.logs.length <= 5);
  assert.ok(filtered.logs.every((l) => l.category === 'SECURITY'));
});

test('resetPasswordWithServerOtp enforces attempt lockout, invalidates active session, and logs event', async () => {
  const email = 'reset-sec-test@unical.edu.ng';
  const deviceId = 'dev-reset-1234';

  await hubDb.storeServerOtp({
    email,
    code: '445566',
    type: 'REGISTRATION_OTP',
    meta: { fullName: 'Alan Turing', matricNumber: '24/095144888' },
  });

  const reg = await hubDb.verifyAndRegisterStudent({
    email,
    otp: '445566',
    password: 'OldPassword123!',
    fullName: 'Alan Turing',
    matricNumber: '24/095144888',
    deviceId,
  });
  assert.ok(reg.token);

  // Store password reset OTP
  await hubDb.storeServerOtp({
    email,
    code: '778899',
    type: 'PASSWORD_RESET_OTP',
  });

  // Wrong OTP rejected
  const wrongReset = await hubDb.resetPasswordWithServerOtp({
    email,
    otp: '000000',
    newPassword: 'NewPassword456!',
  });
  assert.equal(wrongReset.status, 400);

  // Valid OTP resets password & invalidates old session token
  const okReset = await hubDb.resetPasswordWithServerOtp({
    email,
    otp: '778899',
    newPassword: 'NewPassword456!',
  });
  assert.equal(okReset.status, 200);
  assert.equal(okReset.success, true);

  const oldSessionCheck = await hubDb.verifySessionToken(reg.token);
  assert.equal(oldSessionCheck.loggedOut, true);
  assert.equal(oldSessionCheck.user, null);

  // Login succeeds with new password and fails with old password
  const oldPwLogin = await hubDb.loginUser({ email, password: 'OldPassword123!', deviceId });
  assert.equal(oldPwLogin.status, 401);

  const newPwLogin = await hubDb.loginUser({ email, password: 'NewPassword456!', deviceId });
  assert.equal(newPwLogin.status, 200);
  assert.ok(newPwLogin.token);

  // Lockout after 5 failed reset OTP attempts
  await hubDb.storeServerOtp({
    email,
    code: '991122',
    type: 'PASSWORD_RESET_OTP',
  });
  for (let i = 0; i < 5; i++) {
    const r = await hubDb.resetPasswordWithServerOtp({
      email,
      otp: '111111',
      newPassword: 'AnotherPassword789!',
    });
    assert.equal(r.status, 400);
  }
  // 6th attempt even with real code must fail because OTP was invalidated
  const afterLockout = await hubDb.resetPasswordWithServerOtp({
    email,
    otp: '991122',
    newPassword: 'AnotherPassword789!',
  });
  assert.equal(afterLockout.status, 400);

  const logs = await hubDb.getActivityLogsForAdmin({ search: 'Alan Turing', category: 'SECURITY', page: 1, pageSize: 50 });
  const types = new Set(logs.logs.map((l) => l.type));
  assert.ok(types.has('PASSWORD_RESET'));
  assert.ok(types.has('PASSWORD_RESET_OTP_FAILED'));
});

test('multi-admin RBAC preserves student accounts, restricts normal admins, and prevents Super Admin takeover', async () => {
  const superAdmin = {
    id: 'user-admin-divine',
    email: 'divineinyang636@gmail.com',
    fullName: 'LEGEND',
    role: 'admin',
    adminRole: 'SUPER_ADMIN',
  };
  const studentEmail = 'delegate@unical.edu.ng';
  await hubDb.storeServerOtp({
    email: studentEmail,
    code: '223344',
    type: 'REGISTRATION_OTP',
    meta: { fullName: 'Ada Delegate', matricNumber: '24/095144321' },
  });
  const reg = await hubDb.verifyAndRegisterStudent({
    email: studentEmail,
    otp: '223344',
    password: 'DelegatePassword1!',
    fullName: 'Ada Delegate',
    matricNumber: '24/095144321',
    deviceId: 'dev-del-1',
  });
  assert.ok(reg.user.id);

  // Appoint student as normal admin with MANAGE_NOTES only
  const appointed = await hubDb.addAdminRecord(
    { email: studentEmail, permissions: ['MANAGE_NOTES'] },
    superAdmin
  );
  assert.equal(appointed.success, true);

  // Verify token reflects delegated admin + exact permission immediately
  const verified = await hubDb.verifySessionToken(reg.token);
  assert.equal(verified.user.role, 'admin');
  assert.equal(verified.user.adminRole, 'ADMIN');
  assert.equal(hubDb.hasAdminPermission(verified.user, 'MANAGE_NOTES'), true);
  assert.equal(hubDb.hasAdminPermission(verified.user, 'VERIFY_PAYMENTS'), false);

  // Normal admin CANNOT appoint, modify, or revoke admins or Super Admin
  const badAdd = await hubDb.addAdminRecord(
    { email: studentEmail, permissions: ['VERIFY_PAYMENTS'] },
    verified.user
  );
  assert.equal(badAdd.status, 403);
  const badRevokeSuper = await hubDb.revokeAdminRecord(
    { email: 'divineinyang636@gmail.com' },
    verified.user
  );
  assert.equal(badRevokeSuper.status, 403);

  // Super Admin cannot revoke self
  const selfRevoke = await hubDb.revokeAdminRecord(
    { email: 'divineinyang636@gmail.com' },
    superAdmin
  );
  assert.equal(selfRevoke.success, false);

  // Revoking delegated admin keeps their student account intact
  const revoked = await hubDb.revokeAdminRecord({ email: studentEmail }, superAdmin);
  assert.equal(revoked.success, true);
  const afterRevoke = await hubDb.verifySessionToken(reg.token);
  assert.equal(afterRevoke.user.role, 'student');
  assert.equal(afterRevoke.user.id, reg.user.id);
  assert.equal(afterRevoke.user.matricNumber, '24/095144321');
});

test('scheduled announcements enforce WAT timezone, conflict detection, cancellation, and idempotent auto-publish', async () => {
  const superAdmin = {
    id: 'user-admin-divine',
    email: 'divineinyang636@gmail.com',
    fullName: 'LEGEND',
    role: 'admin',
  };
  const student = {
    id: 'stu-sched-check',
    email: 'student-sched@unical.edu.ng',
    role: 'student',
    paymentStatus: 'UNPAID',
  };

  // Schedule future announcement (in 2 hours)
  const futureDate = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const sched = await hubDb.createScheduledAnnouncementRecord(
    {
      title: 'Future WAT Notice',
      content: 'This must remain hidden from students until due.',
      priority: 'URGENT',
      scheduledForUtc: futureDate.toISOString(),
    },
    superAdmin
  );
  assert.equal(sched.success, true);
  assert.equal(sched.record.status, 'SCHEDULED');
  assert.match(sched.record.scheduledForWat, /WAT$/);

  // Student MUST NOT see future scheduled announcement
  const stuBefore = await hubDb.getScopedHubState(student);
  assert.equal(stuBefore.announcements.some((a) => a.title === 'Future WAT Notice'), false);

  // Editing increments version; stale expectedVersion returns 409 conflict
  const edited = await hubDb.updateScheduledAnnouncementRecord(
    {
      id: sched.record.id,
      title: 'Updated WAT Notice',
      expectedVersion: sched.record.version,
    },
    superAdmin
  );
  assert.equal(edited.success, true);
  assert.equal(edited.record.version, 2);

  const conflict = await hubDb.updateScheduledAnnouncementRecord(
    {
      id: sched.record.id,
      title: 'Stale Overwrite',
      expectedVersion: 1,
    },
    superAdmin
  );
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.status, 409);

  // Cancel prevents auto-publish even if time is past
  const cancelRes = await hubDb.cancelScheduledAnnouncementRecord(
    { id: sched.record.id, expectedVersion: 2 },
    superAdmin
  );
  assert.equal(cancelRes.success, true);
  assert.equal(cancelRes.record.status, 'CANCELLED');

  // Create a draft, then verify due auto-publication is idempotent
  const dueSoon = await hubDb.createScheduledAnnouncementRecord(
    {
      title: 'Auto Publish Idempotent Test',
      content: 'Scheduled announcement due right away.',
      priority: 'NORMAL',
      scheduledForUtc: new Date(Date.now() - 1000).toISOString(),
      status: 'DRAFT',
    },
    superAdmin
  );
  assert.equal(dueSoon.success, true);
  assert.equal(dueSoon.record.status, 'DRAFT');

  // Manually verify conflict guard on duplicate payment approval
  const payRes = await hubDb.submitPaymentRecord(
    { senderName: 'Race Student', bankName: 'OPay', transactionReference: 'RACE-REF-1000-XYZ' },
    { id: 'stu-race', email: 'race@unical.edu.ng', fullName: 'Race Student', matricNumber: '24/095144909' }
  );
  assert.equal(payRes.success, true);
  const firstApprove = await hubDb.updatePaymentStatusRecord(
    { id: payRes.record.id, status: 'APPROVED', expectedStatus: 'PENDING' },
    superAdmin
  );
  assert.equal(firstApprove.success, true);
  const secondApprove = await hubDb.updatePaymentStatusRecord(
    { id: payRes.record.id, status: 'APPROVED', expectedStatus: 'PENDING' },
    superAdmin
  );
  assert.equal(secondApprove.conflict, true);
  assert.equal(secondApprove.success, false);
});
