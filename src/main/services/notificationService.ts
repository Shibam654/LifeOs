import { Notification } from 'electron';
import path from 'node:path';
import fs from 'node:fs';

function resolveIconPath(): string | undefined {
  const candidates = [
    path.join(process.resourcesPath ?? '', 'app.asar.unpacked', 'assets', 'icon.png'),
    path.join(process.resourcesPath ?? '', 'assets', 'icon.png'),
    path.resolve(__dirname, '../../../assets', 'icon.png'),
  ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return undefined;
}

export function showDesktopNotification(title: string, body: string): void {
  if (!Notification.isSupported()) return;
  const icon = resolveIconPath();
  const notification = new Notification({
    title,
    body,
    icon,
  });
  notification.show();
}
