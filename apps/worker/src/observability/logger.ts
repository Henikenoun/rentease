type LogLevel = "info" | "warn" | "error";

function write(level: LogLevel, message: string, context: object = {}): void {
  const entry = JSON.stringify({
    timestamp: new Date().toISOString(),
    service: "rentease-ai-worker",
    level,
    message,
    ...context,
  });

  if (level === "error") {
    process.stderr.write(`${entry}\n`);
    return;
  }

  process.stdout.write(`${entry}\n`);
}

export const logger = {
  info: (message: string, context?: object) => write("info", message, context),
  warn: (message: string, context?: object) => write("warn", message, context),
  error: (message: string, context?: object) => write("error", message, context),
};
