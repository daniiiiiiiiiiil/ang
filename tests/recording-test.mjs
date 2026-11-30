const base = 'http://127.0.0.1:3000';
const login = await fetch(`${base}/api/auth/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'test@example.com', password: 'Test12345!' }),
});
const cookie = login.headers.get('set-cookie')?.split(';')[0];
if (!cookie) throw new Error('no session');
const speaking = await fetch(`${base}/api/speaking`, { headers: { cookie } }).then((r) => r.json());
const task = speaking.items[0];
const buffer = Buffer.alloc(2048, 1);
const form = new FormData();
form.append('audio', new Blob([buffer], { type: 'audio/webm' }), 'test.webm');
form.append('durationSec', '5');
const upload = await fetch(`${base}/api/speaking/${task.id}/recordings`, { method: 'POST', headers: { cookie }, body: form });
const uploadBody = await upload.json();
console.log('UPLOAD', upload.status, uploadBody.recording?.id, uploadBody.recording?.sizeBytes);
const recording = uploadBody.recording;
const play = await fetch(`${base}/api/speaking/recordings/${recording.id}`, { headers: { cookie } });
console.log('PLAY', play.status, play.headers.get('content-type'), (await play.arrayBuffer()).byteLength);
const other = await fetch(`${base}/api/speaking/${task.id}/recordings`, {
  method: 'GET',
  headers: { cookie },
});
const del = await fetch(`${base}/api/speaking/recordings/${recording.id}`, { method: 'DELETE', headers: { cookie } });
console.log('DELETE', del.status, await del.text());
