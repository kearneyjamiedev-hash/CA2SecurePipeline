
/*
 * Meridian Expenses — staff expense portal (Express edition).
 *
 * *** INTENTIONALLY VULNERABLE. TEACHING ARTEFACT. ***
 * Issued for CCT PGDip Cybersecurity, Secure Programming and Scripting, CA1.
 * Do not deploy. Do not expose beyond localhost. Contains no real data.
 *
 * There are more than six distinct, independently exploitable defects across
 * this file and its views. They are not marked.
 */

/* imports

this section is where the imports are handled

*/
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const path = require('path');
const Database = require('better-sqlite3');
const databasePath = process.env.APP_DB || path.join(__dirname, 'expenses.db');

// specifically imports the apps verify password function from the passwords.js file
const { verifyPassword } = require('./passwords');
const app = express();

// opens the database, creatse if it doesn't exist
const db = new Database(databasePath);

// retrieve JWT secret from an environment variable rather than in the source code
const JWT_SECRET = process.env.JWT_SECRET;

// this will stop the application if the secret doesn't match the length
if (!JWT_SECRET || Buffer.byteLength(JWT_SECRET, 'utf8') < 32) {
  throw new Error('Set JWT_SECRET to a random value of at least 32 bytes before starting.');
}

const JWT_ISSUER = 'meridian-expenses';
const JWT_AUDIENCE = 'meridian-expenses-users';
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
  maxAge: 60 * 60 * 1000
};

const RECEIPTS_DIR = path.resolve(__dirname, 'receipts');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

function currentUser(req) {
  const token = req.cookies.token;
  if (!token) return null;

  try {
    // run a check for signature, algorithm, issuer, audience and expiry.
    // https://github.com/auth0/node-jsonwebtoken
    const payload = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    });

    // Reject invalid tokens with no valid numeric user id
    if (!Number.isSafeInteger(payload.uid)) return null;

    // get up to date user information
    // this helps prevent an old JWT from retaining a role that has been removed
    // https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md
    const user = db.prepare(
      'SELECT id, username, name, role FROM users WHERE id = ?'
    ).get(payload.uid);

    if (!user) return null;

    // return the current user details from the database
    return user;

  } catch (error) {
    // reject invalid  tokens.
    return null;
  }
}

// check access is authenticated.
// uses this document https://expressjs.com/en/guide/writing-middleware/
function requireAuth(req, res, next) {
  // retrieve the authenticated user.
  req.user = currentUser(req);

  // Redirect if no valid session.
  if (!req.user) return res.redirect('/login');

  next();
}

// check for authentication / role
// notes https://expressjs.com/en/4x/guide/routing/
function requireRole(...roles) {
  return (req, res, next) => {
    // gets current user
    req.user = currentUser(req);

    // require uathorisation for request
    if (!req.user) {
      return res.status(401).send('Authentication required');
    }

    // reject users without correct role
    if (!roles.includes(req.user.role)) {
      return res.status(403).send('Forbidden');
    }

    // authorise and then allow request
    next();
  };
}

// check whether a user owns a claim or has administrator access.
// https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/IDOR
function canViewClaim(user, claim) {
  return user.role === 'admin' || claim.user_id === user.id;
}

app.get('/', requireAuth, (req, res) => {
  // use a parameterised query to retrieve the current user's claims
  // and the ? placeholder separates the user ID from the SQL structure
  //https://www.w3schools.com/sql/sql_parameterized_queries.asp
  const rows = db.prepare(
    'SELECT * FROM claims WHERE user_id = ? ORDER BY id DESC'
  ).all(req.user.id);

  // render authenticated users claims
  res.render('index', { claims: rows, user: req.user });
});

app.get('/login', (req, res) => res.render('login', { error: req.query.e || null }));

