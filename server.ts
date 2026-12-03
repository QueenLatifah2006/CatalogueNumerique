import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import dns from 'node:dns';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import type { Duplex } from 'node:stream';
import tls from 'node:tls';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';

dns.setDefaultResultOrder('ipv4first');

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'latifahdjaboume@gmail.com';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 Mo max (RG10)

interface FirebaseAppletConfig {
  projectId: string;
}

function parseWindowsProxyServer(rawValue: string): string | undefined {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return undefined;
  }

  // Windows ProxyServer can be "host:port" or "http=host:port;https=host:port"
  if (trimmed.includes('=')) {
    const entries = new Map<string, string>();
    for (const part of trimmed.split(';')) {
      const eqIndex = part.indexOf('=');
      if (eqIndex > 0) {
        const proto = part.slice(0, eqIndex).trim().toLowerCase();
        const target = part.slice(eqIndex + 1).trim();
        if (proto && target) {
          entries.set(proto, target);
        }
      }
    }
    const candidate = entries.get('https') ?? entries.get('http');
    if (!candidate) {
      return undefined;
    }
    return /^https?:\/\//i.test(candidate) ? candidate : `http://${candidate}`;
  }

  return /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
}

function readWindowsSystemProxy(): string | undefined {
  if (process.platform !== 'win32') {
    return undefined;
  }

  const regKey =
    'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
  try {
    const enableOutput = execFileSync(
      'reg',
      ['query', regKey, '/v', 'ProxyEnable'],
      { encoding: 'utf8', timeout: 2000, windowsHide: true }
    );
    const enableMatch = enableOutput.match(/ProxyEnable\s+REG_\w+\s+(0x[0-9a-fA-F]+|\d+)/i);
    if (!enableMatch) {
      return undefined;
    }
    const enabled = Number.parseInt(enableMatch[1], enableMatch[1].startsWith('0x') ? 16 : 10);
    if (enabled !== 1) {
      return undefined;
    }

    const serverOutput = execFileSync(
      'reg',
      ['query', regKey, '/v', 'ProxyServer'],
      { encoding: 'utf8', timeout: 2000, windowsHide: true }
    );
    const serverMatch = serverOutput.match(/ProxyServer\s+REG_\w+\s+(.+)/i);
    if (!serverMatch) {
      return undefined;
    }
    return parseWindowsProxyServer(serverMatch[1]);
  } catch {
    return undefined;
  }
}

let loggedProxyEndpoint: string | undefined;

function resolveOutboundProxyUrl(): URL | undefined {
  const envProxy =
    process.env.HTTPS_PROXY?.trim() ||
    process.env.https_proxy?.trim() ||
    process.env.HTTP_PROXY?.trim() ||
    process.env.http_proxy?.trim();

  const rawProxy = envProxy || readWindowsSystemProxy();
  if (!rawProxy) {
    return undefined;
  }

  const normalized = /^https?:\/\//i.test(rawProxy)
    ? rawProxy
    : `http://${rawProxy}`;

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    if (!parsed.hostname) {
      return undefined;
    }
    if (loggedProxyEndpoint !== parsed.origin) {
      loggedProxyEndpoint = parsed.origin;
      console.log(`Outbound HTTPS proxy detected: ${parsed.origin}`);
    }
    return parsed;
  } catch {
    return undefined;
  }
}

class HttpProxyHttpsAgent extends https.Agent {
  private readonly proxyUrl: URL;

  constructor(proxyUrl: URL) {
    super({ keepAlive: false });
    this.proxyUrl = proxyUrl;
  }

