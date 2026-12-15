import { actualDevelopmentEnvFile } from "./actual-development";
import { startDevelopment } from "./development-server";

try {
  if (process.argv.length !== 2) throw new Error("ACTUAL_DEVELOPMENT_ARGUMENT_REJECTED");
  await startDevelopment(actualDevelopmentEnvFile(), "actual");
} catch (error) {
  const code =
    error instanceof Error && /^[A-Z_]+$/.test(error.message)
      ? error.message
      : "ACTUAL_DEVELOPMENT_START_FAILED";
  console.error(JSON.stringify({ code }));
  process.exitCode = 1;
}
