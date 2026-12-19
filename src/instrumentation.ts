import { registerOTel } from "@vercel/otel";
import { brand } from "@/lib/brand";

export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim();
  if (!endpoint) {
    return;
  }
  const serviceName = process.env.OTEL_SERVICE_NAME?.trim() || brand.name;
  registerOTel({ serviceName });
}
