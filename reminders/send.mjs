// Wysyła przypominajki. Uruchamiane przez GitHub Actions (.github/workflows/przypominajki.yml).
// rano (8:00)     -> każdy dostaje listę swoich zadań na dziś
// wieczor (18:00) -> tylko ci, którzy czegoś z dzisiaj nie odhaczyli (w piątek także zadania "INNE")
import admin from 'firebase-admin';

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
if (!sa.project_id) { console.error('Brak sekretu FIREBASE_SERVICE_ACCOUNT'); process.exit(1); }
admin.initializeApp({ credential: admin.credential.cert(sa) });
const db = admin.firestore();

const [owner, repo] = (process.env.GITHUB_REPOSITORY || '/').split('/');
const APP_URL = process.env.APP_URL || `https://${owner.toLowerCase()}.github.io/${repo}/`;

// czas w Polsce (sam uwzględnia czas letni i zimowy)
const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
}).formatToParts(new Date()).map(p => [p.type, p.value]));
const minutes = +parts.hour * 60 + +parts.minute;
const dayIdx = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }[parts.weekday];
const dayKey = ['pon', 'wt', 'sr', 'czw', 'pt', 'sob', 'nd'][dayIdx];
const today = `${parts.year}-${parts.month}-${parts.day}`;
const week = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day - dayIdx)).toISOString().slice(0, 10); // poniedziałek

// Tryb: z ręcznego uruchomienia (test) albo z godziny.
// GitHub odpala harmonogram z opóźnieniem i 3 razy (czas letni/zimowy), więc
// sprawdzamy okno czasowe i zapisujemy w bazie, że dziś już wysłano.
let mode = process.env.MODE || 'auto';
const manual = mode !== 'auto';
if (!manual) {
  mode = minutes >= 8 * 60 && minutes < 10 * 60 + 30 ? 'rano'
       : minutes >= 18 * 60 && minutes < 20 * 60 + 30 ? 'wieczor' : null;
  if (!mode) { console.log(`W Polsce jest ${parts.hour}:${parts.minute}, nie pora na przypominajki.`); process.exit(0); }
}
const sentRef = db.doc('config/sent');
if (!manual) {
  const sent = (await sentRef.get()).data() || {};
  if (sent[mode] === today) { console.log(`Dziś (${mode}) już wysłane.`); process.exit(0); }
}

const [tasksSnap, houseSnap, tokSnap] = await Promise.all([
  db.collection('tasks').get(), db.doc('config/house').get(), db.collection('tokens').get()
]);
const people = houseSnap.data()?.people || [];
const tasks = tasksSnap.docs.map(d => ({ id: d.id, ...d.data() }));
const tokensOf = {};
tokSnap.docs.forEach(d => { (tokensOf[d.data().person] ||= []).push(d.id); });

let sentCount = 0;
for (const p of people) {
  // zadanie może mieć kilka osób (t.people); starsze zadania mają tylko t.person
  // zadania jednorazowe mają t.date ('RRRR-MM-DD'), cotygodniowe – t.day
  const open = tasks.filter(t => (Array.isArray(t.people) && t.people.length ? t.people : [t.person]).includes(p.id)
    && (t.date ? !t.done : t.done !== week));
  const isToday = t => t.date ? t.date === today : t.day === dayKey;
  const tokens = tokensOf[p.id] || [];
  let list, title, body;
  if (mode === 'rano') {
    list = open.filter(isToday);
    const anytime = dayKey === 'pon' ? open.filter(t => !t.date && t.day === 'inne') : [];
    if (!list.length && !anytime.length) continue;
    title = `Dzień dobry, ${p.name}!`;
    body = (list.length ? `Na dziś: ${list.map(t => t.title).join(', ')}` : 'Na dziś nic.')
         + (anytime.length ? ` W tym tygodniu: ${anytime.map(t => t.title).join(', ')}` : '');
  } else {
    list = open.filter(t => isToday(t) || (dayKey === 'pt' && !t.date && t.day === 'inne'));
    if (!list.length) continue;
    title = `Przypominajka, ${p.name}`;
    body = `Jeszcze nie odhaczone: ${list.map(t => t.title).join(', ')}`;
  }
  if (!tokens.length) { console.log(`${p.name}: ma zadania, ale nie włączył(a) powiadomień.`); continue; }

  const res = await admin.messaging().sendEachForMulticast({
    tokens,
    notification: { title, body },
    webpush: { fcmOptions: { link: APP_URL }, notification: { icon: APP_URL + 'icon-192.png' } }
  });
  sentCount += res.successCount;
  console.log(`${p.name}: wysłano ${res.successCount}/${tokens.length}`);
  // usuń tokeny telefonów, które już nie istnieją (odinstalowana apka itp.)
  await Promise.all(res.responses.map((r, i) => {
    const code = r.error?.code || '';
    if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(code)) {
      console.log(`  usuwam nieaktualny token (${code})`);
      return db.collection('tokens').doc(tokens[i]).delete();
    }
    if (r.error) console.log(`  błąd: ${code} ${r.error.message}`);
  }));
}

if (!manual) await sentRef.set({ [mode]: today }, { merge: true });
console.log(`Gotowe (${mode}, ${dayKey}). Wysłanych powiadomień: ${sentCount}`);
process.exit(0);
