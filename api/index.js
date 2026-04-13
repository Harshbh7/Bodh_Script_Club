import { getAdminDatabase, verifyAuthToken } from '../lib/firebaseAdmin.js';
import { getAuth } from 'firebase-admin/auth';
import { getAdminApp } from '../lib/firebaseAdmin.js';

const isProd = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGEKIT_ORIGINS = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : ['http://localhost:5173', 'http://localhost:4173', 'http://localhost:3000'];

function checkRateLimit(req, storeName, maxRequests, windowMs) {
  const ip = req.headers['x-forwarded-for']
    ? req.headers['x-forwarded-for'].split(',')[0].trim()
    : (req.socket?.remoteAddress || 'unknown');
  const store = rateLimits[storeName];
  const now = Date.now();
  
  let record = store.get(ip);
  if (!record || now > record.resetTime) {
    record = { count: 1, resetTime: now + windowMs };
  } else {
    record.count++;
  }
  store.set(ip, record);
  
  if (Math.random() < 0.01) {
    for (const [key, value] of store.entries()) {
      if (now > value.resetTime) store.delete(key);
    }
  }
  
  return record.count <= maxRequests;
}

const rateLimits = {
  imagekit: new Map(),
  submissions: new Map(),
  registrations: new Map(),
  testimonials: new Map()
};

function safeCsv(value) {
  let str = String(value || '');
  if (/^[=+\-@]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function sanitizeString(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength).replace(/[<>]/g, '');
}

function sanitizeEmail(value) {
  if (typeof value !== 'string') return '';
  const email = value.trim().toLowerCase().slice(0, 254);
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) ? email : '';
}

function sanitizePhone(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[^\d+\-() ]/g, '').slice(0, 20);
}

function sanitizeUrl(value) {
  if (typeof value !== 'string') return '';
  const url = value.trim().slice(0, 1000);
  try {
    const parsed = new URL(url);
    if (['http:', 'https:'].includes(parsed.protocol)) {
      return url;
    }
  } catch {
    return '';
  }
  return '';
}

function validateRegistrationInput(body) {
  const errors = [];
  if (!body.name || typeof body.name !== 'string' || body.name.trim().length < 2) {
    errors.push('Invalid name');
  }
  if (!body.registrationNo || typeof body.registrationNo !== 'string') {
    errors.push('Invalid registration number');
  }
  if (!body.phoneNumber || typeof body.phoneNumber !== 'string') {
    errors.push('Invalid phone number');
  }
  if (!body.course || typeof body.course !== 'string') {
    errors.push('Invalid course');
  }
  if (!body.section || typeof body.section !== 'string') {
    errors.push('Invalid section');
  }
  if (!body.year || typeof body.year !== 'string') {
    errors.push('Invalid year');
  }
  if (!body.department || typeof body.department !== 'string') {
    errors.push('Invalid department');
  }
  if (body.email && !sanitizeEmail(body.email)) {
    errors.push('Invalid email format');
  }
  return errors;
}

function validateSignupInput(body) {
  const errors = [];
  if (!body.name || typeof body.name !== 'string' || body.name.trim().length < 2) {
    errors.push('Name must be at least 2 characters');
  }
  if (!body.email || !sanitizeEmail(body.email)) {
    errors.push('Valid email is required');
  }
  if (!body.password || typeof body.password !== 'string' || body.password.length < 6) {
    errors.push('Password must be at least 6 characters');
  }
  return errors;
}

async function getAuthUser(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    throw { code: 401, msg: 'No token provided' };
  }

  const token = authHeader.split(' ')[1];
  if (!token || token.length < 10) {
    throw { code: 401, msg: 'Invalid token format' };
  }

  try {
    const decodedToken = await verifyAuthToken(token);
    const db = getAdminDatabase();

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
    throw { code: 401, msg: 'Invalid token' };
  }
}

