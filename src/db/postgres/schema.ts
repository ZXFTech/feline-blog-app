import "server-only";
import { Prisma } from "../../../generated/prisma-postgres/client";
import { getSdkDatabaseSchema } from "@/lib/auth/sdk/config";
import { productionDatabaseSchema } from "@/lib/auth/sdk/configuration";
import { actualDevelopmentBinding } from "@/lib/auth/sdk/online-local";

const applicationObjects = [
  "users",
  "Blog",
  "Checklist",
  "ChecklistItem",
  "feline_sdk_lock_installation",
] as const;
type ApplicationObject = (typeof applicationObjects)[number];
export function applicationObject(name: ApplicationObject) {
  const schema = getSdkDatabaseSchema();
  if (
    schema !== "public" &&
    schema !== productionDatabaseSchema &&
    schema !== actualDevelopmentBinding.schema
  )
    throw Error("SCHEMA_BINDING_REJECTED");
  if (!applicationObjects.includes(name)) throw Error("SCHEMA_BINDING_REJECTED");
  return Prisma.raw(`"${schema}"."${name}"`);
}
