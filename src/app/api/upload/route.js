import { NextResponse } from 'next/server';
import { saveFile } from '@/lib/storage';

export async function POST(request) {
    try {
        const formData = await request.formData();
        const file = formData.get('file');

        if (!file) {
            return NextResponse.json({ error: 'No file provided' }, { status: 400 });
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const key = await saveFile(buffer, file.name, file.type);

        return NextResponse.json({ success: true, key });
    } catch (error) {
        console.error('Upload error:', error);
        return NextResponse.json({ error: 'File upload failed' }, { status: 500 });
    }
}
