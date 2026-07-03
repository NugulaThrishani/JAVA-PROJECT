# Deploy to Vercel

This project is a Vite React SPA that talks directly to Supabase from the client.

Steps to deploy:

1. Install and login to the Vercel CLI (optional — you can use the dashboard instead):

```powershell
npm i -g vercel
vercel login
```

2. Create a new Vercel project and set build options (Vercel detects this automatically). The important settings:
- Build Command: `npm run build`
- Output Directory: `dist`

3. Add the required environment variables in Vercel (Project Settings → Environment Variables) or via the CLI:

```powershell
vercel env add VITE_SUPABASE_URL production
vercel env add VITE_SUPABASE_ANON_KEY production
# For preview deployments use "preview" and for local use "development"
```

4. Deploy:

```powershell
vercel --prod
```

Notes:
- The frontend expects `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to be available at build/runtime. See [src/lib/supabase.ts](src/lib/supabase.ts).
- Database schema/migrations are in [supabase/migrations/20260703200822_001_initial_schema.sql](supabase/migrations/20260703200822_001_initial_schema.sql). Apply these to your Supabase project separately.
- I added a `vercel.json` file to force static-build and SPA routing: [vercel.json](vercel.json).

If you want, I can: (a) run `vercel --prod` from here (you'll need to login and provide env values), or (b) create GitHub Action to deploy automatically on push.
