# BridgeWay Refer

[![BridgeWay Refer logo with the tagline Bridge the referral gap](src/bridgeway-web/public/share.png)](https://bridgewayrefer.com/)

BridgeWay Refer helps businesses collect referrals in person and track what happens next. A customer taps an NFC referral card to open a short form on their phone. The referral goes straight to the receiving team’s inbox. No app download is required.

[Visit the website](https://bridgewayrefer.com/) · [Sign in](https://bridgewayrefer.com/sign-in)

## How it works

```mermaid
flowchart LR
    A["Tap or scan"] --> B["Submit referral form"]
    B --> C["Staff inbox"]
    C --> D["Track follow-up"]
```

BridgeWay is built for referral-driven teams, including healthcare offices and home service businesses.

## What teams can do

- **Collect referrals.** Give partners NFC cards that open a branded form on compatible phones.
- **Manage follow-up.** Assign referrals, update statuses, and see who owns the next step.
- **See where referrals come from.** Track activity by partner and location.

## Local dashboard preview

Run the web app with `cd src/bridgeway-web` and `npm run dev`, then open:

- `http://localhost:3000/staff?local-preview=staff`
- `http://localhost:3000/admin?local-preview=admin`

These development-only previews use synthetic sample data. They do not create an authenticated session or connect to the configured API, and all API write requests are rejected. Use the **Exit preview** link to return to the normal sign-in flow.

## License

All rights reserved.
