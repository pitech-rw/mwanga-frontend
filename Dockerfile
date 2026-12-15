FROM node:24-slim AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM deps AS development
COPY . .
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
CMD ["npm", "run", "dev", "--", "-H", "0.0.0.0"]

FROM node:24-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* values are inlined into the browser bundle at build time, so each environment gets its
# own image (CI tags them <sha>-staging and <sha>-production). Both are required: a build without them
# would ship a bundle pointing at the wrong API or with maps disabled.
#   NEXT_PUBLIC_API_URL               differs per environment (GitHub Environment variable)
#   NEXT_PUBLIC_GOOGLE_MAPS_API_KEY   one key for every environment (repository variable); restrict it
#                                     by HTTP referrer in Google Cloud, since it is public in the bundle
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=$NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
RUN test -n "$NEXT_PUBLIC_API_URL" || { echo "build arg NEXT_PUBLIC_API_URL is required" >&2; exit 1; }; \
    test -n "$NEXT_PUBLIC_GOOGLE_MAPS_API_KEY" || { echo "build arg NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is required" >&2; exit 1; }
RUN npm run build

FROM node:24-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN useradd -ms /bin/sh -u 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nextjs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nextjs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
CMD ["node", "server.js"]
