// Local QA journal only: independent of the held D1 schema and production databases.
import {DatabaseSync} from 'node:sqlite';
import {check} from './adapter.mjs';
export class FixtureJournal {
  #db;
  constructor(path=':memory:'){
    this.#db=new DatabaseSync(path);this.#db.exec(`CREATE TABLE IF NOT EXISTS qa_receipts(id TEXT PRIMARY KEY, payload TEXT NOT NULL, stage TEXT NOT NULL, contact_id TEXT, note_id TEXT, reason TEXT, reference TEXT,busy INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS qa_attempts(kind TEXT NOT NULL, receipt TEXT NOT NULL, PRIMARY KEY(kind,receipt));`);
  }
  get(id){return this.#db.prepare('SELECT * FROM qa_receipts WHERE id=?').get(id);}
  otherUnresolved(id){return !!this.#db.prepare("SELECT 1 FROM qa_receipts WHERE id<>? AND stage<>'completed' LIMIT 1").get(id);}
  begin(id,payload){this.#db.prepare("INSERT OR IGNORE INTO qa_receipts(id,payload,stage) VALUES(?,?,'new')").run(id,payload);const r=this.get(id);check(r.payload===payload,'SUBMISSION_CONFLICT');return r;}
  claim(id){return this.#db.prepare('UPDATE qa_receipts SET busy=1 WHERE id=? AND busy=0').run(id).changes===1;}
  release(id){this.#db.prepare('UPDATE qa_receipts SET busy=0 WHERE id=?').run(id);}
  reserve(kind,id){
    check(['contact','note'].includes(kind),'MUTATION_KIND');this.#db.exec('BEGIN IMMEDIATE');
    try{const r=this.get(id);check(r?.stage===(kind==='contact'?'new':'contact_confirmed'),'ATTEMPT_ALREADY_HELD');
      const count=this.#db.prepare('SELECT COUNT(*) AS n FROM qa_attempts WHERE kind=?').get(kind).n;check(count<(kind==='contact'?1:2),'PERSISTED_ATTEMPT_CAP');
      this.#db.prepare('INSERT INTO qa_attempts VALUES(?,?)').run(kind,id);this.#db.prepare('UPDATE qa_receipts SET stage=? WHERE id=?').run(kind+'_pending',id);this.#db.exec('COMMIT');
    }catch(e){this.#db.exec('ROLLBACK');throw e;}
  }
  move(id,stage,{contactId=null,noteId=null,reason=null,reference=null}={}){this.#db.prepare('UPDATE qa_receipts SET stage=?,contact_id=COALESCE(?,contact_id),note_id=COALESCE(?,note_id),reason=?,reference=COALESCE(?,reference) WHERE id=?').run(stage,contactId,noteId,reason,reference,id);}
  counts(){return Object.fromEntries(['contact','note'].map(k=>[k,this.#db.prepare('SELECT COUNT(*) AS n FROM qa_attempts WHERE kind=?').get(k).n]));}
  close(){this.#db.close();}
}
