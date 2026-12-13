import type { DataLocker } from "@sentportal/crypto";
import type { Role } from "@sentportal/shared";
import type { Database } from "../database/connect-database";
import type { DeviceRow } from "../database/tables/devices-table";
import type { ApiSettings } from "../settings/read-settings";
import type { EmailSender } from "../email/send-email";
import type { LayoutFinder } from "../ai/layout-finder";

// the things every route handler can use
export type ApiTools = {
  readonly database: Database;
  readonly settings: ApiSettings;
  // encrypts and decrypts account details with the server key
  readonly serverLocker: DataLocker;
  readonly sendEmail: EmailSender;
  readonly findLayoutWithAi: LayoutFinder;
};

// the logged in person, with their email and name already decrypted
export type LoggedInAccount = {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly role: Role;
};

// who is making a request, found from their session token
export type LoggedInSession = {
  readonly sessionId: string;
  readonly account: LoggedInAccount;
  readonly device: DeviceRow;
};