  override createConnection(
    options: https.RequestOptions,
    callback?: (err: Error | null, stream: Duplex) => void
  ): Duplex | null | undefined {
    const rawTargetHost = options.hostname || options.host || '';
    const targetHost = rawTargetHost.replace(/:\d+$/, '');
    const targetPort = Number(options.port) || 443;
    if (!targetHost) {
      callback?.(
        new Error('Target host missing for HTTPS proxy tunnel'),
        undefined as unknown as Duplex
      );
      return undefined;
    }

    const authority = `${targetHost}:${targetPort}`;
    const headers: http.OutgoingHttpHeaders = {
      Host: authority,
    };

    if (this.proxyUrl.username || this.proxyUrl.password) {
      const credentials = `${decodeURIComponent(this.proxyUrl.username)}:${decodeURIComponent(this.proxyUrl.password)}`;
      headers['Proxy-Authorization'] = `Basic ${Buffer.from(credentials).toString('base64')}`;
    }

    const proxyPort =
      Number(this.proxyUrl.port) ||
      (this.proxyUrl.protocol === 'https:' ? 443 : 80);

    const requestOptions: http.RequestOptions = {
      host: this.proxyUrl.hostname,
      port: proxyPort,
      method: 'CONNECT',
      path: authority,
      headers,
    };

    let settled = false;
    const finishWithError = (err: Error) => {
      if (!settled) {
        settled = true;
        callback?.(err, undefined as unknown as Duplex);
      }
    };

    const connectReq =
      this.proxyUrl.protocol === 'https:'
        ? https.request(requestOptions)
        : http.request(requestOptions);

    connectReq.setTimeout(15000, () => {
      connectReq.destroy(new Error('Proxy CONNECT tunnel timed out'));
    });

    connectReq.once('error', (err) => {
      finishWithError(err);
    });

    connectReq.once('connect', (proxyRes, socket, head) => {
      if (proxyRes.statusCode !== 200) {
        socket.destroy();
        finishWithError(
          new Error(`Proxy CONNECT refused (${proxyRes.statusCode ?? 'unknown'})`)
        );
        return;
      }

      if (head && head.length > 0) {
        socket.unshift(head);
      }

      const tlsSocket = tls.connect({
        socket,
        servername: options.servername || targetHost,
        rejectUnauthorized: options.rejectUnauthorized ?? true,
      });

      if (!settled) {
        settled = true;
        callback?.(null, tlsSocket);
      }
    });

    connectReq.end();
    return undefined;
  }
}

const proxyAgentsByOrigin = new Map<string, HttpProxyHttpsAgent>();

function getOutboundHttpsAgent(): https.Agent | undefined {
  const proxyUrl = resolveOutboundProxyUrl();
  if (!proxyUrl) {
    return undefined;
  }
  const cacheKey = proxyUrl.href;
  let agent = proxyAgentsByOrigin.get(cacheKey);
  if (!agent) {
    agent = new HttpProxyHttpsAgent(proxyUrl);
    proxyAgentsByOrigin.set(cacheKey, agent);
  }
  return agent;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

function getAdminAuth() {
  const firebaseConfig = loadFirebaseConfig();
  if (
    !firebaseConfig.projectId ||
    firebaseConfig.projectId === 'remixed-project-id'
  ) {
    throw new Error('Firebase is not provisioned in firebase-applet-config.json');
  }
  const proxyAgent = getOutboundHttpsAgent();
  const proxyKey = loggedProxyEndpoint ?? 'direct';
  const appName = `admin-${firebaseConfig.projectId}-${proxyKey}`;
  const adminApp =
    getApps().find((a) => a.name === appName) ??
    initializeApp(
      {
        projectId: firebaseConfig.projectId,
        ...(proxyAgent ? { httpAgent: proxyAgent } : {}),
      },
      appName
    );
  return getAuth(adminApp);
}

function extractBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return undefined;
}

