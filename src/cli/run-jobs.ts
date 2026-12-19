/**
 * Runs one periodic job and exits: `node dist/cli/run-jobs.js fetch` or `... cleanup`.
 * For a host cron that can run Node directly (the alternative is POST /api/cron/<job>).
 */
import { createDatabase } from "../db/client.js";
import { createJobRunner, isJobName, JOB_NAMES, type JobLogger } from "../scheduler/jobs.js";

const job = process.argv[2] ?? "";
if (!isJobName(job)) {
  console.error(`Usage: run-jobs <${JOB_NAMES.join("|")}>`);
  process.exit(2);
}

const logger: JobLogger = {
  info: (data, message) => console.log(message ?? "", JSON.stringify(data)),
  warn: (data, message) => console.warn(message ?? "", JSON.stringify(data)),
  error: (data, message) => console.error(message ?? "", data),
};

const { db, close } = createDatabase();
try {
  await createJobRunner(db, logger).run(job);
} finally {
  await close();
}
