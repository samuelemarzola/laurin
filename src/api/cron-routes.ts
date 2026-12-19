import { timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { isJobName, type JobRunner } from "../scheduler/jobs.js";

/** Constant-time comparison, so the secret cannot be guessed one character at a time. */
export function isAuthorized(header: string | undefined, secret: string): boolean {
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice("Bearer ".length));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * For hosting where the app may be stopped when idle: the host's cron calls
 * POST /api/cron/fetch every few minutes and POST /api/cron/cleanup once a night.
 * The request also wakes the app. Off unless CRON_SECRET is set.
 */
export async function registerCronRoutes(app: FastifyInstance, runner: JobRunner, secret: string): Promise<void> {
  if (!secret) return;

  app.post<{ Params: { job: string } }>("/api/cron/:job", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!isAuthorized(request.headers.authorization, secret)) return reply.code(401).send({ error: "unauthorized" });

    const { job } = request.params;
    if (!isJobName(job)) return reply.code(404).send({ error: "unknown job" });
    if (runner.isRunning(job)) return reply.code(202).send({ job, status: "already running" });

    // Answer at once: a fetch cycle can outlast the cron's HTTP timeout
    void runner.run(job);
    return reply.code(202).send({ job, status: "started" });
  });
}
