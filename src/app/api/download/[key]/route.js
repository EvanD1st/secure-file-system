import { NextResponse } from 'next/server';
import { getFile } from '@/lib/storage';

export async function GET(request, { params }) {
    try {
        // Next.js 15+ requires params to be awaited
        const { key } = await params;

        if (!key) {
            return NextResponse.json({ error: 'No key provided' }, { status: 400 });
        }

        const fileData = await getFile(key);

        if (!fileData) {
            return NextResponse.json({ error: 'File not found or invalid key' }, { status: 404 });
        }

        const headers = new Headers();
        headers.set('Content-Disposition', `attachment; filename="${fileData.originalName}"`);
        headers.set('Content-Type', fileData.mimeType || 'application/octet-stream');

        return new NextResponse(fileData.buffer, {
            status: 200,
            headers,
        });
    } catch (error) {
        console.error('Download error:', error);
        return NextResponse.json({ error: 'File download failed' }, { status: 500 });
    }
}
