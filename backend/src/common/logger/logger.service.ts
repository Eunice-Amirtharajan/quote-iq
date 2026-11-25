import { Injectable } from '@nestjs/common';
import { isSpanContextValid, trace } from '@opentelemetry/api';
import { createLogger, format, transports, Logger } from 'winston';
import { getCorrelationId } from '../correlation/correlation.store';

const isProduction = process.env.NODE_ENV === 'production';

// Injects the current correlation ID into the log info object before formatting.
const addCorrelationId = format((info) => {
  const cid = getCorrelationId();
  if (cid) info['cid'] = cid;
  return info;
});

// Adds the OpenTelemetry trace and span IDs, so a log line links to its trace in the tracing
// backend. Only present when tracing is on (OTEL_ENABLED) and the line is logged inside a span.
const addTraceContext = format((info) => {
  const spanContext = trace.getActiveSpan()?.spanContext();
  if (spanContext && isSpanContextValid(spanContext)) {
    info['trace_id'] = spanContext.traceId;
    info['span_id'] = spanContext.spanId;
  }
  return info;
});

const devFormat = format.combine(
  format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  format.errors({ stack: true }),
  addCorrelationId(),
  addTraceContext(),
  format.printf(
    ({ timestamp, level, message, context, cid, trace_id, stack }) => {
      const ctx = context && typeof context === 'string' ? `[${context}]` : '';
      const cidStr = typeof cid === 'string' ? cid : '';
      const cidPart = cidStr ? ` cid:${cidStr}` : '';
      const tracePart =
        typeof trace_id === 'string' ? ` trace:${trace_id}` : '';
      const stackPart = stack && typeof stack === 'string' ? `\n${stack}` : '';
      return `${String(timestamp)} ${level.toUpperCase()} ${ctx}${cidPart}${tracePart} ${String(message)}${stackPart}`;
    },
  ),
);

// Production: one JSON object per line — machine-parseable by Datadog/CloudWatch/Loki.
// Fields: timestamp, level, context, cid, trace_id, span_id, message, stack (on errors).
const prodFormat = format.combine(
  format.timestamp(),
  format.errors({ stack: true }),
  addCorrelationId(),
  addTraceContext(),
  format.json(),
);

@Injectable()
export class AppLogger {
  private readonly logger: Logger;

  constructor() {
    this.logger = createLogger({
      level: process.env.LOG_LEVEL ?? 'info',
      format: isProduction ? prodFormat : devFormat,
      transports: [new transports.Console()],
    });
  }

  info(message: string, context?: string) {
    this.logger.info(message, { context });
  }

  warn(message: string, context?: string) {
    this.logger.warn(message, { context });
  }

  error(message: string, trace?: string, context?: string) {
    this.logger.error(message, { context, stack: trace });
  }

  debug(message: string, context?: string) {
    this.logger.debug(message, { context });
  }
}
