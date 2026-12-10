/**
 * Context extracted from Teambridge proxy headers
 */
export interface TBContext {
  /** UUID of the current account */
  accountId: string;
  /**
   * The signed-in person's record id in the account's Users collection, the
   * id link-to-user fields hold. Their record is
   * `collections.records.get(usersCollectionId, userId)`.
   */
  userId: string;
  /** Current user information */
  user: TBUser;
  /**
   * The signed `X-User-Context` header: a credential only Teambridge makes
   * and checks. Forward it to the Open API untouched (`getTBClient(ctx)`
   * does) so calls act as the signed-in person, with their permissions.
   * Never parse it or use anything inside it. It looks like
   * `{uuid}.{timestamp}.{signature}`, and that uuid is an internal id, not
   * the Users record id in `userId`, so the two never match. That is expected.
   */
  userContext?: string;
}

/**
 * User information from Teambridge headers
 */
export interface TBUser {
  /** Same as `TBContext.userId`: the person's Users record id. */
  id: string;
  email: string;
  name: string;
}

/**
 * Headers sent by Teambridge proxy
 */
export interface TBHeaders {
  'x-tb-account-id': string;
  /** The signed-in person's Users record id. */
  'x-tb-user-id': string;
  'x-tb-user-email': string;
  'x-tb-user-name': string;
  'x-tb-timestamp': string;
  'x-tb-signature': string;
}

/**
 * Middleware configuration options
 */
export interface TBMiddlewareConfig {
  /** Webhook secret for HMAC signature validation */
  webhookSecret: string;
  /** Maximum age of request in seconds (default: 300) */
  maxRequestAge?: number;
}

/**
 * Install webhook payload from Teambridge, sent when an admin installs the
 * app on an account. There is no per-account token: the app's one set of
 * credentials covers every account it is installed on, and installing is
 * what grants the account.
 */
export interface TBInstallPayload {
  /** UUID of the account the app was installed on */
  accountId: string;
  /** The account's display name, for logs and setup copy. */
  accountName?: string;
}

/**
 * Uninstall webhook payload from Teambridge
 */
export interface TBUninstallPayload {
  /** UUID of the account the app was uninstalled from */
  accountId: string;
}

/**
 * Handler configuration for lifecycle webhooks
 */
export interface TBHandlerConfig {
  /** Webhook secret for HMAC signature validation */
  webhookSecret: string;
  /** Maximum age of a webhook in seconds (default: 300) */
  maxRequestAge?: number;
}

/**
 * Install handler context passed to the callback
 */
export type TBInstallContext = TBInstallPayload;

/**
 * What the install callback returns. The webhook is advisory: the
 * installation is active whatever this says. `setupPath` asks Teambridge to
 * open the app at that app-local path (for example `/setup/`) right after
 * install, for apps the installer has to configure first.
 */
export interface TBInstallResult {
  success: boolean;
  error?: string;
  setupPath?: string;
}

/**
 * Uninstall handler context passed to the callback
 */
export type TBUninstallContext = TBUninstallPayload;

/**
 * What the uninstall callback returns.
 */
export interface TBUninstallResult {
  success: boolean;
  error?: string;
}