function verifyMutationOrigin(req: Request): boolean {
  const xRequestedWith = req.headers['x-requested-with'];
  if (xRequestedWith === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = req.get('x-forwarded-host') || req.get('host');
  if (origin && host) {
    try {
      const parsedOrigin = new URL(origin);
      return parsedOrigin.host === host;
    } catch {
      return false;
    }
  }
  return false;
}

async function requireFirebaseAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const idToken = extractBearerToken(req);
  if (!idToken) {
    res.status(401).json({ error: 'Authentification Google administrateur requise' });
    return;
  }

  try {
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (
      decoded.email_verified !== true ||
      decoded.email?.toLowerCase() !== ADMIN_EMAIL
    ) {
      res.status(403).json({ error: 'Compte Google non autorisé pour l’atelier' });
      return;
    }
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code: unknown }).code)
        : 'unknown';
    console.error('Firebase ID token verification failed:', code, rawMsg);

    let hint = 'Jeton de session invalide ou expiré.';
    if (rawMsg.includes('"aud"') || rawMsg.includes('audience')) {
      hint =
        'Le projet Firebase du navigateur ne correspond pas à celui du serveur (firebase-applet-config.json). Refaites npm run build et redémarrez le serveur.';
    } else if (rawMsg.includes('expired') || rawMsg.includes('too early')) {
      hint =
        'Jeton expiré ou horloge système décalée. Vérifiez l’heure du système et reconnectez-vous.';
    } else if (
      rawMsg.includes('ENOTFOUND') ||
      rawMsg.includes('ETIMEDOUT') ||
      rawMsg.includes('ECONNREFUSED') ||
      rawMsg.includes('ECONNRESET') ||
      rawMsg.includes('Proxy CONNECT') ||
      rawMsg.includes('network') ||
      rawMsg.includes('fetch')
    ) {
      hint =
        'Le serveur n’arrive pas à joindre Google pour vérifier la session (vérifiez la connexion ou le proxy NetShare / HTTPS_PROXY).';
    }

    res.status(401).json({
      error: hint,
      code,
    });
    return;
  }

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (!verifyMutationOrigin(req)) {
      res.status(403).json({ error: 'Origine de requête non autorisée' });
      return;
    }
  }

  next();
}

function cleanEnvSecret(value: string | undefined): string {
  return (value ?? '').trim().replace(/^['"]|['"]$/g, '').trim();
}

function isCloudinaryConfigured(): boolean {
  return Boolean(
    cleanEnvSecret(process.env.CLOUDINARY_CLOUD_NAME) &&
      cleanEnvSecret(process.env.CLOUDINARY_API_KEY) &&
      cleanEnvSecret(process.env.CLOUDINARY_API_SECRET)
  );
}

function validateImageDataUrl(dataUrl: unknown): {
  buffer?: Buffer;
  mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  normalizedDataUrl?: string;
  error?: string;
} {
  if (typeof dataUrl !== 'string') {
    return { error: 'Format d’image invalide' };
  }
  const match = dataUrl.match(
    /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/
  );
  if (!match) {
    return {
      error: 'Format non autorisé. Seuls JPG, PNG et WebP sont acceptés (RG10).',
    };
  }

  const rawType = match[1] === 'jpg' ? 'jpeg' : match[1];
  const base64Body = match[2];
  const buffer = Buffer.from(base64Body, 'base64');

  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return {
      error: 'Fichier trop volumineux : la taille maximale est de 5 Mo (RG10).',
    };
  }

  // Verify magic bytes match claimed format
  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (rawType === 'jpeg' && !isJpeg) ||
    (rawType === 'png' && !isPng) ||
    (rawType === 'webp' && !isWebp)
  ) {
    return {
      error: 'Contenu de fichier image invalide ou corrompu (RG10).',
    };
  }

  const mimeType = `image/${rawType}` as
    | 'image/jpeg'
    | 'image/png'
    | 'image/webp';
  return {
    buffer,
    mimeType,
    normalizedDataUrl: `data:${mimeType};base64,${base64Body}`,
  };
}

interface CloudinaryUploadResponse {
  secure_url?: string;
  public_id?: string;
  error?: { message?: string };
}

async function postMultipartHttps(
  url: string,
  form: FormData
): Promise<{ statusCode: number; bodyText: string }> {
  const multipartResponse = new Response(form);
  const contentType = multipartResponse.headers.get('content-type');
  if (!contentType) {
    throw new Error('En-tête multipart manquant pour le téléversement');
  }
  const bodyBuffer = Buffer.from(await multipartResponse.arrayBuffer());
  const parsedUrl = new URL(url);
  const agent = getOutboundHttpsAgent();

  return await new Promise((resolve, reject) => {
    const req = https.request(
      {
        protocol: parsedUrl.protocol,
        hostname: parsedUrl.hostname,
        port: parsedUrl.port ? Number(parsedUrl.port) : 443,
        path: `${parsedUrl.pathname}${parsedUrl.search}`,
        method: 'POST',
        agent,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(bodyBuffer.length),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer | string) => {
          chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
        });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode ?? 500,
            bodyText: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );

    req.setTimeout(60000, () => {
      req.destroy(new Error('Délai dépassé lors du téléversement vers Cloudinary'));
    });

    req.on('error', reject);
    req.write(bodyBuffer);
    req.end();
  });
}

