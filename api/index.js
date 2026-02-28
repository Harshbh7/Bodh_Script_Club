// Firebase-based API handler - Complete rewrite for Firebase Realtime Database
import { getAdminDatabase, verifyAuthToken } from '../lib/firebaseAdmin.js';
import { getAuth } from 'firebase-admin/auth';
import { getAdminApp } from '../lib/firebaseAdmin.js';
// fs removed as it is not used and can cause issues in serverless

function setCORS(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
}

// Helper: Get authenticated user from token
async function getAuthUser(req) {
  const auth = req.headers.authorization || req.headers.Authorization;

  if (!auth?.startsWith('Bearer ')) {
    throw { code: 401, msg: 'No token provided' };
  }

  const token = auth.split(' ')[1];
  try {
    const decodedToken = await verifyAuthToken(token);
    const db = getAdminDatabase();

    // Get user data from Realtime Database
    const userSnapshot = await db.ref(`users/${decodedToken.uid}`).once('value');
    const userData = userSnapshot.val();

    if (!userData) {
      throw { code: 401, msg: 'User not found' };
    }

    return {
      uid: decodedToken.uid,
      email: decodedToken.email,
      ...userData,
    };
  } catch (error) {
    console.error('Auth error:', error);
    throw { code: 401, msg: 'Invalid token' };
  }
}

// Helper: Require admin role
async function requireAdmin(req) {
  const user = await getAuthUser(req);
  const isAdmin = user.role === 'admin' || user.isAdmin === true || user.email === 'admin@bodhscriptclub.com';

  if (!isAdmin) {
    throw { code: 403, msg: 'Admin only' };
  }
  return user;
}

