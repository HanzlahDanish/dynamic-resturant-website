
import { createAccessControl } from "better-auth/plugins/access";
import {
  defaultStatements,
  adminAc,
} from "better-auth/plugins/admin/access";

const statement = {
  ...defaultStatements,
  order: ["view", "complete"],
} as const;

export const ac = createAccessControl(statement);

export const adminRole = ac.newRole({
  ...adminAc.statements,
  order: ["view", "complete"],
});

export const userRole = ac.newRole({});

export const waiterRole = ac.newRole({
  order: ["view", "complete"],
});
