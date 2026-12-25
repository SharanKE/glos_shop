# Eshwar Store — Live Website & Cloud Sync Setup (2 Minutes, 100% Free)

## Step 1: Create Free Cloud Database (Supabase)
1. Go to https://supabase.com and sign in with GitHub (`New Project` → name it `eshwar-store` → choose **Mumbai (ap-south-1)** region).
2. Open **SQL Editor** on the left menu, paste the SQL from **Settings & UPI → Cloud Sync → Copy SQL Setup Script** (or `src/sync.ts`), and click **Run**.
3. Go to **Project Settings → API** and copy:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon / public key** (`VITE_SUPABASE_ANON_KEY`)

## Step 2: Host Your Website Live (Vercel)
1. Go to https://vercel.com and sign in with GitHub.
2. Click **Add New → Project** and import your `SharanKE/glos_shop` repository.
3. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL` = *(your Supabase Project URL)*
   - `VITE_SUPABASE_ANON_KEY` = *(your Supabase anon key)*
4. Click **Deploy**.

## Step 3: Share With Your Village Customers
- **Your Store Counter Link:** `https://your-app.vercel.app` (Sign in with Store Owner Login).
- **Customer Order Link:** `https://your-app.vercel.app/?mode=customer` (Share on WhatsApp or print as a QR poster at your shop!).
- Customers register once with **Phone + 4-Digit PIN**, and all orders & *udhaar* requests automatically arrive in your Store Account!