app.post('/login', async (req, res, next) => {
  try {
    // validate the submitted username and password types
    // only accept strings before querying the database
    let username = req.body.username;
    let password = req.body.password;

    if (typeof username !== 'string') {
      username = '';
    }

    if (typeof password !== 'string') {
      password = '';
    }

    username = username.trim();

    // retrieve the stored password hash using a bound SQL parameter
    const user = db.prepare(
      'SELECT id, password FROM users WHERE username = ?'
    ).get(username);

    // check the password against the stored scrypt hash
    let validPassword = false;

    if (user) {
      validPassword = await verifyPassword(password, user.password);
    }

    // return the same message for an unknown username
    // and an incorrect password
    // https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
    if (!validPassword) {
      return res.redirect('/login?e=' +
        encodeURIComponent('Invalid username or password.'));
    }

    // generate a signed JWT containing the authenticated user ID.
    // The token expires after one hour and includes the expected
    // algorithm, issuer and audience.
    // Reference: https://github.com/auth0/node-jsonwebtoken
    const token = jwt.sign(
      { uid: user.id },
      JWT_SECRET,
      {
        algorithm: 'HS256',
        expiresIn: '1h',
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE
      }
    );

    // store the JWT using the configured cookie protections.
    res.cookie('token', token, COOKIE_OPTIONS);
    res.redirect('/');

  } catch (error) {
    // express 4 requires rejected asynchronous operations
    // to be forwarded to error handling middleware.
    // https://expressjs.com/en/4x/guide/error-handling/
    next(error);
  }
});

app.get('/logout', (req, res) => {
  //clear the cookie using the same security and path settings.
  //dont include maxAge because the cookie is being removed.
  //reference: https://expressjs.com/en/4x/api/response/
  res.clearCookie('token', {
    httpOnly: COOKIE_OPTIONS.httpOnly,
    secure: COOKIE_OPTIONS.secure,
    sameSite: COOKIE_OPTIONS.sameSite,
    path: COOKIE_OPTIONS.path
  });

  res.redirect('/login');
});

app.get('/claim/:id', requireAuth, (req, res) => {
  // copnvert to number
  const id = Number(req.params.id);

  // reject invalid claim id
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(404).send('Not found');
  }

  // retrieve the requested claim using a parameterised query
  // https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md
  const claim = db.prepare(
    'SELECT * FROM claims WHERE id = ?'
  ).get(id);

  // ensure claim exists and is owned by the user
  if (!claim || !canViewClaim(req.user, claim)) {
    return res.status(404).send('Not found');
  }

// display the authorised claim
  res.render('claim', { c: claim });
});

app.post('/claim/new', requireAuth, (req, res) => {
  // only authenticated users can submit, also added validation to merchant and note to ensure they're text inputs
  let merchant = req.body.merchant;
  let note = req.body.note;

  if (typeof merchant !== 'string') {
    merchant = '';
  }

  if (typeof note !== 'string') {
    note = '';
  }

  merchant = merchant.trim();
  note = note.trim();

  // Convert the submitted amount to a number.
  let amount = NaN;

  if (typeof req.body.amount === 'string' &&
      req.body.amount.trim() !== '') {
    amount = Number(req.body.amount);
  }

  // validation for  input types, lengths and the amount range.
  // https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Input_validation
  const invalidMerchant = !merchant || merchant.length > 100;
  const invalidNote = note.length > 2000;
  const invalidAmount = !Number.isFinite(amount) ||
    amount <= 0 || amount > 1000000;

  if (invalidMerchant || invalidNote || invalidAmount) {
    return res.status(400).send('Enter a valid merchant, amount and note.');
  }

  // use the authenticated user's id when creating the claim
  // insert the values using bound parameters
  db.prepare(`INSERT INTO claims (user_id, merchant, amount, note, status)
              VALUES (?,?,?,?,'pending')`)
    .run(req.user.id, merchant, amount, note);

  res.redirect('/');
});

app.get('/receipt', requireAuth, (req, res, next) => {
  // make sure the file name is a string
  const filename = req.query.f;

  if (typeof filename !== 'string') {
    return res.status(400).send('Invalid receipt name');
  }

  // make sure its in the correct ormat claim-1.txt
  const match = /^claim-(\d+)\.txt$/.exec(filename);

  if (!match) {
    return res.status(400).send('Invalid receipt name');
  }

  // extract and validate claimid
  const claimId = Number(match[1]);

  if (!Number.isSafeInteger(claimId) || claimId < 1) {
    return res.status(400).send('Invalid receipt name');
  }

  // check whether the claim exists and the user has access
  // uses the canViewClaim() helper already implemented
  const claim = db.prepare(
    'SELECT * FROM claims WHERE id = ?'
  ).get(claimId);

  if (!claim || !canViewClaim(req.user, claim)) {
    return res.status(404).send('Not found');
  }

  // use the receipts directory as the root when sending the file
  // handle missing files and other download errors
  // https://expressjs.com/en/4x/api/response/#res.sendFile

// nosemgrep: javascript.express.security.audit.express-res-sendfile.express-res-sendfile
  res.sendFile(filename, { root: RECEIPTS_DIR }, (error) => {
    if (!error) return;

    if (res.headersSent) return next(error);

    if (error.code === 'ENOENT' || error.status === 404) {
      return res.status(404).send('Not found');
    }

    next(error);
  });
});