// Helper: Generate slug from title
function generateSlug(title) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default async function handler(req, res) {
  setCORS(res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const db = getAdminDatabase();
    const auth = getAuth(getAdminApp());

    const url = new URL(req.url, `http://${req.headers.host}`);
    let path = url.pathname.replace('/api', '') || '/';
    const method = req.method;
    const body = req.body || {};

    console.log(`[${method}] ${path}`);

    // Root API Check
    if (path === '/' || path === '') {
      return res.json({
        status: 'API Online',
        message: 'Bodh Script Club API is running',
        environment: process.env.NODE_ENV,
        timestamp: new Date().toISOString()
      });
    }

    // ============================================
    // AUTHENTICATION ENDPOINTS
    // ============================================

    // Signup
    if (method === 'POST' && path === '/auth/signup') {
      const { name, email, password, registrationNumber, phone, stream, section, session } = body;

      if (!name || !email || !password) {
        return res.status(400).json({ message: 'Name, email, and password are required' });
      }

      try {
        // Create user in Firebase Auth
        const userRecord = await auth.createUser({
          email,
          password,
          displayName: name,
        });

        // Store user data in Realtime Database
        await db.ref(`users/${userRecord.uid}`).set({
          name,
          email,
          role: 'user',
          registrationNumber: registrationNumber || null,
          phone: phone || null,
          stream: stream || null,
          section: section || null,
          session: session || null,
          createdAt: new Date().toISOString(),
        });

        // Generate custom token for login
        const customToken = await auth.createCustomToken(userRecord.uid);

        return res.status(201).json({
          token: customToken,
          user: {
            id: userRecord.uid,
            name,
            email,
            role: 'user',
            isAdmin: false,
          },
        });
      } catch (error) {
        if (error.code === 'auth/email-already-exists') {
          return res.status(400).json({ message: 'Email already exists' });
        }
        throw error;
      }
    }

    // Login - Handled client-side via Firebase SDK
    // Client authenticates with Firebase, then calls /auth/me with the token
    if (method === 'POST' && path === '/auth/login') {
      return res.status(400).json({
        message: 'Please use client-side Firebase Authentication',
        deprecated: true
      });
    }

    // Get current user (me)
    if (method === 'GET' && path === '/auth/me') {
      const user = await getAuthUser(req);
      return res.json({
        id: user.uid,
        name: user.name,
        email: user.email,
        role: user.role || 'user',
        isAdmin: user.role === 'admin',
      });
    }

    // ============================================
    // EVENTS ENDPOINTS
    // ============================================

    // Get all events
    if (method === 'GET' && path === '/events') {
      const eventsSnapshot = await db.ref('events').once('value');
      const eventsData = eventsSnapshot.val() || {};

      const events = Object.keys(eventsData).map(key => ({
        id: key,
        ...eventsData[key],
      })).sort((a, b) => new Date(b.date) - new Date(a.date));

      return res.json(events);
    }

    // Get single event by ID or slug
    if (method === 'GET' && path.startsWith('/events/') && !path.includes('/register') && !path.includes('/registrations') && !path.includes('/check-registration')) {
      const identifier = path.split('/')[2];

      // Try to find by slug first
      const eventsSnapshot = await db.ref('events').orderByChild('slug').equalTo(identifier).once('value');
      let event = null;
      let eventId = null;

      if (eventsSnapshot.exists()) {
        const data = eventsSnapshot.val();
        eventId = Object.keys(data)[0];
        event = { id: eventId, ...data[eventId] };
      } else {
        // Try by ID
        const eventSnapshot = await db.ref(`events/${identifier}`).once('value');
        if (eventSnapshot.exists()) {
          eventId = identifier;
          event = { id: eventId, ...eventSnapshot.val() };
        }
      }

      if (!event) {
        return res.status(404).json({ message: 'Event not found' });
      }

      return res.json(event);
    }

    // Create event (admin only)
    if (method === 'POST' && path === '/events') {
      await requireAdmin(req);

      const eventData = {
        ...body,
        slug: generateSlug(body.title),
        registrationCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const newEventRef = db.ref('events').push();
      await newEventRef.set(eventData);

      return res.status(201).json({ id: newEventRef.key, ...eventData });
    }

    // Update event (admin only)
    if (method === 'PUT' && path.startsWith('/events/')) {
      await requireAdmin(req);
      const eventId = path.split('/')[2];

      const updateData = {
        ...body,
        updatedAt: new Date().toISOString(),
      };

      if (body.title) {
        updateData.slug = generateSlug(body.title);
      }

      await db.ref(`events/${eventId}`).update(updateData);
      const updatedSnapshot = await db.ref(`events/${eventId}`).once('value');

      return res.json({ id: eventId, ...updatedSnapshot.val() });
    }

    // Delete event (admin only)
    if (method === 'DELETE' && path.startsWith('/events/')) {
      await requireAdmin(req);
      const eventId = path.split('/')[2];

      await db.ref(`events/${eventId}`).remove();
      await db.ref(`eventRegistrations/${eventId}`).remove();

      return res.json({ message: 'Event deleted' });
    }

    // ============================================
    // EVENT REGISTRATIONS
    // ============================================

    // Register for event
    if (method === 'POST' && path.includes('/register')) {
      const eventIdOrSlug = path.split('/')[2];

      // Find event
      const eventsSnapshot = await db.ref('events').orderByChild('slug').equalTo(eventIdOrSlug).once('value');
      let eventId = null;
      let eventData = null;

      if (eventsSnapshot.exists()) {
        const data = eventsSnapshot.val();
        eventId = Object.keys(data)[0];
        eventData = data[eventId];
      } else {
        const eventSnapshot = await db.ref(`events/${eventIdOrSlug}`).once('value');
        if (eventSnapshot.exists()) {
          eventId = eventIdOrSlug;
          eventData = eventSnapshot.val();
        }
      }

      if (!eventData) {
        return res.status(404).json({ message: 'Event not found' });
      }

      // Validate required fields
      const required = ['name', 'registrationNo', 'phoneNumber', 'course', 'section', 'year', 'department'];
      const missing = required.filter(f => !body[f]);
      if (missing.length) {
        return res.status(400).json({ message: `Missing: ${missing.join(', ')}` });
      }

      const regNo = body.registrationNo.trim().toUpperCase();

      // Check for duplicate registration by registration number
      const existingSnapshot = await db.ref(`eventRegistrations/${eventId}`)
        .orderByChild('registrationNo')
        .equalTo(regNo)
        .once('value');

      if (existingSnapshot.exists()) {
        return res.status(400).json({
          message: 'This registration number is already registered for this event',
          error: 'DUPLICATE_REGISTRATION',
        });
      }

      // Create registration
      const registrationData = {
        eventId,
        name: body.name.trim(),
        email: body.email?.trim() || '',
        registrationNo: regNo,
        phoneNumber: body.phoneNumber.trim(),
        whatsappNumber: body.whatsappNumber?.trim() || body.phoneNumber.trim(),
        section: body.section.trim(),
        department: body.department.trim(),
        year: body.year.trim(),
        course: body.course.trim(),
        isTeamRegistration: body.isTeamRegistration || false,
        teamName: body.teamName?.trim() || null,
        teamMembers: body.teamMembers || [],
        paymentStatus: eventData.isPaid ? 'pending' : 'free',
        registeredAt: new Date().toISOString(),
      };

      const newRegRef = db.ref(`eventRegistrations/${eventId}`).push();
      await newRegRef.set(registrationData);

      // Increment registration count
      await db.ref(`events/${eventId}/registrationCount`).transaction(count => (count || 0) + 1);

      return res.status(201).json({
        success: true,
        message: 'Registration successful!',
        registration: {
          id: newRegRef.key,
          name: registrationData.name,
          eventTitle: eventData.title,
        },
      });
    }

    // Export registrations for an event (admin only)
    if (method === 'GET' && path.includes('/registrations/export')) {
      await requireAdmin(req);
      const eventId = path.split('/')[2];
      const format = req.query.format || 'csv'; // default to csv

      const registrationsSnapshot = await db.ref(`eventRegistrations/${eventId}`).once('value');
      const registrationsData = registrationsSnapshot.val() || {};

      const registrations = Object.keys(registrationsData).map(key => ({
        id: key,
        ...registrationsData[key],
      })).sort((a, b) => new Date(b.registeredAt) - new Date(a.registeredAt));

      if (registrations.length === 0) {
        return res.status(404).json({ message: 'No registrations found to export' });
      }

      const headers = ['Name', 'Email', 'Registration No', 'Phone', 'WhatsApp', 'Course', 'Department', 'Year', 'Section', 'Team Name', 'Team Members', 'Payment Status', 'Registered At'];

      const rows = registrations.map(reg => [
        reg.name,
        reg.email || '',
        reg.registrationNo,
        reg.phoneNumber,
        reg.whatsappNumber || '',
        reg.course || '',
        reg.department || '',
        reg.year || '',
        reg.section || '',
        reg.teamName || '',
        (reg.teamMembers || []).map(m => m.name).join(', ') || '',
        reg.paymentStatus || '',
        reg.registeredAt ? new Date(reg.registeredAt).toLocaleString() : ''
      ]);

      if (format === 'excel') {
        const xlsx = await import('xlsx');
        const worksheet = xlsx.utils.aoa_to_sheet([headers, ...rows]);
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, 'Registrations');

        const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="registrations_${eventId}.xlsx"`);
        return res.send(buffer);
      } else {
        // CSV format
        const csvContent = [
          headers.join(','),
          ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="registrations_${eventId}.csv"`);
        return res.send(csvContent);
      }
    }

    // Bulk register from Excel (admin only)
    if (method === 'POST' && path.match(/^\/events\/[^/]+\/registrations\/bulk$/)) {
      await requireAdmin(req);
      const eventId = path.split('/')[2];
      const registrations = body.registrations;

      if (!Array.isArray(registrations) || registrations.length === 0) {
        return res.status(400).json({ message: 'No registrations provided' });
      }

      // Find event
      const eventSnapshot = await db.ref(`events/${eventId}`).once('value');
      if (!eventSnapshot.exists()) {
        return res.status(404).json({ message: 'Event not found' });
      }
      const eventData = eventSnapshot.val();

      // Get existing registrations to check for duplicates
      const existingSnapshot = await db.ref(`eventRegistrations/${eventId}`).once('value');
      const existingData = existingSnapshot.val() || {};
      const existingRegNos = new Set(
        Object.values(existingData)
          .map(r => r.registrationNo?.toUpperCase())
          .filter(Boolean)
      );

      let successCount = 0;
      let duplicateCount = 0;
      let errorCount = 0;
      const errors = [];

      for (let i = 0; i < registrations.length; i++) {
        const row = registrations[i];
        try {
          // Flexible column mapping
          const regNoRaw = row['Registration No'] || row['regNo'] || row['registrationNo'] || row['Roll No'] || row['Registration number'] || row['Registration Number'];

          if (!regNoRaw) {
            errorCount++;
            errors.push(`Row ${i + 1}: Missing Registration Number`);
            continue;
          }

          const regNo = String(regNoRaw).trim().toUpperCase();

          if (existingRegNos.has(regNo)) {
            duplicateCount++;
            continue; // Skip duplicate
          }

          const name = row['Name'] || row['name'] || row['Student Name'] || 'Unknown';
          const phone = String(row['Phone Number'] || row['Phone'] || row['phoneNumber'] || row['Mobile'] || '').trim();
          const whatsapp = String(row['WhatsApp Number'] || row['WhatsApp'] || row['whatsappNumber'] || phone).trim();
          const course = String(row['Course'] || row['course'] || row['Program'] || 'B.Tech').trim();
          const section = String(row['Section'] || row['section'] || row['Batch'] || 'A').trim();
          const dept = String(row['Department'] || row['department'] || row['Branch'] || 'CSE').trim();
          const year = String(row['Year'] || row['year'] || '1').trim();
          const paymentStatus = String(row['Payment Status'] || row['paymentStatus'] || (eventData.isPaid ? 'paid' : 'free')).trim().toLowerCase();

          const registrationData = {
            eventId,
            name: String(name).trim(),
            registrationNo: regNo,
            phoneNumber: phone,
            whatsappNumber: whatsapp,
            section: section,
            department: dept,
            year: year,
            course: course,
            isTeamRegistration: false,
            paymentStatus: paymentStatus,
            registeredAt: new Date().toISOString(),
            importedViaExcel: true,
          };

          const newRegRef = db.ref(`eventRegistrations/${eventId}`).push();
          await newRegRef.set(registrationData);

          existingRegNos.add(regNo); // Add to set to prevent duplicates within the same file
          successCount++;
        } catch (err) {
          errorCount++;
          errors.push(`Row ${i + 1} (${row['Name'] || 'Unknown'}): ${err.message}`);
        }
      }

      // Update total registration count
      if (successCount > 0) {
        await db.ref(`events/${eventId}/registrationCount`).transaction(count => (count || 0) + successCount);
      }

      return res.status(200).json({
        success: true,
        message: `Successfully imported ${successCount} registrations.`,
        stats: {
          total: registrations.length,
          success: successCount,
          duplicates: duplicateCount,
          errors: errorCount,
        },
        errorDetails: errors.length > 0 ? errors : undefined
      });
    }

    // Get registrations for an event (admin only)
    if (method === 'GET' && path.includes('/registrations') && !path.includes('/export')) {
      await requireAdmin(req);
      const eventId = path.split('/')[2];

      const registrationsSnapshot = await db.ref(`eventRegistrations/${eventId}`).once('value');
      const registrationsData = registrationsSnapshot.val() || {};

      const registrations = Object.keys(registrationsData).map(key => ({
        id: key,
        ...registrationsData[key],
      })).sort((a, b) => new Date(b.registeredAt) - new Date(a.registeredAt));

      return res.json(registrations);
    }

    // Update registration (admin only)
    if (method === 'PUT' && path.match(/^\/events\/[^/]+\/registrations\/[^/]+$/)) {
      console.log('--- ENTERED PUT REGISTRATION ROUTE ---');
      await requireAdmin(req);
      const parts = path.split('/');
      const eventId = parts[2];
      const registrationId = parts[4];
      console.log(`Updating registration ID: ${registrationId} for Event ID: ${eventId}`);
      console.log('Update body:', body);

      await db.ref(`eventRegistrations/${eventId}/${registrationId}`).update(body);

      const updatedSnapshot = await db.ref(`eventRegistrations/${eventId}/${registrationId}`).once('value');
      return res.json({ id: registrationId, ...updatedSnapshot.val() });
    }

    // Delete registration (admin only)
    if (method === 'DELETE' && path.match(/^\/events\/[^/]+\/registrations\/[^/]+$/)) {
      console.log('--- ENTERED DELETE REGISTRATION ROUTE ---');
      await requireAdmin(req);
      const parts = path.split('/');
      const eventId = parts[2];
      const registrationId = parts[4];
      console.log(`Deleting registration ID: ${registrationId} for Event ID: ${eventId}`);

      await db.ref(`eventRegistrations/${eventId}/${registrationId}`).remove();

      // Decrement registration count
      await db.ref(`events/${eventId}/registrationCount`).transaction(count => Math.max(0, (count || 0) - 1));

      return res.json({ message: 'Registration deleted' });
    }

    // Check if user is registered for event
    if (method === 'GET' && path.includes('/check-registration')) {
      try {
        const eventId = path.split('/')[2];
        const user = await getAuthUser(req);

        const registrationsSnapshot = await db.ref(`eventRegistrations/${eventId}`)
          .orderByChild('userId')
          .equalTo(user.uid)
          .once('value');

        if (registrationsSnapshot.exists()) {
          const data = registrationsSnapshot.val();
          const regId = Object.keys(data)[0];
          return res.json({ isRegistered: true, registration: { id: regId, ...data[regId] } });
        }

        return res.json({ isRegistered: false });
      } catch (e) {
        return res.json({ isRegistered: false });
      }
    }

    // ============================================
    // MEMBERS ENDPOINTS
    // ============================================

    // Get all members
    if (method === 'GET' && path === '/members') {
      const membersSnapshot = await db.ref('members').once('value');
      const membersData = membersSnapshot.val() || {};

      const members = Object.keys(membersData).map(key => ({
        id: key,
        ...membersData[key],
      })).sort((a, b) => (a.order || 0) - (b.order || 0));

      return res.json(members);
    }

    // Create member (admin only)
    if (method === 'POST' && path === '/members') {
      await requireAdmin(req);

      const memberData = {
        ...body,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const newMemberRef = db.ref('members').push();
      await newMemberRef.set(memberData);

      return res.status(201).json({ id: newMemberRef.key, ...memberData });
    }

    // Update member (admin only)
    if (method === 'PUT' && path.startsWith('/members/')) {
      await requireAdmin(req);
      const memberId = path.split('/')[2];

      const updateData = {
        ...body,
        updatedAt: new Date().toISOString(),
      };

      await db.ref(`members/${memberId}`).update(updateData);
      const updatedSnapshot = await db.ref(`members/${memberId}`).once('value');

      if (!updatedSnapshot.exists()) {
        return res.status(404).json({ message: 'Member not found' });
      }

      return res.json({ id: memberId, ...updatedSnapshot.val() });
    }

    // Delete member (admin only)
    if (method === 'DELETE' && path.startsWith('/members/')) {
      await requireAdmin(req);
      const memberId = path.split('/')[2];

      await db.ref(`members/${memberId}`).remove();
      return res.json({ message: 'Member deleted' });
    }

    // ============================================
    // SUBMISSIONS (Join Requests) ENDPOINTS
    // ============================================

    // Submit join request
    if (method === 'POST' && path === '/submissions') {
      console.log('📝 Received submission request:', body.email); // Debug log
      try {
        // Check for duplicate registration number
        const existingRegNoSnapshot = await db.ref('join')
          .orderByChild('registrationNumber')
          .equalTo(body.registrationNumber)
          .once('value');

        if (existingRegNoSnapshot.exists()) {
          const data = existingRegNoSnapshot.val();
          const existing = Object.values(data)[0];
          return res.status(400).json({
            error: 'DUPLICATE_REGISTRATION',
            message: `Registration number ${body.registrationNumber} is already registered.`,
            existingSubmission: existing,
          });
        }

        // Check for duplicate email
        const existingEmailSnapshot = await db.ref('join')
          .orderByChild('email')
          .equalTo(body.email)
          .once('value');

        if (existingEmailSnapshot.exists()) {
          const data = existingEmailSnapshot.val();
          const existing = Object.values(data)[0];
          return res.status(400).json({
            error: 'DUPLICATE_EMAIL',
            message: `Email ${body.email} is already registered.`,
            existingSubmission: existing,
          });
        }

        const submissionData = {
          ...body,
          status: 'pending',
          submittedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        };

        const newSubmissionRef = db.ref('join').push();
        await newSubmissionRef.set(submissionData);

        return res.status(201).json({
          success: true,
          message: 'Join request submitted!',
          submission: { id: newSubmissionRef.key, ...submissionData },
        });
      } catch (error) {
        console.error('Submission error:', error);
        return res.status(500).json({ message: 'Failed to submit join request', error: error.message });
      }
    }

    // Get all submissions (admin only)
    if (method === 'GET' && path === '/submissions') {
      await requireAdmin(req);

      const submissionsSnapshot = await db.ref('join').once('value');
      const submissionsData = submissionsSnapshot.val() || {};
      try {
        fs.appendFileSync('server.log', `[${new Date().toISOString()}] 📊 Admin fetching join requests. Count: ${Object.keys(submissionsData).length}\n`);
        fs.appendFileSync('server.log', `[${new Date().toISOString()}] 📊 Data dump: ${JSON.stringify(submissionsData).substring(0, 200)}...\n`);
      } catch (e) { }

      const submissions = Object.keys(submissionsData).map(key => ({
        id: key,
        ...submissionsData[key],
      })).sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

      return res.json(submissions);
    }

    // Export all submissions (admin only)
    if (method === 'GET' && path === '/submissions/export') {
      await requireAdmin(req);

      const submissionsSnapshot = await db.ref('join').once('value');
      const submissionsData = submissionsSnapshot.val() || {};

      const submissions = Object.keys(submissionsData).map(key => ({
        id: key,
        ...submissionsData[key],
      })).sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

      // CSV format
      const csvContent = [
        ['Name', 'Email', 'Registration Number', 'Phone', 'WhatsApp', 'Course', 'Department', 'Section', 'Year', 'Batch', 'Status', 'GitHub', 'LinkedIn', 'Portfolio', 'Submitted At'],
        ...submissions.map(sub => [
          `"${(sub.name || '').replace(/"/g, '""')}"`,
          `"${(sub.email || '').replace(/"/g, '""')}"`,
          `"${(sub.registrationNumber || '').replace(/"/g, '""')}"`,
          `"${(sub.phone || '').replace(/"/g, '""')}"`,
          `"${(sub.whatsapp || '').replace(/"/g, '""')}"`,
          `"${(sub.course || '').replace(/"/g, '""')}"`,
          `"${(sub.department || '').replace(/"/g, '""')}"`,
          `"${(sub.section || '').replace(/"/g, '""')}"`,
          `"${(sub.year || '').replace(/"/g, '""')}"`,
          `"${(sub.batch || '').replace(/"/g, '""')}"`,
          `"${(sub.status || '').replace(/"/g, '""')}"`,
          `"${(sub.github || '').replace(/"/g, '""')}"`,
          `"${(sub.linkedin || '').replace(/"/g, '""')}"`,
          `"${(sub.portfolio || '').replace(/"/g, '""')}"`,
          `"${new Date(sub.submittedAt).toLocaleString()}"`
        ])
      ].map(row => row.join(',')).join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="join_requests.csv"`);
      return res.send(csvContent);
    }

    // Update submission status (admin only)
    if (method === 'PUT' && path.startsWith('/submissions/')) {
      await requireAdmin(req);
      const submissionId = path.split('/')[2];

      await db.ref(`join/${submissionId}`).update(body);
      const updatedSnapshot = await db.ref(`join/${submissionId}`).once('value');

      if (!updatedSnapshot.exists()) {
        return res.status(404).json({ message: 'Submission not found' });
      }

      return res.json({ id: submissionId, ...updatedSnapshot.val() });
    }

    // Delete submission (admin only)
    if (method === 'DELETE' && path.startsWith('/submissions/')) {
      await requireAdmin(req);
      const submissionId = path.split('/')[2];

      const snapshot = await db.ref(`join/${submissionId}`).once('value');
      if (!snapshot.exists()) {
        return res.status(404).json({ message: 'Submission not found' });
      }

      const submissionData = snapshot.val();
      await db.ref(`join/${submissionId}`).remove();

      return res.json({ message: 'Submission deleted successfully', submission: submissionData });
    }

    // ============================================
    // GALLERY ENDPOINTS
    // ============================================

    // Get all gallery items
    if (method === 'GET' && path === '/gallery') {
      const gallerySnapshot = await db.ref('gallery').once('value');
      const galleryData = gallerySnapshot.val() || {};

      const gallery = Object.keys(galleryData).map(key => ({
        id: key,
        ...galleryData[key],
      })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      return res.json(gallery);
    }

    // Create gallery item (admin only)
    if (method === 'POST' && path === '/gallery') {
      await requireAdmin(req);

      const galleryData = {
        ...body,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const newGalleryRef = db.ref('gallery').push();
      await newGalleryRef.set(galleryData);

      return res.status(201).json({ id: newGalleryRef.key, ...galleryData });
    }

    // Delete gallery item (admin only)
    if (method === 'DELETE' && path.startsWith('/gallery/')) {
      await requireAdmin(req);
      const galleryId = path.split('/')[2];

      await db.ref(`gallery/${galleryId}`).remove();
      return res.json({ message: 'Gallery item deleted' });
    }

    // ============================================
    // TESTIMONIALS ENDPOINTS
    // ============================================

    // Get all testimonials (admin)
    if (method === 'GET' && path === '/testimonials/all') {
      await requireAdmin(req);

      const testimonialsSnapshot = await db.ref('testimonials').once('value');
      const testimonialsData = testimonialsSnapshot.val() || {};

      const testimonials = Object.keys(testimonialsData).map(key => ({
        id: key,
        ...testimonialsData[key],
      })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      return res.json(testimonials);
    }

    // Get approved testimonials
    if (method === 'GET' && path === '/testimonials') {
      const testimonialsSnapshot = await db.ref('testimonials')
        .orderByChild('status')
        .equalTo('approved')
        .once('value');

      const testimonialsData = testimonialsSnapshot.val() || {};

      const testimonials = Object.keys(testimonialsData).map(key => ({
        id: key,
        ...testimonialsData[key],
      })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      return res.json(testimonials);
    }

    // Submit testimonial
    if (method === 'POST' && path === '/testimonials/submit') {
      const testimonialData = {
        ...body,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      const newTestimonialRef = db.ref('testimonials').push();
      await newTestimonialRef.set(testimonialData);

      return res.status(201).json({ message: 'Submitted for approval' });
    }

    // Update testimonial (admin only)
    if (method === 'PUT' && path.startsWith('/testimonials/')) {
      await requireAdmin(req);
      const testimonialId = path.split('/')[2];

      await db.ref(`testimonials/${testimonialId}`).update(body);
      const updatedSnapshot = await db.ref(`testimonials/${testimonialId}`).once('value');

      if (!updatedSnapshot.exists()) {
        return res.status(404).json({ message: 'Testimonial not found' });
      }

      return res.json({ id: testimonialId, ...updatedSnapshot.val() });
    }

    // Delete testimonial (admin only)
    if (method === 'DELETE' && path.startsWith('/testimonials/')) {
      await requireAdmin(req);
      const testimonialId = path.split('/')[2];

      await db.ref(`testimonials/${testimonialId}`).remove();
      return res.json({ message: 'Testimonial deleted' });
    }

    // ============================================
    // ABOUT ENDPOINT
    // ============================================

    // Get about data
    if (method === 'GET' && path === '/about') {
      const aboutSnapshot = await db.ref('about').once('value');
      let about = aboutSnapshot.val();

      if (!about) {
        about = {
          description: 'Bodh Script Club is a community of passionate developers and tech enthusiasts.',
          mission: 'To foster innovation and learning in technology',
          vision: 'Building the future, one line of code at a time',
          values: ['Innovation', 'Collaboration', 'Excellence'],
          achievements: [],
          stats: [],
        };
      }

      return res.json(about);
    }

    // Update about data (admin only)
    if (method === 'PUT' && path === '/about') {
      await requireAdmin(req);

      const aboutData = {
        ...body,
        updatedAt: new Date().toISOString(),
      };

      await db.ref('about').set(aboutData);
      return res.json(aboutData);
    }

    // ============================================
    // HEALTH CHECK
    // ============================================

    if (method === 'GET' && path === '/health') {
      return res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        database: 'Firebase Realtime Database',
        connected: true,
      });
    }

    // Not found
    return res.status(404).json({ message: 'Endpoint not found', method, path });

  } catch (error) {
    console.error('[API Error]', error);

    // Handle Firebase Auth errors
    const errorCode = error.code && typeof error.code === 'string' ? error.code : '';
    if (errorCode.startsWith('auth/')) {
      return res.status(401).json({ message: 'Authentication failed', error: error.message });
    }

    const statusCode = error.code && error.code >= 100 && error.code < 600 ? error.code : 500;
    const message = error.msg || error.message || 'Server error';
    return res.status(statusCode).json({ success: false, message });
  }
}
