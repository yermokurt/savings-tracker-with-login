# Couple's Savings Tracker 💰

A simple savings tracking app for two people built with Next.js, Tailwind CSS, and Supabase.

## Features

- 🔐 User authentication
- 💰 Add savings contributions
- 📊 View total savings
- 📝 Track contribution history
- 👥 See who contributed what

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Environment variables:**
   Make sure your `.env.local` file has your Supabase credentials:
   ```
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

3. **Database setup:**
   Create a `savings` table in Supabase with:
   - `id` (uuid, primary key, auto-generated)
   - `amount` (numeric)
   - `contributor_email` (text)
   - `created_at` (timestamp, default: now())

4. **Create users in Supabase:**
   - User 1: yermokurt@example.com / kurtsavings123
   - User 2: caitlynfano@example.com / caitlynsavings123

5. **Run the development server:**
   ```bash
   npm run dev
   ```

6. **Open the app:**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Tech Stack

- **Next.js** - React framework
- **Tailwind CSS** - Styling
- **Supabase** - Backend & authentication
