import { auth } from "@/lib/auth";

type AuthContext = Awaited<typeof auth.$context>;
type InternalAdapter = AuthContext["internalAdapter"];

export type CreateUserInput =
  Parameters<InternalAdapter["createUser"]>[0];

export type CreateAccountInput =
  Parameters<InternalAdapter["createAccount"]>[0];

export type UpdateUserInput =
  Parameters<InternalAdapter["updateUser"]>[0];

  export type UpdateUserData =
  Parameters<InternalAdapter["updateUser"]>[1];


  export type DeleteUserInput =
  Parameters<InternalAdapter["deleteUser"]>[0];

export type DeleteUserSessionsInput =
  Parameters<InternalAdapter["deleteUserSessions"]>[0];

