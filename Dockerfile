FROM oven/bun:1

WORKDIR /app

# Install dependencies first (cached layer unless package.json/bun.lock change).
COPY package.json bun.lock* ./
RUN bun install

# Now copy the rest of the project (prisma schema, source, etc).
COPY . .

# Generate the Prisma client from schema.prisma. This only needs the schema —
# the actual SQLite file (mounted via a volume) doesn't need to exist yet.
RUN bunx prisma generate

# Build the app with point0 (bundles client + server into ./dist).
RUN bun run build

EXPOSE 3000

# `prisma migrate deploy` has to run against the real database file, which
# only exists once the runtime volume is mounted — so it belongs in the
# startup command, not a build-time RUN step. Then start the actual built
# server entry point (this matches `entry.main` in src/engine.ts and the
# `start` script in package.json — NOT `app.server.js`, which doesn't exist).
CMD ["sh", "-c", "bunx prisma migrate deploy && bun run ./dist/server/index.server.js"]
