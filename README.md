# Galaxy Photobooth

Photobooth online bertema galaksi untuk kamera atau upload foto, template strip, stiker, Multiplayer room realtime, kode redeem, dan export PNG.

## Stack

- Next.js 16 + React 19
- Supabase Auth, Postgres, Realtime, dan Edge Functions
- Vercel untuk deployment

## Jalankan lokal

```bash
npm install
cp .env.example .env.local
npm run dev
```

Isi `.env.local` dengan URL dan publishable key dari project Supabase kamu.

## Supabase

Project memakai migration di `supabase/migrations/`.

```bash
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push --remote
```

Lihat `supabase/REDEEM_CODES.md` untuk membuat kode redeem credits atau free pass harian.

## Catatan pembayaran Trakteer

Webhook ada di `supabase/functions/trakteer-webhook/`. Set `TRAKTEER_WEBHOOK_TOKEN` sebagai Supabase secret sebelum memakai payment unlock otomatis.

## Quality checks

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```