// prepare a database value for safe inclusion in a CSV field.
// quote fields, escape embedded quotes and reduce formula injection risk.
// Reference: https://community.owasp.org/attacks/CSV_Injection
function csvCell(value) {
  // convert null values to empty strings.
  if (value == null) {
    value = '';
  }

  let text = String(value);

  // prefix potentially dangerous spreadsheet formulas.
  if (/^\s*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  // double embedded quotes and enclose the field in quotes.
  return `"${text.replace(/"/g, '""')}"`;
}

app.get('/export', requireRole('admin', 'finance'), (req, res) => {
  // only finance and admin users can export records.
  // Read the requested month as a string.
  let month = req.query.month;

  if (typeof month !== 'string') {
    month = '2026-09';
  }

  // validate the month format to prevent arbitrary input.
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).send('Month must use YYYY-MM format');
  }

  // query the database directly rather than running shell commands.
  // https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md
  const rows = db.prepare(
    'SELECT id, user_id, merchant, amount, note, status FROM claims ORDER BY id'
  ).all();

  // specify the columns to include in the CSV.
  const columns = ['id', 'user_id', 'merchant', 'amount', 'note', 'status'];

  // generate the CSV in JavaScript using the csvCell helper.
  const lines = [];
  lines.push(columns.join(','));

  for (const row of rows) {
    const fields = [];

    for (const column of columns) {
      fields.push(csvCell(row[column]));
    }

    lines.push(fields.join(','));
  }

  const csv = lines.join('\r\n');

  // send the CSV as a downloadable attachment.
  // https://expressjs.com/en/4x/api/response/#res.attachment
  res.type('text/csv');
  res.attachment(`expenses-${month}.csv`);
  res.send(csv);
});

app.post('/profile', requireAuth, (req, res) => {
  // only permit changes to the display name.
  // fields such as role or password are excluded.
  // https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html
  let name = req.body.name;

  if (typeof name !== 'string') {
    name = '';
  }

  name = name.trim();

  // ensure a valid display name was supplied.
  if (!name || name.length > 100) {
    return res.status(400).send('Name must be 1-100 characters.');
  }

  // use parameterized SQL rather than building a query
  // from submitted field names and values.
  // https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md#binding-parameters
  db.prepare(
    'UPDATE users SET name = ? WHERE id = ?'
  ).run(name, req.user.id);

  res.redirect('/');
});

//https://expressjs.com/en/4x/guide/routing/
app.get('/admin/users', requireRole('admin'), (req, res) => {
  // admin required to access this data
  const rows = db.prepare(
    'SELECT id, username, name, role FROM users ORDER BY id'
  ).all();

  // if authorised, show page
  res.render('admin', { users: rows, user: req.user });
});

app.get('/go', (req, res) => {
  // read the redirect destination.
  let target = req.query.next;

  if (typeof target !== 'string') {
    target = '/';
  }

  // reject external URLs, protocol-relative URLs and backslashes.
  if (!target.startsWith('/') ||
      target.startsWith('//') ||
      target.includes('\\')) {
    return res.redirect('/');
  }

  try {
    // parse the URL against a fixed local reference origin.
    // https://nodejs.org/api/url.html#new-urlinput-base
    const parsed = new URL(target, 'http://meridian.local');

    // ensure the destination resolves to the expected origin.
    const destination = parsed.pathname + parsed.search + parsed.hash;

    // nake sure the final destination is still a local path.
    if (parsed.origin !== 'http://meridian.local' ||
        destination.startsWith('//')) {
      return res.redirect('/');
    }

    // redirect using only the validated local path.
    return res.redirect(destination);

  } catch (error) {
    // redirect to the homepage if parsing fails.
    return res.redirect('/');
  }
});

// removed exposed route

// centralized error handling middleware
// https://expressjs.com/en/4x/guide/error-handling/
app.use((error, req, res, next) => {
  // record the error on the server for debugging.
  // do not return the stack trace or internal details to users.
  console.error(error);

  // if response headers have already been sent,
  // delegate the error to Express's default handler
  if (res.headersSent) {
    return next(error);
  }

  // return a generic error message without exposing
  // database queries, filesystem paths or stack traces
  res.status(500).send('Internal server error');
});

if(require.main === module){
// start the application on localhost only
  app.listen(3000, '127.0.0.1', () =>
  console.log('Meridian Expenses on http://127.0.0.1:3000'));

}

module.exports = app;
