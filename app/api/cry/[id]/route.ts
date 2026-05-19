import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const numId = parseInt(id, 10);
  if (isNaN(numId) || numId < 1 || numId > 151) {
    return new NextResponse('Not found', { status: 404 });
  }

  const dir = path.join(process.cwd(), 'cris_pokemon_kanto');
  const prefix = String(numId).padStart(3, '0') + '_';

  try {
    const files = fs.readdirSync(dir);
    const file = files.find(f => f.startsWith(prefix) && f.endsWith('.ogg'));
    if (!file) return new NextResponse('Not found', { status: 404 });

    const buffer = fs.readFileSync(path.join(dir, file));
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'audio/ogg',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    return new NextResponse('Error', { status: 500 });
  }
}
