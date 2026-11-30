
import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import pg from 'pg';
import { fileURLToPath } from 'node:url';

import { config } from './config/env.js';
import { loadUser } from './middleware/loadUser.js';
import { csrfOriginGuard } from './middleware/csrf.js';
import { requireJson } from './middleware/validate.js';
import { errorHandler } from './middleware/error.js';
import apiRoutes from './routes/index.js';
import { HttpError } from './utils/http.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PgSession = connectPgSimple(session);
const { Pool } = pg;

// ========================================
// PostgreSQL SSL configuration
// ========================================

const databaseUrl = new URL(config.databaseUrl);

const sslMode =
    databaseUrl.searchParams.get('sslmode') ||
    process.env.PGSSLMODE ||
    '';

const wantsSsl = [
    'require',
    'verify-ca',
    'verify-full',
    'true',
    '1',
].includes(sslMode);

let sslConfig;

if (wantsSsl) {
    const isRender = process.env.RENDER === 'true';

    const caPath = process.env.PGSSLROOTCERT ||
        (isRender
            ? '/etc/secrets/ca.pem'
            : path.resolve(process.cwd(), 'certs/ca.pem'));

    console.log('[SSL] Render:', isRender);
    console.log('[SSL] Certificate path:', caPath);

    if (!fs.existsSync(caPath)) {
        throw new Error(
            `PostgreSQL SSL certificate not found: ${caPath}. Check Render Secret Files.`,
        );
    }

    const ca = fs.readFileSync(caPath, 'utf8');

    sslConfig = {
        rejectUnauthorized: true,
        ca,
    };

    console.log('[SSL] CA certificate loaded successfully');
}

// Remove sslmode because SSL is configured explicitly.
databaseUrl.searchParams.delete('sslmode');

// ========================================
// PostgreSQL connection pool
// ========================================

const pool = new Pool({
    connectionString: databaseUrl.toString(),
    ...(sslConfig ? { ssl: sslConfig } : {}),
});

// ========================================
// Express application
// ========================================

export function createApp() {
    const app = express();

    app.disable('x-powered-by');

    if (config.trustProxy) {
        app.set('trust proxy', 1);
    }

    app.use(
        helmet({
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    scriptSrc: ["'self'"],
                    styleSrc: ["'self'", "'unsafe-inline'"],
                    imgSrc: [
                        "'self'",
                        'data:',
                        'https://i.ytimg.com',
                        'https://img.youtube.com',
                    ],
                    mediaSrc: ["'self'", 'blob:', 'data:'],
                    frameSrc: [
                        'https://www.youtube.com',
                        'https://www.youtube-nocookie.com',
                    ],
                    connectSrc: ["'self'"],
                    fontSrc: ["'self'", 'data:'],
                    objectSrc: ["'none'"],
                    baseUri: ["'self'"],
                    formAction: ["'self'"],
                    ...(config.isProduction
                        ? { upgradeInsecureRequests: [] }
                        : { upgradeInsecureRequests: null }),
                },
            },
            crossOriginEmbedderPolicy: false,
            crossOriginResourcePolicy: {
                policy: 'cross-origin',
            },
        }),
    );

    app.use(compression());

    app.use(
        morgan(config.isProduction ? 'combined' : 'dev'),
    );

    app.use(express.json({ limit: '1mb' }));

    app.use(
        express.urlencoded({
            extended: false,
            limit: '100kb',
        }),
    );

    // ========================================
    // Sessions
    // ========================================

    app.use(
        session({
            store: new PgSession({
                pool,
                tableName: 'session',
                createTableIfMissing: true,
                pruneSessionInterval: 60 * 15,
            }),

            name: 'english.sid',
            secret: config.sessionSecret,
            resave: false,
            saveUninitialized: false,
            rolling: true,

            cookie: {
                httpOnly: true,
                sameSite: 'lax',
                secure: config.isProduction,
                maxAge: config.sessionMaxAgeMs,
            },
        }),
    );

    app.use(loadUser);
    app.use(csrfOriginGuard);

    // ========================================
    // API rate limiter
    // ========================================

    const apiLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: config.nodeEnv === 'test' ? 10000 : 1200,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        skip: () => config.nodeEnv === 'test',

        message: {
            error: 'Слишком много запросов. Попробуйте через несколько минут.',
        },
    });

    app.use('/api', apiLimiter, requireJson);

    // ========================================
    // Health check
    // ========================================

    app.get('/api/health', (_req, res) => {
        res.json({
            ok: true,
            service: 'english-platform',
            time: new Date().toISOString(),
        });
    });

    // ========================================
    // API routes
    // ========================================

    app.use('/api', apiRoutes);

    app.use('/api', (_req, _res, next) => {
        next(new HttpError(404, 'API-маршрут не найден'));
    });

    // ========================================
    // Static files
    // ========================================

    const staticOptions = {
        extensions: ['html'],

        setHeaders(res, filePath) {
            if (filePath.endsWith('.html')) {
                res.setHeader('Cache-Control', 'no-cache');
            } else {
                res.setHeader(
                    'Cache-Control',
                    'public, max-age=604800',
                );
            }
        },
    };

    app.use(
        express.static(config.clientDir, staticOptions),
    );

    const audioDir = path.join(
        config.clientDir,
        'assets',
        'audio',
    );

    app.use(
        '/audio',
        express.static(audioDir, { maxAge: '7d' }),
    );

    app.get('/', (_req, res) => {
        res.sendFile(
            path.join(config.clientDir, 'index.html'),
        );
    });

    // ========================================
    // 404 handler
    // ========================================

    app.use((req, res, next) => {
        if (req.accepts('html')) {
            return res.status(404).sendFile(
                path.join(config.clientDir, '404.html'),
            );
        }

        next(new HttpError(404, 'Не найдено'));
    });

    // ========================================
    // Error handler
    // ========================================

    app.use((error, req, res, next) => {
        if (error instanceof multer.MulterError) {
            const message =
                error.code === 'LIMIT_FILE_SIZE'
                    ? 'Файл слишком большой'
                    : 'Ошибка загрузки файла';

            return res.status(422).json({
                error: message,
            });
        }

        return errorHandler(error, req, res, next);
    });

    return app;
}

export default createApp;
