'use strict';

const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const Database = require('better-sqlite3');
const { validateApplication } = require('./server/validation');
const courses = require('./data/courses.json');

const app = express();
const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'applications.sqlite');
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const requestCounts = new Map();

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('Переменная PORT должна содержать корректный номер порта.');
}

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

// Открываем SQLite и создаём таблицу заявок при первом запуске.
const database = new Database(DB_PATH);
database.pragma('journal_mode = WAL');
database.pragma('foreign_keys = ON');
database.pragma('busy_timeout = 5000');
database.exec(`
  CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    course TEXT NOT NULL CHECK (course IN ('english', 'chinese', 'italian', 'spanish')),
    consent INTEGER NOT NULL CHECK (consent = 1),
    created_at TEXT NOT NULL
  );
`);

const insertApplication = database.prepare(`
  INSERT INTO applications (full_name, phone, email, course, consent, created_at)
  VALUES (@fullName, @phone, @email, @course, 1, @createdAt)
`);

app.disable('x-powered-by');
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);

// Минимальные защитные HTTP-заголовки. Внешние скрипты и стили не используются.
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
  );
  next();
});

app.use(express.json({ limit: '8kb', strict: true }));

// Ограничиваем частоту отправки заявок с одного IP-адреса.
function limitApplications(req, res, next) {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const current = requestCounts.get(key);

  if (!current || current.expiresAt <= now) {
    requestCounts.set(key, { count: 1, expiresAt: now + RATE_LIMIT_WINDOW_MS });
    return next();
  }

  if (current.count >= RATE_LIMIT_MAX) {
    const retryAfter = Math.max(1, Math.ceil((current.expiresAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({
      message: 'Слишком много попыток отправки. Попробуйте немного позже.'
    });
  }

  current.count += 1;
  return next();
}

// Периодически удаляем истёкшие записи ограничителя, чтобы Map не рос бесконечно.
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, value] of requestCounts.entries()) {
    if (value.expiresAt <= now) requestCounts.delete(key);
  }
}, RATE_LIMIT_WINDOW_MS);
cleanupTimer.unref();

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/courses', (req, res) => {
  // Возвращаем только публичные сведения, не раскрывая внутренние данные.
  res.json(courses.map(({ id, name, prices }) => ({ id, name, prices })));
});

app.post('/api/applications', limitApplications, (req, res, next) => {
  try {
    const { values, errors } = validateApplication(req.body);

    if (!values) {
      return res.status(400).json({
        message: 'Проверьте заполнение формы.',
        errors
      });
    }

    const result = insertApplication.run({
      ...values,
      createdAt: new Date().toISOString()
    });

    return res.status(201).json({
      message: 'Заявка успешно отправлена. Мы свяжемся с вами для уточнения деталей.',
      applicationId: Number(result.lastInsertRowid)
    });
  } catch (error) {
    return next(error);
  }
});

// Отдаём статические страницы и материалы сайта.
app.use(express.static(PUBLIC_DIR, {
  extensions: ['html'],
  dotfiles: 'deny',
  etag: true,
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0
}));

app.use((req, res) => {
  res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'));
});

// Единая обработка ошибок парсинга JSON, SQLite и других сбоев.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error && error.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Размер отправленных данных слишком велик.' });
  }

  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ message: 'Тело запроса содержит некорректный JSON.' });
  }

  console.error('Ошибка сервера:', error);
  return res.status(500).json({
    message: 'Не удалось обработать запрос. Попробуйте позже.'
  });
});

const server = app.listen(PORT, () => {
  console.log(`Сайт «Языковой портал» запущен: http://localhost:${PORT}`);
  console.log(`База заявок: ${DB_PATH}`);
});

function shutdown() {
  server.close(() => {
    database.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
