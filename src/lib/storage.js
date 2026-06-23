import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const ALGORITHM = 'aes-256-ctr';

// Environment checks
const SECRET = process.env.ENCRYPTION_SECRET;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function checkEnv() {
    if (process.env.NODE_ENV === 'production') {
        if (!SECRET) console.error('CRITICAL WARNING: ENCRYPTION_SECRET is not set!');
        if (!SUPABASE_URL) console.error('CRITICAL WARNING: NEXT_PUBLIC_SUPABASE_URL is not set!');
    }
}
checkEnv();

const ENCRYPTION_KEY = crypto.scryptSync(SECRET || 'super-secret-key-for-project', 'salt', 32);

// Initialize Supabase Client
// Using placeholders during local dev if env vars aren't set yet to avoid immediate crashes
const supabaseUrl = SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseKey = SUPABASE_ANON_KEY || 'placeholder-key';
const supabase = createClient(supabaseUrl, supabaseKey);

export async function saveFile(fileBuffer, originalName, mimeType) {
    const key = crypto.randomBytes(8).toString('hex'); // 16 char retrieval key
    const filename = crypto.randomBytes(16).toString('hex') + '.enc';
    
    // 1. Encrypt the buffer
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
    const encrypted = Buffer.concat([cipher.update(fileBuffer), cipher.final()]);

    // 2. Upload to Supabase Storage
    const { data: storageData, error: storageError } = await supabase
        .storage
        .from('secure-uploads')
        .upload(filename, encrypted, {
            contentType: 'application/octet-stream',
            upsert: false
        });

    if (storageError) {
        throw new Error(`Storage error: ${storageError.message}`);
    }

    // 3. Save metadata to Supabase Postgres Database
    const { error: dbError } = await supabase
        .from('file_metadata')
        .insert([
            {
                retrieval_key: key,
                original_name: originalName,
                mime_type: mimeType,
                size: fileBuffer.length,
                filename: filename,
                iv: iv.toString('hex')
            }
        ]);

    if (dbError) {
        throw new Error(`Database error: ${dbError.message}`);
    }

    return key;
}

export async function getFile(key) {
    // 1. Fetch metadata from Supabase Postgres
    const { data: metadataList, error: dbError } = await supabase
        .from('file_metadata')
        .select('*')
        .eq('retrieval_key', key)
        .limit(1);

    if (dbError || !metadataList || metadataList.length === 0) {
        return null;
    }

    const fileInfo = metadataList[0];

    // 2. Download encrypted file from Supabase Storage
    const { data: fileBlob, error: storageError } = await supabase
        .storage
        .from('secure-uploads')
        .download(fileInfo.filename);

    if (storageError || !fileBlob) {
        return null;
    }

    // Convert Blob to Buffer
    const arrayBuffer = await fileBlob.arrayBuffer();
    const encryptedBuffer = Buffer.from(arrayBuffer);

    // 3. Decrypt
    const iv = Buffer.from(fileInfo.iv, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
    const decrypted = Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);

    return {
        buffer: decrypted,
        originalName: fileInfo.original_name,
        mimeType: fileInfo.mime_type
    };
}
