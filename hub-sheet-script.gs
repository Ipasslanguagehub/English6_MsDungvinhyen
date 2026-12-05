// Ipass Language Hub – homework & results for the English 6 lessons.
// Paste ALL of this into your Google Sheet: Extensions → Apps Script (replace what is there),
// change TEACHER_PASSWORD below, then Deploy → New deployment → Web app
// (Execute as: Me · Who has access: Anyone) and send the Web app link to Claude.

const TEACHER_PASSWORD = 'CHANGE-ME-teacher';   // ← the password YOU type on teacher.html. Keep it secret.

// Tabs: "Assignments" (one row per homework) and "Results" (one row per student try).
const ASG_HEAD = ['ID', 'Title', 'Class', 'Activities (do not edit)', 'Start', 'Deadline', 'Note', 'Created'];
const RES_HEAD = ['Date & time', 'Name', 'Class', 'Activity ID', 'Activity', 'Score', 'Out of', 'Answers (for the teacher page)'];

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'bad data' }); }
  const teacher = ['asg_save', 'asg_delete', 'asg_report', 'asg_all'].includes(d.type);
  if (teacher && (/^CHANGE-ME/.test(TEACHER_PASSWORD) || String(d.tpass || '') !== TEACHER_PASSWORD))
    return out({ ok: false, error: /^CHANGE-ME/.test(TEACHER_PASSWORD) ? 'Set TEACHER_PASSWORD in Apps Script first (and deploy a new version)' : 'wrong teacher password' });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (d.type === 'asg_all') return out({ ok: true, assignments: readAsg(ss) });
    if (d.type === 'asg_save') {
      const a = d.assignment || {}, sh = tab(ss, 'Assignments', ASG_HEAD);
      const id = a.id || ('A' + Date.now().toString(36));
      const row = [id, txt(a.title), txt(a.cls), txt(JSON.stringify(a.items || [])), a.start ? new Date(a.start) : new Date(), a.due ? new Date(a.due) : '', txt(a.note), new Date()];
      const list = rows(sh); const i = list.findIndex(r => String(r[0]) === id);
      if (i >= 0) { row[7] = list[i][7]; sh.getRange(i + 2, 1, 1, row.length).setValues([row]); } else sh.appendRow(row);
      return out({ ok: true, id });
    }
    if (d.type === 'asg_delete') {
      const sh = tab(ss, 'Assignments', ASG_HEAD), list = rows(sh), i = list.findIndex(r => String(r[0]) === String(d.id));
      if (i >= 0) sh.deleteRow(i + 2);
      return out({ ok: true });
    }
    if (d.type === 'asg_list') {   // student: homework of the class that has started + this student's results
      const now = Date.now(), cls = normCls(d.cls);
      const list = readAsg(ss).filter(a => normCls(a.cls) === cls && new Date(a.start).getTime() <= now);
      const ids = new Set(list.flatMap(a => a.items)), me = key(d.name, d.cls);
      const res = rows(tab(ss, 'Results', RES_HEAD)).filter(r => key(r[1], r[2]) === me && ids.has(String(r[3])))
        .map(r => ({ t: iso(r[0]), item: String(r[3]), score: +r[5], total: +r[6] }));
      return out({ ok: true, assignments: list, results: res, now: new Date().toISOString() });
    }
    if (d.type === 'res_add') {
      const ans = Array.isArray(d.answers) ? JSON.stringify(d.answers).slice(0, 45000) : '';
      tab(ss, 'Results', RES_HEAD).appendRow([new Date(), txt(d.name), txt(d.cls), txt(d.item), txt(d.label), +d.score || 0, +d.total || 0, ans ? txt(ans) : '']);
      return out({ ok: true });
    }
    if (d.type === 'asg_report') {   // teacher: everything for one homework report
      const a = readAsg(ss).find(x => x.id === String(d.id)); if (!a) return out({ ok: false, error: 'not found' });
      const items = new Set(a.items), cls = normCls(a.cls), all = rows(tab(ss, 'Results', RES_HEAD));
      const res = all.filter(r => items.has(String(r[3])) && normCls(r[2]) === cls)
        .map(r => ({ t: iso(r[0]), name: String(r[1]), item: String(r[3]), score: +r[5], total: +r[6], answers: (() => { try { return r[7] ? JSON.parse(String(r[7]).replace(/^'/, '')) : null; } catch (e) { return null; } })() }));
      const names = {};   // every student of this class who has done any homework, so students who did nothing this time also appear
      all.forEach(r => { if (normCls(r[2]) === cls) names[key(r[1], r[2])] = String(r[1]); });
      return out({ ok: true, version: 1, assignment: a, results: res, students: Object.values(names) });
    }
    return out({ ok: false, error: 'unknown type' });
  } finally { lock.releaseLock(); }
}

function tab(ss, name, head) {
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#ffe08a'); }
  return sh;
}
function rows(sh) { const n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues(); }
const iso = v => v instanceof Date ? v.toISOString() : String(v || '');
const normCls = c => String(c == null ? '' : c).trim().toLowerCase().replace(/\s+/g, '');
const key = (n, c) => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ') + '|' + normCls(c);
// plain text, so Google Sheets doesn't change "6A" or dates; a leading ' also stops formulas
const txt = v => "'" + String(v == null ? '' : v);
function readAsg(ss) {
  return rows(tab(ss, 'Assignments', ASG_HEAD)).filter(r => r[0]).map(r => ({
    id: String(r[0]), title: String(r[1]), cls: String(r[2]),
    items: (() => { try { return JSON.parse(r[3]); } catch (e) { return []; } })(),
    start: iso(r[4]), due: iso(r[5]), note: String(r[6] || ''), created: iso(r[7]) }));
}

// Open the Web app link in a browser to check that it works.
function doGet() {
  const ok = !/^CHANGE-ME/.test(TEACHER_PASSWORD);
  return ContentService.createTextOutput('Ipass Language Hub homework script is running (version 1). Teacher password set: ' + (ok ? 'YES' : 'NO – change the TEACHER_PASSWORD line, then deploy a new version'));
}
function out(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
