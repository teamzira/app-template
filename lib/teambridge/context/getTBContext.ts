import { headers } from 'next/headers';
import type { TBContext } from '../types';

/**
 * Get Teambridge context in server components or API routes.
 *
 * This function reads the context from request headers that were
 * set by the Teambridge middleware. `userId` is the signed-in person's
 * record id in the account's Users collection, the id link-to-user fields
 * hold, so their record is `collections.records.get(usersCollectionId, userId)`.
 *
 * `userContext` is the signed `X-User-Context` credential. Pass it through
 * untouched (`getTBClient(ctx)` forwards it) and never parse it: the id
 * inside it is internal and never matches `userId`.
 *
 * @example
 * ```tsx
 * // In a Server Component
 * import { getTBContext } from '@/lib/teambridge';
 *
 * export default async function Page() {
 *   const { accountId, user } = await getTBContext();
 *   return <div>Welcome, {user.name}!</div>;
 * }
 * ```
 *
 * @example
 * ```tsx
 * // In an API Route: the signed-in person's Users record
 * import { getTBClient, getTBContext } from '@/lib/teambridge';
 *
 * export async function GET() {
 *   const ctx = await getTBContext();
 *   const me = await getTBClient(ctx).collections.records.get(usersCollectionId, ctx.userId);
 *   // ... handle request
 * }
 * ```
 */
export async function getTBContext(): Promise<TBContext> {
  const headersList = await headers();

  const accountId = headersList.get('x-tb-account-id') || '';
  const userId = headersList.get('x-tb-user-id') || '';
  const userEmail = headersList.get('x-tb-user-email') || '';
  const userName = headersList.get('x-tb-user-name') || '';
  const userContext = headersList.get('x-user-context') || undefined;

  return {
    accountId,
    userId,
    user: {
      id: userId,
      email: userEmail,
      name: userName,
    },
    userContext,
  };
}
