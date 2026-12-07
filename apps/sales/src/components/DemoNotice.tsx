import { Alert } from 'antd';

/** These CRM screens have no backend yet (docs/business-hub-gaps.md, "CRM screens: backend plan"). */
export function DemoNotice({ children }: { children: string }) {
  return <Alert type="info" showIcon message="Demonstração" description={children} />;
}