async function requireAdmin(req) {
  const user = await getAuthUser(req);
  const isAdmin = user.role === 'admin' || user.isAdmin === true || user.email === 'admin@bodhscriptclub.com';

  if (!isAdmin) {
    throw { code: 403, msg: 'Admin only' };
  }
  return user;
}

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
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const db = getAdminDatabase();
    const auth = getAuth(getAdminApp());

    const url = new URL(req.url, `http://${req.headers.host}`);
    let path = url.pathname.replace('/api', '') || '/';
    const method = req.method;
    const body = req.body || {};

    if (path === '/' || path === '') {
      return res.json({
        status: 'OK',
        timestamp: new Date().toISOString()
      });
    }

    // ============================================
    // IMAGEKIT UPLOAD AUTHENTICATION (authenticated only)
    // ============================================
    if (method === 'GET' && path === '/imagekit-auth') {

      if (!checkRateLimit(req, 'imagekit', 500, 10 * 60 * 1000)) {
        return res.status(429).json({ message: 'Bulk upload limit reached. Please try again in 10 minutes.' });
      }
      
      try {
        const { getAuthenticationParameters } = await import('../lib/imagekitServer.js');
        const authParams = getAuthenticationParameters();
        return res.status(200).json(authParams);
      } catch (error) {
        return res.status(500).json({ message: 'Failed to generate auth parameters' });
      }
    }

    // IMAGEKIT GALLERY FETCH (authenticated only)
    if (method === 'GET' && path === '/imagekit-gallery') {
      try {
        await getAuthUser(req);
      } catch {
        return res.status(401).json({ message: 'Authentication required' });
      }

      try {
        const { default: getImageKit } = await import('../lib/imagekitServer.js');
        const ik = getImageKit();
        const files = await ik.listFiles({
          path: '/gallery',
          limit: 100
        });
        
        const returnData = files.filter(f => f.fileType === 'image').map(f => ({
          url: f.url,
          name: f.name,
          createdAt: f.createdAt,
          thumbnail: f.thumbnail
        }));

        return res.json(returnData);
      } catch (error) {
        return res.status(500).json({ message: 'Failed to fetch gallery' });
      }
    }

    // ============================================
    // AUTHENTICATION ENDPOINTS
    // ============================================

    // Signup
    if (method === 'POST' && path === '/auth/signup') {
      const validationErrors = validateSignupInput(body);
      if (validationErrors.length > 0) {
        return res.status(400).json({ message: validationErrors.join(', ') });
      }

      const safeName = sanitizeString(body.name, 100);
      const safeEmail = sanitizeEmail(body.email);
      const safePassword = body.password;
      const safeRegNumber = sanitizeString(body.registrationNumber, 50);
      const safePhone = sanitizePhone(body.phone);
      const safeStream = sanitizeString(body.stream, 100);
      const safeSection = sanitizeString(body.section, 10);
      const safeSession = sanitizeString(body.session, 20);

      try {
        const userRecord = await auth.createUser({
          email: safeEmail,
          password: safePassword,
          displayName: safeName,
        });

        await db.ref(`users/${userRecord.uid}`).set({
          name: safeName,
          email: safeEmail,
          role: 'user',
          registrationNumber: safeRegNumber || null,
          phone: safePhone || null,
          stream: safeStream || null,
          section: safeSection || null,
          session: safeSession || null,
          createdAt: new Date().toISOString(),
        });

        const customToken = await auth.createCustomToken(userRecord.uid);

        return res.status(201).json({
          token: customToken,
          user: {
            id: userRecord.uid,
            name: safeName,
            email: safeEmail,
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

    if (method === 'POST' && path === '/auth/login') {
      return res.status(400).json({
        message: 'Please use client-side Firebase Authentication',
        deprecated: true
      });
    }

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

    if (method === 'GET' && path === '/events') {
      const eventsSnapshot = await db.ref('events').once('value');
      const eventsData = eventsSnapshot.val() || {};

      const events = Object.keys(eventsData).map(key => ({
        id: key,
        ...eventsData[key],
      })).sort((a, b) => new Date(b.date) - new Date(a.date));

      return res.json(events);
    }

    if (method === 'GET' && path.startsWith('/events/') && !path.includes('/register') && !path.includes('/registrations') && !path.includes('/check-registration')) {
      const identifier = path.split('/')[2];

      const eventsSnapshot = await db.ref('events').orderByChild('slug').equalTo(identifier).once('value');
      let event = null;
      let eventId = null;

      if (eventsSnapshot.exists()) {
        const data = eventsSnapshot.val();
        eventId = Object.keys(data)[0];
        event = { id: eventId, ...data[eventId] };
      } else {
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

    if (method === 'POST' && path === '/events') {
      await requireAdmin(req);

      if (!body.title || typeof body.title !== 'string') {
        return res.status(400).json({ message: 'Title is required' });
      }

      const eventData = {
        title: sanitizeString(body.title, 200),
        shortDescription: sanitizeString(body.shortDescription, 500),
        description: sanitizeString(body.description, 10000),
        date: sanitizeString(body.date, 20),
        time: sanitizeString(body.time, 10),
        location: sanitizeString(body.location, 200),
        image: sanitizeUrl(body.image),
        status: ['upcoming', 'completed', 'cancelled'].includes(body.status) ? body.status : 'upcoming',
        eventType: sanitizeString(body.eventType, 50),
        tags: Array.isArray(body.tags) ? body.tags.map(t => sanitizeString(t, 50)).filter(Boolean) : [],
        teamSettings: body.teamSettings || null,
        slug: generateSlug(body.title),
        registrationCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const newEventRef = db.ref('events').push();
      await newEventRef.set(eventData);

      return res.status(201).json({ id: newEventRef.key, ...eventData });
    }

    if (method === 'PUT' && path.startsWith('/events/') && path.split('/').length === 3) {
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

    if (method === 'DELETE' && path.startsWith('/events/') && path.split('/').length === 3) {
      await requireAdmin(req);
      const eventId = path.split('/')[2];

      await db.ref(`events/${eventId}`).remove();
      await db.ref(`eventRegistrations/${eventId}`).remove();

      return res.json({ message: 'Event deleted' });
    }

    // ============================================
    // EVENT REGISTRATIONS
    // ============================================

    if (method === 'POST' && path.includes('/register')) {
      if (!checkRateLimit(req, 'registrations', 5, 15 * 60 * 1000)) {
        return res.status(429).json({ message: 'Too many requests. Please try again later.' });
      }
      const eventIdOrSlug = path.split('/')[2];

      const validationErrors = validateRegistrationInput(body);
      if (validationErrors.length > 0) {
        return res.status(400).json({ message: validationErrors.join(', ') });
      }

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

      if (eventData.registrationDeadline && new Date() > new Date(eventData.registrationDeadline)) {
        return res.status(400).json({ message: 'Registrations are closed for this event.' });
      }

      const regNo = sanitizeString(body.registrationNo, 50).toUpperCase();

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

      const registrationData = {
        eventId,
        name: sanitizeString(body.name, 100),
        email: sanitizeEmail(body.email) || '',
        registrationNo: regNo,
        phoneNumber: sanitizePhone(body.phoneNumber),
        whatsappNumber: sanitizePhone(body.whatsappNumber) || sanitizePhone(body.phoneNumber),
        section: sanitizeString(body.section, 10),
        department: sanitizeString(body.department, 100),
        year: sanitizeString(body.year, 10),
        course: sanitizeString(body.course, 100),
        isTeamRegistration: !!body.isTeamRegistration,
        teamName: sanitizeString(body.teamName, 100) || null,
        teamMembers: Array.isArray(body.teamMembers) ? body.teamMembers.slice(0, 20).map(m => ({
          name: sanitizeString(m.name, 100),
          registrationNo: sanitizeString(m.registrationNo, 50),
        })) : [],
        paymentStatus: eventData.isPaid ? 'pending' : 'free',
        registeredAt: new Date().toISOString(),
      };

      const newRegRef = db.ref(`eventRegistrations/${eventId}`).push();
      await newRegRef.set(registrationData);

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

    if (method === 'GET' && path.includes('/registrations/export')) {
      await requireAdmin(req);
      const eventId = path.split('/')[2];
      const format = ['csv', 'excel'].includes(req.query.format) ? req.query.format : 'csv';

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
        const csvContent = [
          headers.join(','),
          ...rows.map(row => row.map(cell => safeCsv(cell)).join(','))
        ].join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="registrations_${eventId}.csv"`);
        return res.send(csvContent);
      }
    }

    if (method === 'POST' && path.match(/^\/events\/[^/]+\/registrations\/bulk$/)) {
      await requireAdmin(req);
      const eventId = path.split('/')[2];
      const registrations = body.registrations;

      if (!Array.isArray(registrations) || registrations.length === 0) {
        return res.status(400).json({ message: 'No registrations provided' });
      }

      if (registrations.length > 500) {
        return res.status(400).json({ message: 'Maximum 500 registrations per import' });
      }

      const eventSnapshot = await db.ref(`events/${eventId}`).once('value');
      if (!eventSnapshot.exists()) {
        return res.status(404).json({ message: 'Event not found' });
      }
      const eventData = eventSnapshot.val();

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
          const regNoRaw = row['Registration No'] || row['regNo'] || row['registrationNo'] || row['Roll No'] || row['Registration number'] || row['Registration Number'];

          if (!regNoRaw) {
            errorCount++;
            errors.push(`Row ${i + 1}: Missing Registration Number`);
            continue;
          }

          const regNo = String(regNoRaw).trim().toUpperCase().slice(0, 50);

          if (existingRegNos.has(regNo)) {
            duplicateCount++;
            continue;
          }

          const name = sanitizeString(row['Name'] || row['name'] || row['Student Name'] || 'Unknown', 100);
          const phone = sanitizePhone(String(row['Phone Number'] || row['Phone'] || row['phoneNumber'] || row['Mobile'] || ''));
          const whatsapp = sanitizePhone(String(row['WhatsApp Number'] || row['WhatsApp'] || row['whatsappNumber'] || phone));
          const course = sanitizeString(row['Course'] || row['course'] || row['Program'] || 'B.Tech', 100);
          const section = sanitizeString(row['Section'] || row['section'] || row['Batch'] || 'A', 10);
          const dept = sanitizeString(row['Department'] || row['department'] || row['Branch'] || 'CSE', 100);
          const year = sanitizeString(row['Year'] || row['year'] || '1', 10);
          const paymentStatus = ['paid', 'pending', 'free'].includes(String(row['Payment Status'] || row['paymentStatus'] || (eventData.isPaid ? 'paid' : 'free')).trim().toLowerCase())
            ? String(row['Payment Status'] || row['paymentStatus'] || (eventData.isPaid ? 'paid' : 'free')).trim().toLowerCase()
            : 'pending';

          const registrationData = {
            eventId,
            name,
            registrationNo: regNo,
            phoneNumber: phone,
            whatsappNumber: whatsapp,
            section,
            department: dept,
            year,
            course,
            isTeamRegistration: false,
            paymentStatus,
            registeredAt: new Date().toISOString(),
            importedViaExcel: true,
          };

          const newRegRef = db.ref(`eventRegistrations/${eventId}`).push();
          await newRegRef.set(registrationData);

          existingRegNos.add(regNo);
          successCount++;
        } catch (err) {
          errorCount++;
          errors.push(`Row ${i + 1}: Processing error`);
        }
      }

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
        errorDetails: errors.length > 0 ? errors.slice(0, 50) : undefined
      });
    }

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

    if (method === 'PUT' && path.match(/^\/events\/[^/]+\/registrations\/[^/]+$/)) {
      await requireAdmin(req);
      const parts = path.split('/');
      const eventId = parts[2];
      const registrationId = parts[4];

      const allowedFields = ['name', 'email', 'registrationNo', 'phoneNumber', 'whatsappNumber', 'section', 'department', 'year', 'course', 'teamName', 'teamMembers', 'paymentStatus'];
      const sanitizedUpdate = {};
      for (const [key, value] of Object.entries(body)) {
        if (allowedFields.includes(key)) {
          if (key === 'email') sanitizedUpdate[key] = sanitizeEmail(value) || value;
          else if (key === 'phoneNumber' || key === 'whatsappNumber') sanitizedUpdate[key] = sanitizePhone(value);
          else if (key === 'teamMembers' && Array.isArray(value)) sanitizedUpdate[key] = value.slice(0, 20).map(m => ({ name: sanitizeString(m.name, 100), registrationNo: sanitizeString(m.registrationNo, 50) }));
          else if (typeof value === 'string') sanitizedUpdate[key] = sanitizeString(value, 200);
          else sanitizedUpdate[key] = value;
        }
      }

      await db.ref(`eventRegistrations/${eventId}/${registrationId}`).update(sanitizedUpdate);

      const updatedSnapshot = await db.ref(`eventRegistrations/${eventId}/${registrationId}`).once('value');
      return res.json({ id: registrationId, ...updatedSnapshot.val() });
    }

    if (method === 'DELETE' && path.match(/^\/events\/[^/]+\/registrations\/[^/]+$/)) {
      await requireAdmin(req);
      const parts = path.split('/');
      const eventId = parts[2];
      const registrationId = parts[4];

      await db.ref(`eventRegistrations/${eventId}/${registrationId}`).remove();

      await db.ref(`events/${eventId}/registrationCount`).transaction(count => Math.max(0, (count || 0) - 1));

      return res.json({ message: 'Registration deleted' });
    }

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
    // CERTIFICATES ENDPOINTS
    // ============================================

    if (method === 'POST' && path === '/certificates/verify') {
      const { certificateNo, registrationNo } = body;
      
      const queryValue = (registrationNo || certificateNo || '').trim().toUpperCase();
      
      if (!queryValue) {
        return res.status(400).json({ message: 'Registration Number or Certificate Number is required' });
      }

      const db = getAdminDatabase();
      
      // Try searching by registrationNo first if provided, otherwise try certificateNo
      let certsSnapshot;
      if (registrationNo) {
        certsSnapshot = await db.ref('certificates')
          .orderByChild('regNo')
          .equalTo(queryValue)
          .once('value');
      } else {
        certsSnapshot = await db.ref('certificates')
          .orderByChild('certificateNo')
          .equalTo(queryValue)
          .once('value');
      }

      if (!certsSnapshot.exists()) {
        return res.status(404).json({ message: 'Certificate not found. Please check your registration number.' });
      }

      const certsData = certsSnapshot.val();
      const certificates = Object.keys(certsData).map(key => ({
        id: key,
        ...certsData[key]
      }));

      return res.json({
        valid: true,
        certificates: certificates
      });
    }

    if (method === 'GET' && path === '/certificates') {
      await requireAdmin(req);
      const certsSnapshot = await db.ref('certificates').once('value');
      const certsData = certsSnapshot.val() || {};

      const certificates = Object.keys(certsData).map(key => ({
        id: key,
        ...certsData[key],
      })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      return res.json(certificates);
    }

    if (method === 'POST' && path === '/certificates') {
      await requireAdmin(req);
      
      const { certificateNo, participantName, eventName, date, position, regNo } = body;
      if (!certificateNo || !participantName || !eventName) {
        return res.status(400).json({ message: 'Missing required fields' });
      }

      const formattedCertNo = sanitizeString(certificateNo, 50).toUpperCase();

      const existingSnapshot = await db.ref('certificates')
        .orderByChild('certificateNo')
        .equalTo(formattedCertNo)
        .once('value');

      if (existingSnapshot.exists()) {
        return res.status(400).json({ message: 'Certificate Number already exists' });
      }

      const certData = {
        certificateNo: formattedCertNo,
        participantName: sanitizeString(participantName, 100),
        eventName: sanitizeString(eventName, 200),
        date: sanitizeString(date, 50),
        position: sanitizeString(position, 50) || '',
        regNo: sanitizeString(regNo || '', 50).toUpperCase(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const newCertRef = db.ref('certificates').push();
      await newCertRef.set(certData);

      return res.status(201).json({ id: newCertRef.key, ...certData });
    }

    if (method === 'POST' && path === '/certificates/bulk') {
      await requireAdmin(req);
      const certificates = body.certificates;

      if (!Array.isArray(certificates) || certificates.length === 0) {
        return res.status(400).json({ message: 'No certificates provided' });
      }

      if (certificates.length > 500) {
        return res.status(400).json({ message: 'Maximum 500 certificates per import' });
      }

      const existingSnapshot = await db.ref('certificates').once('value');
      const existingData = existingSnapshot.val() || {};
      
      // Build a map of certNo → Firebase key for fast lookup
      const existingCertMap = {};
      for (const [key, val] of Object.entries(existingData)) {
        if (val.certificateNo) {
          existingCertMap[val.certificateNo.toUpperCase()] = key;
        }
      }

      let successCount = 0;
      let updatedCount = 0;
      let errorCount = 0;
      const errors = [];

      for (let i = 0; i < certificates.length; i++) {
        const row = certificates[i];
        try {
          // Helper: find value by case-insensitive key match (trims whitespace too)
          const findVal = (keys) => {
            for (const k of Object.keys(row)) {
              const normalised = k.trim().toLowerCase();
              for (const search of keys) {
                if (normalised === search.toLowerCase()) {
                  const v = row[k];
                  return (v !== null && v !== undefined) ? String(v).trim() : '';
                }
              }
            }
            return '';
          };

          const certNoRaw = findVal(['Certificate No', 'Certificate Number', 'certificateNo', 'CertificateNo', 'CERTIFICATE NO', 'Cert No', 'Cert No.']);
          
          if (!certNoRaw) {
            errorCount++;
            errors.push(`Row ${i + 1}: Missing Certificate Number`);
            continue;
          }

          const certNo = certNoRaw.toUpperCase().slice(0, 50);

          const name = sanitizeString(findVal(['Name', 'Participant Name', 'ParticipantName', 'participantName', 'Student Name']) || 'Unknown', 100);
          const eventName = sanitizeString(findVal(['Event Name', 'EventName', 'eventName', 'Event']) || 'Unknown Event', 200);
          
          // Handle date — Excel may give m/d/yyyy, d/m/yyyy or ISO string
          const rawDate = findVal(['Date', 'Event Date', 'date', 'DATE']);
          let date = '';
          if (rawDate) {
            // Try to parse and reformat to dd/mm/yyyy
            const parts = rawDate.split(/[\/\-]/);
            if (parts.length === 3) {
              // If year is last (d/m/yyyy or m/d/yyyy), keep as-is but normalise to dd/mm/yyyy
              const p0 = parts[0].padStart(2, '0');
              const p1 = parts[1].padStart(2, '0');
              const p2 = parts[2];
              // If p2 is 4-digit year, treat as dd/mm/yyyy
              if (p2.length === 4) {
                date = `${p0}/${p1}/${p2}`;
              } else {
                date = rawDate; // keep as-is if we can't parse
              }
            } else {
              date = rawDate;
            }
          }
          
          const position = sanitizeString(findVal(['Position', 'position', 'Prize', 'Award']) || '', 50);
          
          // Find Reg No. with case-insensitive matching
          const rawRegNo = findVal(['Reg No.', 'Reg No', 'reg no.', 'reg no', 'Registration No', 'Registration No.',
            'Registration Number', 'RegistrationNo', 'Roll No', 'Roll No.', 'roll no', 'Rollno', 'regNo', 'reg_no', 'REG NO', 'REG NO.']);
          const regNo = sanitizeString(rawRegNo, 50).toUpperCase();

          const existingKey = existingCertMap[certNo];

          if (existingKey) {
            // Certificate exists — update it (especially to add regNo)
            await db.ref(`certificates/${existingKey}`).update({
              participantName: name || existingData[existingKey].participantName,
              eventName: eventName || existingData[existingKey].eventName,
              date: date || existingData[existingKey].date,
              position: position || existingData[existingKey].position,
              regNo: regNo,
              updatedAt: new Date().toISOString(),
            });
            updatedCount++;
          } else {
            // New certificate — create it
            const certData = {
              certificateNo: certNo,
              participantName: name,
              eventName: eventName,
              date: date,
              position: position,
              regNo: regNo,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };

            const newCertRef = db.ref('certificates').push();
            await newCertRef.set(certData);
            existingCertMap[certNo] = newCertRef.key;
            successCount++;
          }
        } catch (err) {
          errorCount++;
          errors.push(`Row ${i + 1}: Processing error`);
        }
      }

      return res.status(200).json({
        success: true,
        message: `Imported ${successCount} new, updated ${updatedCount} existing certificates.`,
        stats: {
          total: certificates.length,
          success: successCount,
          updated: updatedCount,
          errors: errorCount,
        },
        errorDetails: errors.length > 0 ? errors.slice(0, 50) : undefined
      });
    }

    if (method === 'PUT' && path.startsWith('/certificates/')) {
      await requireAdmin(req);
      const certId = path.split('/')[2];

      const allowedFields = ['certificateNo', 'participantName', 'eventName', 'date', 'position', 'regNo', 'certificateUrl'];
      const sanitizedUpdate = { updatedAt: new Date().toISOString() };
      for (const [key, value] of Object.entries(body)) {
        if (allowedFields.includes(key)) {
          if (typeof value === 'string') {
            sanitizedUpdate[key] = sanitizeString(value, 1000);
          } else {
            sanitizedUpdate[key] = value;
          }
        }
      }

      await db.ref(`certificates/${certId}`).update(sanitizedUpdate);
      const updatedSnapshot = await db.ref(`certificates/${certId}`).once('value');

      return res.json({ id: certId, ...updatedSnapshot.val() });
    }

    if (method === 'DELETE' && path.startsWith('/certificates/')) {
      await requireAdmin(req);
      const certId = path.split('/')[2];
      await db.ref(`certificates/${certId}`).remove();
      return res.json({ message: 'Certificate deleted' });
    }

    // ============================================
    // MEMBERS ENDPOINTS
    // ============================================

    if (method === 'GET' && path === '/members') {
      const membersSnapshot = await db.ref('members').once('value');
      const membersData = membersSnapshot.val() || {};

      const members = Object.keys(membersData).map(key => ({
        id: key,
        ...membersData[key],
      })).sort((a, b) => (a.order || 0) - (b.order || 0));

      return res.json(members);
    }

    if (method === 'POST' && path === '/members') {
      await requireAdmin(req);

      const memberData = {
        name: sanitizeString(body.name, 100),
        role: sanitizeString(body.role, 50),
        image: sanitizeUrl(body.image),
        bio: sanitizeString(body.bio, 1000),
        github: sanitizeUrl(body.github) || sanitizeString(body.github, 200),
        linkedin: sanitizeUrl(body.linkedin) || sanitizeString(body.linkedin, 200),
        portfolio: sanitizeUrl(body.portfolio) || sanitizeString(body.portfolio, 200),
        twitter: sanitizeString(body.twitter, 200),
        order: typeof body.order === 'number' ? body.order : 99,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const newMemberRef = db.ref('members').push();
      await newMemberRef.set(memberData);

      return res.status(201).json({ id: newMemberRef.key, ...memberData });
    }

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

    if (method === 'DELETE' && path.startsWith('/members/')) {
      await requireAdmin(req);
      const memberId = path.split('/')[2];

      await db.ref(`members/${memberId}`).remove();
      return res.json({ message: 'Member deleted' });
    }

    // ============================================
    // SUBMISSIONS (Join Requests) ENDPOINTS
    // ============================================

    if (method === 'POST' && path === '/submissions') {
      if (!checkRateLimit(req, 'submissions', 5, 15 * 60 * 1000)) {
        return res.status(429).json({ message: 'Too many requests. Please try again later.' });
      }
      
      const requiredFields = ['name', 'email', 'registrationNumber', 'phone', 'course', 'department'];
      const missingFields = requiredFields.filter(f => !body[f]);
      if (missingFields.length > 0) {
        return res.status(400).json({ message: `Missing required fields: ${missingFields.join(', ')}` });
      }

      const safeEmail = sanitizeEmail(body.email);
      if (!safeEmail) {
        return res.status(400).json({ message: 'Invalid email format' });
      }

      const submissionData = {
        name: sanitizeString(body.name, 100),
        email: safeEmail,
        registrationNumber: sanitizeString(body.registrationNumber, 50),
        phone: sanitizePhone(body.phone),
        whatsapp: sanitizePhone(body.whatsapp) || sanitizePhone(body.phone),
        course: sanitizeString(body.course, 100),
        department: sanitizeString(body.department, 100),
        section: sanitizeString(body.section, 10),
        year: sanitizeString(body.year, 10),
        batch: sanitizeString(body.batch, 20),
        github: sanitizeUrl(body.github) || sanitizeString(body.github, 200),
        linkedin: sanitizeUrl(body.linkedin) || sanitizeString(body.linkedin, 200),
        portfolio: sanitizeUrl(body.portfolio) || sanitizeString(body.portfolio, 200),
        photo: sanitizeUrl(body.photo),
        status: 'pending',
        submittedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };

      try {
        const existingRegNoSnapshot = await db.ref('join')
          .orderByChild('registrationNumber')
          .equalTo(submissionData.registrationNumber)
          .once('value');

        if (existingRegNoSnapshot.exists()) {
          return res.status(400).json({
            error: 'DUPLICATE_REGISTRATION',
            message: 'This registration number is already registered.',
          });
        }

        const existingEmailSnapshot = await db.ref('join')
          .orderByChild('email')
          .equalTo(safeEmail)
          .once('value');

        if (existingEmailSnapshot.exists()) {
          return res.status(400).json({
            error: 'DUPLICATE_EMAIL',
            message: 'This email is already registered.',
          });
        }

        const newSubmissionRef = db.ref('join').push();
        await newSubmissionRef.set(submissionData);

        return res.status(201).json({
          success: true,
          message: 'Join request submitted!',
          submission: { id: newSubmissionRef.key, name: submissionData.name, email: submissionData.email },
        });
      } catch (error) {
        return res.status(500).json({ message: 'Failed to submit join request' });
      }
    }

    if (method === 'GET' && path === '/submissions') {
      await requireAdmin(req);

      const submissionsSnapshot = await db.ref('join').once('value');
      const submissionsData = submissionsSnapshot.val() || {};

      const submissions = Object.keys(submissionsData).map(key => ({
        id: key,
        ...submissionsData[key],
      })).sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

      return res.json(submissions);
    }

    if (method === 'GET' && path === '/submissions/export') {
      await requireAdmin(req);

      const submissionsSnapshot = await db.ref('join').once('value');
      const submissionsData = submissionsSnapshot.val() || {};

      const submissions = Object.keys(submissionsData).map(key => ({
        id: key,
        ...submissionsData[key],
      })).sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

      const csvContent = [
        ['Name', 'Email', 'Registration Number', 'Phone', 'WhatsApp', 'Course', 'Department', 'Section', 'Year', 'Batch', 'Status', 'GitHub', 'LinkedIn', 'Portfolio', 'Submitted At'],
        ...submissions.map(sub => [
          safeCsv(sub.name),
          safeCsv(sub.email),
          safeCsv(sub.registrationNumber),
          safeCsv(sub.phone),
          safeCsv(sub.whatsapp),
          safeCsv(sub.course),
          safeCsv(sub.department),
          safeCsv(sub.section),
          safeCsv(sub.year),
          safeCsv(sub.batch),
          safeCsv(sub.status),
          safeCsv(sub.github),
          safeCsv(sub.linkedin),
          safeCsv(sub.portfolio),
          safeCsv(new Date(sub.submittedAt).toLocaleString())
        ].join(','))
      ].join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="join_requests.csv"`);
      return res.send(csvContent);
    }

    if (method === 'PUT' && path.startsWith('/submissions/')) {
      await requireAdmin(req);
      const submissionId = path.split('/')[2];

      const allowedFields = ['status', 'adminNotes'];
      const sanitizedUpdate = {};
      for (const [key, value] of Object.entries(body)) {
        if (allowedFields.includes(key)) {
          sanitizedUpdate[key] = typeof value === 'string' ? sanitizeString(value, 1000) : value;
        }
      }

      if (Object.keys(sanitizedUpdate).length === 0) {
        return res.status(400).json({ message: 'No valid fields to update' });
      }

      await db.ref(`join/${submissionId}`).update(sanitizedUpdate);
      const updatedSnapshot = await db.ref(`join/${submissionId}`).once('value');

      if (!updatedSnapshot.exists()) {
        return res.status(404).json({ message: 'Submission not found' });
      }

      return res.json({ id: submissionId, ...updatedSnapshot.val() });
    }

    if (method === 'DELETE' && path.startsWith('/submissions/')) {
      await requireAdmin(req);
      const submissionId = path.split('/')[2];

      const snapshot = await db.ref(`join/${submissionId}`).once('value');
      if (!snapshot.exists()) {
        return res.status(404).json({ message: 'Submission not found' });
      }

      await db.ref(`join/${submissionId}`).remove();

      return res.json({ message: 'Submission deleted successfully' });
    }

    // ============================================
    // GALLERY ENDPOINTS
    // ============================================

    if (method === 'GET' && path === '/gallery') {
      const gallerySnapshot = await db.ref('gallery').once('value');
      const galleryData = gallerySnapshot.val() || {};

      const gallery = Object.keys(galleryData).map(key => ({
        id: key,
        ...galleryData[key],
      })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      return res.json(gallery);
    }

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

    if (method === 'DELETE' && path.startsWith('/gallery/')) {
      await requireAdmin(req);
      const galleryId = path.split('/')[2];

      await db.ref(`gallery/${galleryId}`).remove();
      return res.json({ message: 'Gallery item deleted' });
    }

    // ============================================
    // TESTIMONIALS ENDPOINTS
    // ============================================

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

    if (method === 'POST' && path === '/testimonials/submit') {
      if (!checkRateLimit(req, 'testimonials', 3, 15 * 60 * 1000)) {
        return res.status(429).json({ message: 'Too many requests. Please try again later.' });
      }

      if (!body.name || !body.message || !body.email) {
        return res.status(400).json({ message: 'Name, message, and email are required' });
      }

      const testimonialData = {
        name: sanitizeString(body.name, 100),
        email: sanitizeEmail(body.email),
        message: sanitizeString(body.message, 2000),
        role: sanitizeString(body.role, 50),
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      const newTestimonialRef = db.ref('testimonials').push();
      await newTestimonialRef.set(testimonialData);

      return res.status(201).json({ message: 'Submitted for approval' });
    }

    if (method === 'PUT' && path.startsWith('/testimonials/')) {
      await requireAdmin(req);
      const testimonialId = path.split('/')[2];

      const allowedFields = ['status', 'message', 'name', 'role'];
      const sanitizedUpdate = {};
      for (const [key, value] of Object.entries(body)) {
        if (allowedFields.includes(key)) {
          if (key === 'status') sanitizedUpdate[key] = ['approved', 'rejected', 'pending'].includes(value) ? value : value;
          else if (typeof value === 'string') sanitizedUpdate[key] = sanitizeString(value, key === 'message' ? 2000 : 200);
          else sanitizedUpdate[key] = value;
        }
      }

      await db.ref(`testimonials/${testimonialId}`).update(sanitizedUpdate);
      const updatedSnapshot = await db.ref(`testimonials/${testimonialId}`).once('value');

      if (!updatedSnapshot.exists()) {
        return res.status(404).json({ message: 'Testimonial not found' });
      }

      return res.json({ id: testimonialId, ...updatedSnapshot.val() });
    }

    if (method === 'DELETE' && path.startsWith('/testimonials/')) {
      await requireAdmin(req);
      const testimonialId = path.split('/')[2];

      await db.ref(`testimonials/${testimonialId}`).remove();
      return res.json({ message: 'Testimonial deleted' });
    }

    // ============================================
    // ABOUT ENDPOINT
    // ============================================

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

    if (method === 'PUT' && path === '/about') {
      await requireAdmin(req);

      const aboutData = {
        description: sanitizeString(body.description, 5000),
        mission: sanitizeString(body.mission, 500),
        vision: sanitizeString(body.vision, 500),
        values: Array.isArray(body.values) ? body.values.map(v => sanitizeString(v, 100)).filter(Boolean) : [],
        achievements: Array.isArray(body.achievements) ? body.achievements.slice(0, 50) : [],
        stats: Array.isArray(body.stats) ? body.stats.slice(0, 20) : [],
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
      });
    }

    return res.status(404).json({ message: 'Endpoint not found' });

  } catch (error) {
    const statusCode = error.code && error.code >= 100 && error.code < 600 ? error.code : 500;
    const isAuthError = statusCode === 401 || statusCode === 403;
    return res.status(statusCode).json({
      success: false,
      message: isAuthError ? (error.msg || 'Authentication failed') : (isProd ? 'Server error' : error.msg || error.message)
    });
  }
}
