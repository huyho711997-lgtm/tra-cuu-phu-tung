import { readFile, writeFile } from 'node:fs/promises';

const path = new URL('../capacitor.config.json', import.meta.url);
const cfg = JSON.parse(await readFile(path, 'utf8'));
const mark = 'TascoCasePush/1';
if (process.env.TASCO_CASE_PUSH_ENABLED === '1') {
  const ua = new Set(String(cfg.appendUserAgent||'').split(' ').filter(Boolean));
  ua.add(mark);
  cfg.appendUserAgent = [...ua].join(' ');
  cfg.plugins = {...cfg.plugins,PushNotifications:{...cfg.plugins?.PushNotifications,presentationOptions:['banner','list','sound']}};
  await writeFile(path, JSON.stringify(cfg,null,2)+'\n');
}
