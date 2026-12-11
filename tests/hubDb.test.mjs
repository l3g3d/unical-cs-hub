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
