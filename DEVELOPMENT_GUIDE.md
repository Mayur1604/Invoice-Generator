# Development Guide

## Environment Variables
Create or update `.env` in `invoiceflow/`:

```env
DATABASE_URL="file:./dev.db"
AUTH_SECRET="replace-with-a-32-char-random-secret-in-production"
```

## Common Commands

```bash
# Install dependencies
npm install

# Run database migrations
npx prisma migrate dev

# Start development server
npm run dev

# Run unit & integration tests (Vitest)
npm test

# Type check & lint
npx tsc --noEmit
npm run lint

# Production build
npm run build
npm start
```
