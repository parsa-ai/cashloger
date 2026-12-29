This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Auth deployment

Enable **IP address forwarding** under **Authentication → Rate Limits** in Supabase and set `SUPABASE_SECRET_KEY` in the server environment to the project's `sb_secret_` key. This gives each client its own Supabase password sign-in rate limit.

Vercel uses `x-vercel-forwarded-for` by default. On another host, set `SUPABASE_TRUSTED_CLIENT_IP_HEADER` to a header your reverse proxy overwrites with a single verified client IP. The app forwards the IP only when that header and the server secret key are available.

Turn on **Confirm email** for the Supabase Email provider. Under **Authentication → Email Templates**, use [confirmation.html](supabase/templates/confirmation.html) for **Confirm sign up**. It emails a one-time code that users enter in the same Cashlog app where they signed up. Deploy the app with the code-entry form before switching the hosted template.

Cashlog’s confirmation form defaults to eight digits to match the project’s email codes. If you change the Email OTP length in Supabase, set `NEXT_PUBLIC_SUPABASE_EMAIL_OTP_LENGTH` to the same value before building the app.

Set the Supabase **Site URL** to the deployed Cashlog origin. Use [recovery.html](supabase/templates/recovery.html) for the **Reset password** template and keep `/auth/callback` allowed for Google sign-in and previously sent email links.
