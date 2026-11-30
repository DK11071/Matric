import { notConnectedMessage, type Integration } from "@/lib/integrations";

export function NotConnectedNotice({ integration, children }: { integration: Integration; children?: React.ReactNode }) {
  return (
    <p className="notice" role="status">
      <strong>{notConnectedMessage(integration)}</strong> {children}
    </p>
  );
}
