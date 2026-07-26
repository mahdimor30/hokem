# حکم — Point0 app

اپ ثبت امتیاز بازی حکم (پیک)، تیمی و با قوانین اعلام (bid-based scoring).
ساخته‌شده با Point0 (روی Bun) + Prisma/SQLite + Tailwind.

## صفحات
- **بازی‌ها** (`/`) — شروع بازی جدید بین دو تیم، لیست بازی‌های در جریان و تمام‌شده
- **تیم‌ها** (`/teams`) — ساخت تیم‌های ثابت از ۲ بازیکن
- **بازیکن‌ها** (`/players`) — مدیریت بازیکن‌ها
- **صفحه‌ی بازی** (`/matches/:id`) — ثبت هر دست: اعلام و تعداد دست بُرده‌ی هر تیم، امتیاز خودکار حساب می‌شه، تاریخچه‌ی دست‌ها نمایش داده می‌شه، و دکمه‌ی «پایان بازی»

## فرمول امتیازدهی هر دست (به ازای هر تیم، مستقل)
- اگه دست‌ برده < اعلام → امتیاز = `-(اعلام × 10)`
- اگه دست‌ برده == اعلام → امتیاز = `اعلام × 10`
- اگه دست‌ برده > اعلام → امتیاز = `(اعلام × 10) + (دست‌ برده − اعلام)`

پیاده‌سازی در `src/lib/hokm.ts`. مجموع دست‌های دو تیم همیشه ۱۳ تاست، پس با
وارد کردن دست‌های تیم اول، دست‌های تیم دوم خودکار محاسبه می‌شه.

هر match بدون محدودیت تعداد دست ادامه پیدا می‌کنه تا خودتون «پایان بازی» رو
بزنید.

## Run

```bash
bun install
bun run setup   # create the SQLite DB, generate the Prisma + point0 code, seed data
bun run dev     # dev server + client, with server hot reload
```

`bun create point0-app` already ran `setup` for you, so usually you can jump
straight to `bun run dev`. Run `bun run setup` again after a fresh clone or
whenever you reset the database.

`src/generated/` (the Prisma client and point0's points/routes/assets) is
gitignored — `bun run setup` (or `point0 generate`) produces it. Without it
typecheck fails and the app won't run.

## Playground

The home page demos the core loop: an `Idea` Prisma model
(`prisma/schema.prisma`), and — both inlined in `src/pages/home.tsx` — a query
that lists the rows plus a mutation with a form that adds one. `bun run setup`
seeds a few ideas (`src/lib/seed.ts`). Edit or delete it all freely — it's there
to be replaced.

## Production build

```bash
bun run build
bun run start
```

## For a real app

This is the bare starter. For a fuller foundation — auth, admin, billing, and
more already wired up — see [FOR_A_REAL_APP.md](./FOR_A_REAL_APP.md).
# hokem
