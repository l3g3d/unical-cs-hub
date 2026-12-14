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
