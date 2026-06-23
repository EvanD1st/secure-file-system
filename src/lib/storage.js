import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import crypto from 'crypto';

const DATA_DIR = path.join(process.cwd(), '.data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const METADATA_FILE = path.join(DATA_DIR, 'metadata.json');

// Ensure directories exist synchronously at startup
if (!fsSync.existsSync(DATA_DIR)) fsSync.mkdirSync(DATA_DIR);
if (!fsSync.existsSync(UPLOADS_DIR)) fsSync.mkdirSync(UPLOADS_DIR);
if (!fsSync.existsSync(METADATA_FILE)) fsSync.writeFileSync(METADATA_FILE, JSON.stringify({}));

const ALGORITHM = 'aes-256-ctr';

// Use environment variable for the secret key. Fallback only allowed in development.
const SECRET = process.env.ENCRYPTION_SECRET;
if (!SECRET && process.env.NODE_ENV === 'production') {
    throw new Error('CRITICAL: ENCRYPTION_SECRET environment variable is not set in production!');
}
const ENCRYPTION_KEY = crypto.scryptSync(SECRET || 'super-secret-key-for-project', 'salt', 32);

async function getMetadata() {
    const data = await fs.readFile(METADATA_FILE, 'utf-8');
    return JSON.parse(data);
}

async function saveMetadata(data) {
    await fs.writeFile(METADATA_FILE, JSON.stringify(data, null, 2));
}

export async function saveFile(fileBuffer, originalName, mimeType) {
    const key = crypto.randomBytes(8).toString('hex'); // 16 char retrieval key
    const filename = crypto.randomBytes(16).toString('hex') + '.enc';
    const filepath = path.join(UPLOADS_DIR, filename);

    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
    const encrypted = Buffer.concat([cipher.update(fileBuffer), cipher.final()]);

    await fs.writeFile(filepath, encrypted);

    const metadata = await getMetadata();
    metadata[key] = {
        originalName,
        mimeType,
        size: fileBuffer.length,
        filename,
        iv: iv.toString('hex'),
        createdAt: new Date().toISOString()
    };
    await saveMetadata(metadata);

    return key;
}

export async function getFile(key) {
    const metadata = await getMetadata();
    const fileInfo = metadata[key];
    if (!fileInfo) return null;

    const filepath = path.join(UPLOADS_DIR, fileInfo.filename);
    try {
        await fs.access(filepath);
    } catch {
        return null;
    }

    const encrypted = await fs.readFile(filepath);
    const iv = Buffer.from(fileInfo.iv, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);

    return {
        buffer: decrypted,
        originalName: fileInfo.originalName,
        mimeType: fileInfo.mimeType
    };
}