async function uploadBufferToCloudinary(
  buffer: Buffer,
  mimeType: string
): Promise<{ url: string; publicId: string }> {
  const cloudName = cleanEnvSecret(process.env.CLOUDINARY_CLOUD_NAME);
  const apiKey = cleanEnvSecret(process.env.CLOUDINARY_API_KEY);
  const apiSecret = cleanEnvSecret(process.env.CLOUDINARY_API_SECRET);

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'maison-k';
  const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto
    .createHash('sha1')
    .update(paramsToSign)
    .digest('hex');

  const form = new FormData();
  const ext = mimeType.split('/')[1] || 'jpg';
  const blob = new Blob([new Uint8Array(buffer)], { type: mimeType });
  form.append('file', blob, `article-${timestamp}.${ext}`);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const response = await postMultipartHttps(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    form
  );

  let json: CloudinaryUploadResponse = {};
  try {
    json = JSON.parse(response.bodyText) as CloudinaryUploadResponse;
  } catch {
    json = {};
  }

  if (
    response.statusCode < 200 ||
    response.statusCode >= 300 ||
    !json.secure_url ||
    !json.public_id
  ) {
    throw new Error(
      json.error?.message ||
        `Échec du téléversement vers Cloudinary (HTTP ${response.statusCode})`
    );
  }

  return {
    url: json.secure_url,
    publicId: json.public_id,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '10mb' }));

  // Protected Cloudinary status check
  app.get('/api/atelier/upload-status', requireFirebaseAdmin, (_req, res) => {
    res.json({ cloudinaryConfigured: isCloudinaryConfigured() });
  });

  // Protected Image Upload (RG10 validation + signed Cloudinary upload)
  app.post(
    '/api/atelier/upload-image',
    requireFirebaseAdmin,
    async (req, res) => {
      const validation = validateImageDataUrl(req.body?.dataUrl);
      if (!validation.buffer || !validation.mimeType) {
        res.status(400).json({ error: validation.error });
        return;
      }

      if (!isCloudinaryConfigured()) {
        res.status(503).json({
          error:
            'Cloudinary non configuré sur le serveur. Ajoutez les variables CLOUDINARY_* dans les Secrets.',
        });
        return;
      }

      try {
        const uploaded = await uploadBufferToCloudinary(
          validation.buffer,
          validation.mimeType
        );
        res.status(201).json({
          url: uploaded.url,
          publicId: uploaded.publicId,
          storage: 'cloudinary',
        });
      } catch (err) {
        const rawMsg =
          err instanceof Error ? err.message : 'Erreur lors du transfert vers Cloudinary';
        console.error('Cloudinary upload error:', rawMsg, err);
        const isProxyOrNetwork =
          rawMsg.includes('ECONNREFUSED') ||
          rawMsg.includes('ECONNRESET') ||
          rawMsg.includes('ETIMEDOUT') ||
          rawMsg.includes('ENOTFOUND') ||
          rawMsg.includes('Proxy CONNECT') ||
          rawMsg.includes('Délai dépassé');
        res.status(502).json({
          error: isProxyOrNetwork
            ? `Connexion à Cloudinary interrompue via le proxy/Internet (${rawMsg}). Vérifiez NetShare puis réessayez.`
            : `Erreur Cloudinary : ${rawMsg}`,
        });
      }
    }
  );

  // Mount Vite middlewares in dev, or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `La Maison de la Broderie server listening on http://0.0.0.0:${PORT}`
    );
  });
}

startServer();
